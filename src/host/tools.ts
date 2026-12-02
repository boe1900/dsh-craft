import { defineTool } from '@deepseek-ai/dsh-tools';
import type { Context } from '@deepseek-ai/cordis';
import type { JsonValue } from '@deepseek-ai/dsh-util-values';
import { z } from 'zod';
import {
  ArtifactPayloadSchema,
  CommentReplyInputSchema,
  DocPatchOpSchema,
  SlidePatchOpSchema,
  type Artifact,
  type DiagnosticItem,
  type HumanChangeEntry,
} from '../shared/schema.js';
import { serializeDocToXml } from '../shared/doc-xml.js';
import { isActiveArtifactKind } from '../shared/protocol.js';
import { getDocumentGuide, type DocGuideTopic } from './doc-guide.js';
import { makeDocumentOutline, readDocumentXml } from './document-file.js';
import { getPendingDocumentAsks } from './feedback.js';
import type { ArtifactStore } from './store.js';

export type StoreResolver = (exec: { agent?: { id?: string } }) => Promise<ArtifactStore>;

const COMMENT_REPLY_ITEM = {
  type: 'object',
  additionalProperties: false,
  properties: {
    commentId: { type: 'string', required: true },
    reply: { type: 'string', required: true, description: 'What was changed or the answer to the comment.' },
  },
} as const;

const COMMENT_REPLIES = {
  type: 'array',
  items: {
    ...COMMENT_REPLY_ITEM,
    properties: {
      ...COMMENT_REPLY_ITEM.properties,
      resolve: { type: 'boolean', description: 'Defaults to true. Set false if the thread needs a human reply.' },
    },
  },
} as const;

function getDocumentFeedback(artifact: Artifact, changes: HumanChangeEntry[]) {
  if (artifact.payload.kind !== 'document') throw new Error('The feedback view is for Documents.');
  const comments = artifact.comments.filter((c) => c.status === 'open' && c.waitingOn === 'agent');
  const asks = getPendingDocumentAsks(artifact.payload.blocks);
  const blockIds = new Set(asks.map(({ blockId }) => blockId));
  for (const { anchor } of comments) {
    if (anchor.kind === 'block') blockIds.add(anchor.blockId);
  }
  for (const change of changes) {
    if (change.targetType !== 'doc_block') continue;
    blockIds.add(change.targetId);
    const delta = change.currentValue as { changedIds?: unknown } | undefined;
    if (change.field === 'xml_summary' && Array.isArray(delta?.changedIds)) {
      for (const id of delta.changedIds) {
        if (typeof id === 'string') blockIds.add(id);
      }
    }
  }
  let contextBytes = 16_000;
  const blocks = artifact.payload.blocks.filter((block) => blockIds.has(block.blockId)).map((block) => {
    const xml = block.rawOuterXml ?? serializeDocToXml([block]);
    const bytes = Buffer.byteLength(xml);
    if (bytes > contextBytes) return { blockId: block.blockId, type: block.type, readFrom: 'xmlPath' };
    contextBytes -= bytes;
    return { blockId: block.blockId, type: block.type, xml };
  });
  const diagnostics = [...artifact.diagnostics.staticIssues, ...artifact.diagnostics.runtimeIssues];
  return { comments, asks, blocks, diagnostics: diagnostics.filter((issue) => issue.location && blockIds.has(issue.location)) };
}

function summarizeArtifactMeta(
  artifact: Artifact,
  warnings: DiagnosticItem[] = [],
): Record<string, JsonValue> {
  const openComments = artifact.comments.filter((c) => c.status === 'open').length;
  let itemCount = 0;
  if (artifact.payload.kind === 'slides') itemCount = artifact.payload.slides.length;
  else if (artifact.payload.kind === 'document') itemCount = artifact.payload.blocks.length;
  else if (artifact.payload.kind === 'whiteboard') itemCount = artifact.payload.pages.length;
  else itemCount = 1;

  return {
    artifactId: artifact.id,
    kind: artifact.payload.kind,
    title: artifact.title,
    rev: artifact.rev,
    itemCount,
    openComments,
    warningCount: warnings.length + artifact.diagnostics.runtimeIssues.length,
  };
}

function formatWarningsText(warnings: DiagnosticItem[]): string {
  if (warnings.length === 0) return '';
  return (
    '\n[Diagnostics]\n' +
    warnings.map((w) => `- [${w.severity.toUpperCase()} ${w.code}] ${w.location ?? ''}: ${w.message}`).join('\n')
  );
}

const CreateArgsSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1),
  payload: z.object({ kind: z.string() }).passthrough(),
  outline: z.array(z.string().trim().min(1).max(160)).min(1).max(20).optional(),
  xmlFile: z.string().min(1).optional(),
});
const ActivePayloadSchema = ArtifactPayloadSchema.refine(
  (payload) => isActiveArtifactKind(payload.kind),
  'Artifact kind is paused.',
);

const PatchSlidesArgsSchema = z.object({
  artifactId: z.string().min(1),
  ops: z.array(SlidePatchOpSchema).min(1),
  replyToComments: z.array(CommentReplyInputSchema).optional(),
  snapshotRev: z.number().int().optional(),
  overwriteReason: z.string().optional(),
});

const UpdateHtmlArgsSchema = z.object({
  artifactId: z.string().min(1),
  html: z.string().min(1),
  replyToComments: z.array(CommentReplyInputSchema).optional(),
  snapshotRev: z.number().int().optional(),
});

const PatchDocArgsSchema = z.object({
  artifactId: z.string().min(1),
  ops: z.array(DocPatchOpSchema).min(1).optional(),
  xmlFile: z.string().min(1).optional(),
  noteAsks: z
    .array(z.object({ blockId: z.string(), askId: z.string() }))
    .optional(),
  replyToComments: z.array(CommentReplyInputSchema).optional(),
  snapshotRev: z.number().int().optional(),
  overwriteReason: z.string().optional(),
}).refine((input) => Boolean(input.ops) !== Boolean(input.xmlFile), 'Provide either ops or xmlFile.')
  .refine((input) => !input.xmlFile || input.snapshotRev !== undefined, 'xmlFile requires snapshotRev.');

const PatchWhiteboardArgsSchema = z.object({
  artifactId: z.string().min(1),
  upsertPages: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(1),
        scene: z.record(z.string(), z.unknown()),
      }),
    )
    .optional(),
  deletePageIds: z.array(z.string()).optional(),
  activePageId: z.string().optional(),
  replyToComments: z.array(CommentReplyInputSchema).optional(),
  snapshotRev: z.number().int().optional(),
  overwriteReason: z.string().optional(),
});

const ResolveCommentsArgsSchema = z.object({
  artifactId: z.string().min(1),
  snapshotRev: z.number().int().optional(),
  resolutions: z
    .array(z.object({ commentId: z.string(), reply: z.string() }))
    .min(1),
});

export function registerCraftTools(ctx: Context, resolveStore: StoreResolver): void {
  const toolsRuntime = (ctx as unknown as {
    tools?: { register(def: unknown): () => void };
  }).tools;
  if (!toolsRuntime?.register) return;

  const toolDefs = [
    defineTool({
      name: 'artifact_create',
      description:
        'Create an interactive Craft artifact (slides, html, document, or whiteboard) and render its card in the conversation.',
      parameters: {
        id: { type: 'string', description: 'Optional lowercase kebab-case slug id' },
        title: { type: 'string', required: true, description: 'Human-readable artifact title' },
        payload: {
          type: 'json',
          required: true,
          description:
            'Typed payload with kind: "slides" | "html" | "document" | "whiteboard". For fast Document creation use {"kind":"document"} with outline or xmlFile.',
        },
        outline: { type: 'array', items: { type: 'string' }, description: 'Document section headings to publish immediately as a draft with pending sections.' },
        xmlFile: { type: 'string', description: 'Local .xml source for a document, relative to the workspace or an absolute path within it. Use this for existing full text.' },
      },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render: (_args, value) => {
          const v = value as {
            artifactId: string; kind: string; title: string; rev: number; warnings?: DiagnosticItem[];
            xmlPath?: string; draftXmlPath?: string;
          };
          const paths = v.xmlPath
            ? `\nPublished XML: ${v.xmlPath}\nWrite or edit a draft at: ${v.draftXmlPath}\nPublish with artifact_patch_doc using xmlFile and snapshotRev ${v.rev}.`
            : '';
          return [
            {
              type: 'text',
              text: `Created ${v.kind} artifact "${v.title}" (id: ${v.artifactId}, rev: ${v.rev}).${paths}${formatWarningsText(v.warnings ?? [])}`,
            },
          ];
        },
        presentationMeta: (_args, value) => value,
      },
      async execute(args, exec) {
        const parsed = CreateArgsSchema.parse(args);
        const store = await resolveStore(exec);
        const input = { ...parsed.payload };
        if (parsed.outline || parsed.xmlFile) {
          if (input.kind !== 'document' || input.xml !== undefined || (parsed.outline && parsed.xmlFile)) {
            throw new Error('Provide a Document payload with exactly one of outline, xmlFile, or payload.xml.');
          }
          input.xml = parsed.xmlFile
            ? await readDocumentXml(parsed.xmlFile, store.workspaceDir, store.baseDir)
            : makeDocumentOutline(parsed.title, parsed.outline ?? []);
        }
        const sessionId = exec.agent?.id ?? 'default';
        const { artifact, warnings } = await store.create({
          id: parsed.id,
          sessionId,
          title: parsed.title,
          payload: ActivePayloadSchema.parse(input),
        });
        return {
          ...(summarizeArtifactMeta(artifact, warnings) as Record<string, unknown>),
          ...(artifact.payload.kind === 'document' ? store.documentPaths(artifact.id) : {}),
          warnings,
        };
      },
    }),

    defineTool({
      name: 'artifact_get',
      description:
        'Read the latest Artifact state and snapshotRev. For a Document feedback turn use view: "feedback" for pending threads, user edits, choices and the relevant XML blocks.',
      parameters: {
        artifactId: { type: 'string', required: true, description: 'Artifact ID to inspect' },
        view: { type: 'string', enum: ['full', 'feedback'], description: 'Use feedback to process Document comments. Full returns the entire artifact.' },
        ackHumanChanges: {
          type: 'boolean',
          description: 'Mark unread human edits and comments as read (default true)',
        },
      },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render: (_args, value) => [
          {
            type: 'text',
            text: JSON.stringify(value, null, 2),
          },
        ],
        presentationMeta: (_args, value) => {
          const { artifact, artifactId, title, kind, rev } = value as {
            artifact?: Artifact; artifactId: string; title: string; kind: string; rev: number;
          };
          return artifact ? summarizeArtifactMeta(artifact) : { artifactId, title, kind, rev };
        },
      },
      async execute(args, exec) {
        const artifactId = z.string().min(1).parse(args.artifactId);
        const ack = typeof args.ackHumanChanges === 'boolean' ? args.ackHumanChanges : true;
        const store = await resolveStore(exec);
        const { payload } = await store.require(artifactId);
        if (!isActiveArtifactKind(payload.kind)) throw new Error('Artifact kind is paused.');
        if (args.view === 'feedback' && payload.kind !== 'document') throw new Error('The feedback view is for Documents.');
        const res = await store.getForAgent(artifactId, ack);
        if (args.view === 'feedback') {
          return JSON.parse(JSON.stringify({
            ...summarizeArtifactMeta(res.artifact),
            snapshotRev: res.snapshotRev,
            unconsumedHumanChanges: res.unconsumedHumanChanges,
            ...store.documentPaths(artifactId),
            ...getDocumentFeedback(res.artifact, res.unconsumedHumanChanges),
          })) as Record<string, JsonValue>;
        }
        return JSON.parse(JSON.stringify({
          ...res,
          ...(res.artifact.payload.kind === 'document' ? store.documentPaths(artifactId) : {}),
        })) as Record<string, JsonValue>;
      },
    }),

    defineTool({
      name: 'artifact_patch_slides',
      description:
        'Incrementally update a Slides deck (replaceSlide, insertSlideAfter, deleteSlide, reorderSlides, patchBlock, setTheme) while preserving untouched slides, user edits, and comments.',
      parameters: {
        artifactId: { type: 'string', required: true },
        ops: { type: 'array', required: true, items: { type: 'json' } },
        replyToComments: COMMENT_REPLIES,
        snapshotRev: { type: 'integer', description: 'snapshotRev obtained from artifact_get' },
        overwriteReason: { type: 'string', description: 'Explicit reason if overwriting unconsumed human edits' },
      },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render: (_args, value) => {
          const v = value as { artifactId: string; title: string; rev: number; warnings?: DiagnosticItem[] };
          return [
            {
              type: 'text',
              text: `Patched slides "${v.title}" (id: ${v.artifactId}, rev: ${v.rev}).${formatWarningsText(v.warnings ?? [])}`,
            },
          ];
        },
        presentationMeta: (_args, value) => value,
      },
      async execute(args, exec) {
        const parsed = PatchSlidesArgsSchema.parse(args);
        const store = await resolveStore(exec);
        const { artifact, warnings } = await store.patchSlides(parsed);
        return {
          ...(summarizeArtifactMeta(artifact, warnings) as Record<string, unknown>),
          warnings,
        };
      },
    }),

    defineTool({
      name: 'artifact_update_html',
      description:
        'Update an HTML Bench while preserving comments, controlState, and valid tweakValues.',
      parameters: {
        artifactId: { type: 'string', required: true },
        html: { type: 'string', required: true },
        replyToComments: COMMENT_REPLIES,
        snapshotRev: { type: 'integer' },
      },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render: (_args, value) => {
          const v = value as { artifactId: string; title: string; rev: number; warnings?: DiagnosticItem[] };
          return [
            {
              type: 'text',
              text: `Updated HTML for "${v.title}" (id: ${v.artifactId}, rev: ${v.rev}).${formatWarningsText(v.warnings ?? [])}`,
            },
          ];
        },
        presentationMeta: (_args, value) => value,
      },
      async execute(args, exec) {
        const parsed = UpdateHtmlArgsSchema.parse(args);
        const store = await resolveStore(exec);
        if ((await store.require(parsed.artifactId)).payload.kind !== 'html') throw new Error('Expected an HTML Bench artifact.');
        const { artifact, warnings } = await store.updateHtml(parsed);
        return {
          ...(summarizeArtifactMeta(artifact, warnings) as Record<string, unknown>),
          warnings,
        };
      },
    }),

    defineTool({
      name: 'artifact_patch_doc',
      description:
        'Patch Document blocks by blockId, or publish a saved LiteXML draft by workspace path and snapshotRev. Use xmlFile for long content.',
      parameters: {
        artifactId: { type: 'string', required: true },
        ops: { type: 'array', items: { type: 'json' }, description: 'Use for small edits. Replace: {op:"replace",block:{blockId,type,rawOuterXml}}. Keep the original ID in the block and its XML. Insert: {op:"insertAfter",afterBlockId,block}. Delete: {op:"delete",blockId}.' },
        xmlFile: { type: 'string', description: 'Saved draft .xml file inside the workspace or its Craft artifact directory. Requires snapshotRev.' },
        noteAsks: {
          type: 'array',
          description: 'Mark choices applied in this change using blockId and askId from the feedback view.',
          items: {
            type: 'object',
            additionalProperties: false,
            properties: {
              blockId: { type: 'string', required: true },
              askId: { type: 'string', required: true },
            },
          },
        },
        replyToComments: COMMENT_REPLIES,
        snapshotRev: { type: 'integer' },
        overwriteReason: { type: 'string' },
      },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render: (_args, value) => {
          const v = value as { artifactId: string; title: string; rev: number; warnings?: DiagnosticItem[] };
          return [
            {
              type: 'text',
              text: `Patched document "${v.title}" (id: ${v.artifactId}, rev: ${v.rev}).${formatWarningsText(v.warnings ?? [])}`,
            },
          ];
        },
        presentationMeta: (_args, value) => value,
      },
      async execute(args, exec) {
        const parsed = PatchDocArgsSchema.parse(args);
        const store = await resolveStore(exec);
        const { xmlFile, ...patch } = parsed;
        const xml = xmlFile ? await readDocumentXml(xmlFile, store.workspaceDir, store.baseDir) : undefined;
        const { artifact, warnings } = await store.patchDoc({ ...patch, xml });
        return {
          ...(summarizeArtifactMeta(artifact, warnings) as Record<string, unknown>),
          warnings,
        };
      },
    }),

    defineTool({
      name: 'artifact_patch_whiteboard',
      description:
        'Incrementally update a multi-page Excalidraw Whiteboard (upsertPages, deletePageIds, activePageId) while preserving human canvas edits and comments.',
      parameters: {
        artifactId: { type: 'string', required: true },
        upsertPages: { type: 'array', items: { type: 'json' } },
        deletePageIds: { type: 'array', items: { type: 'string' } },
        activePageId: { type: 'string' },
        replyToComments: COMMENT_REPLIES,
        snapshotRev: { type: 'integer' },
        overwriteReason: { type: 'string' },
      },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render: (_args, value) => {
          const v = value as { artifactId: string; title: string; rev: number; warnings?: DiagnosticItem[] };
          return [
            {
              type: 'text',
              text: `Patched whiteboard "${v.title}" (id: ${v.artifactId}, rev: ${v.rev}).${formatWarningsText(v.warnings ?? [])}`,
            },
          ];
        },
        presentationMeta: (_args, value) => value,
      },
      async execute(args, exec) {
        const parsed = PatchWhiteboardArgsSchema.parse(args);
        const store = await resolveStore(exec);
        const { artifact, warnings } = await store.patchWhiteboard(parsed);
        return {
          ...(summarizeArtifactMeta(artifact, warnings) as Record<string, unknown>),
          warnings,
        };
      },
    }),

    defineTool({
      name: 'artifact_resolve_comments',
      description:
        'Resolve open comments with Agent replies. Refuses if unread human follow-ups arrived after snapshotRev.',
      parameters: {
        artifactId: { type: 'string', required: true },
        snapshotRev: { type: 'integer' },
        resolutions: { type: 'array', required: true, items: COMMENT_REPLY_ITEM },
      },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render: (_args, value) => {
          const v = value as { artifactId: string; rev: number; openComments: number };
          return [
            {
              type: 'text',
              text: `Resolved comments on "${v.artifactId}" (rev: ${v.rev}, remaining open: ${v.openComments}).`,
            },
          ];
        },
        presentationMeta: (_args, value) => value,
      },
      async execute(args, exec) {
        const parsed = ResolveCommentsArgsSchema.parse(args);
        const store = await resolveStore(exec);
        if (!isActiveArtifactKind((await store.require(parsed.artifactId)).payload.kind)) throw new Error('Artifact kind is paused.');
        const artifact = await store.resolveComments(parsed);
        return summarizeArtifactMeta(artifact);
      },
    }),

    defineTool({
      name: 'artifact_doc_guide',
      description:
        'Return the complete DSH Craft Document LiteXML authoring skill, node catalog, ChartSpec rules, and incremental editing workflow.',
      parameters: {
        topic: {
          type: 'string',
          description: 'Optional section: "overview" | "nodes" | "charts" | "workflow" | "all" (default "all")',
        },
      },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render: (_args, value) => [
          {
            type: 'text',
            text: String((value as { guide?: string }).guide ?? ''),
          },
        ],
      },
      async execute(args) {
        const topic = z
          .enum(['overview', 'nodes', 'charts', 'workflow', 'all'])
          .catch('all')
          .parse(args.topic);
        return {
          topic: topic as DocGuideTopic,
          guide: getDocumentGuide(topic),
        };
      },
    }),
  ];

  for (const toolDef of toolDefs) {
    ctx.effect(() => toolsRuntime.register(toolDef));
  }
}
