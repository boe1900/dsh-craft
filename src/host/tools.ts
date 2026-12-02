import { defineTool } from '@deepseek-ai/dsh-tools';
import type { Context } from '@deepseek-ai/cordis';
import type { JsonValue } from '@deepseek-ai/dsh-util-values';
import { z } from 'zod';
import {
  ArtifactPayloadSchema,
  CommentReplyInputSchema,
  DocPatchOpSchema,
  SlidePatchOpSchema,
  VerifyClaimSchema,
  VerifyGapSchema,
  type Artifact,
  type DiagnosticItem,
} from '../shared/schema.js';
import { getDocumentGuide, type DocGuideTopic } from './doc-guide.js';
import type { ArtifactStore } from './store.js';

export type StoreResolver = (exec: { agent?: { id?: string } }) => Promise<ArtifactStore>;

function summarizeArtifactMeta(
  artifact: Artifact,
  warnings: DiagnosticItem[] = [],
): Record<string, JsonValue> {
  const openComments = artifact.comments.filter((c) => c.status === 'open').length;
  let itemCount = 0;
  if (artifact.payload.kind === 'slides') itemCount = artifact.payload.slides.length;
  else if (artifact.payload.kind === 'artboard') itemCount = artifact.payload.variants.length;
  else if (artifact.payload.kind === 'document') itemCount = artifact.payload.blocks.length;
  else if (artifact.payload.kind === 'whiteboard') itemCount = artifact.payload.pages.length;
  else if (artifact.payload.kind === 'verify') itemCount = artifact.payload.claims.length;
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
  payload: ArtifactPayloadSchema,
});

const PatchSlidesArgsSchema = z.object({
  artifactId: z.string().min(1),
  ops: z.array(SlidePatchOpSchema).min(1),
  replyToComments: z.array(CommentReplyInputSchema).optional(),
  snapshotRev: z.number().int().optional(),
  overwriteReason: z.string().optional(),
});

const UpdateHtmlArgsSchema = z.object({
  artifactId: z.string().min(1),
  variantId: z.string().optional(),
  html: z.string().min(1),
  sharedTokensCss: z.string().optional(),
  replyToComments: z.array(CommentReplyInputSchema).optional(),
  snapshotRev: z.number().int().optional(),
});

const PatchDocArgsSchema = z.object({
  artifactId: z.string().min(1),
  ops: z.array(DocPatchOpSchema).min(1),
  noteAsks: z
    .array(z.object({ blockId: z.string(), askId: z.string() }))
    .optional(),
  replyToComments: z.array(CommentReplyInputSchema).optional(),
  snapshotRev: z.number().int().optional(),
  overwriteReason: z.string().optional(),
});

const PatchVerifyArgsSchema = z.object({
  artifactId: z.string().min(1),
  upsertClaims: z.array(VerifyClaimSchema).optional(),
  upsertGaps: z.array(VerifyGapSchema).optional(),
  builtUrlOrHtml: z.string().optional(),
  replyToComments: z.array(CommentReplyInputSchema).optional(),
  snapshotRev: z.number().int().optional(),
});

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
        'Create an interactive Craft artifact (slides, artboard, html, document, whiteboard, or verify) and render its card in the conversation.',
      parameters: {
        id: { type: 'string', description: 'Optional lowercase kebab-case slug id' },
        title: { type: 'string', required: true, description: 'Human-readable artifact title' },
        payload: {
          type: 'json',
          required: true,
          description:
            'Typed payload object with kind: "slides" | "artboard" | "html" | "document" | "whiteboard" | "verify"',
        },
      },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render: (_args, value) => {
          const v = value as { artifactId: string; kind: string; title: string; rev: number; warnings?: DiagnosticItem[] };
          return [
            {
              type: 'text',
              text: `Created ${v.kind} artifact "${v.title}" (id: ${v.artifactId}, rev: ${v.rev}).${formatWarningsText(v.warnings ?? [])}`,
            },
          ];
        },
        presentationMeta: (_args, value) => value,
      },
      async execute(args, exec) {
        const parsed = CreateArgsSchema.parse(args);
        const store = await resolveStore(exec);
        const sessionId = exec.agent?.id ?? 'default';
        const { artifact, warnings } = await store.create({
          id: parsed.id,
          sessionId,
          title: parsed.title,
          payload: parsed.payload,
        });
        return {
          ...(summarizeArtifactMeta(artifact, warnings) as Record<string, unknown>),
          warnings,
        };
      },
    }),

    defineTool({
      name: 'artifact_get',
      description:
        'Read the latest Artifact state, unconsumed user edits (pendingHumanChanges), static + browser runtime diagnostics, open comments, and snapshotRev.',
      parameters: {
        artifactId: { type: 'string', required: true, description: 'Artifact ID to inspect' },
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
          const v = value as { artifact?: Artifact };
          return v.artifact ? summarizeArtifactMeta(v.artifact) : {};
        },
      },
      async execute(args, exec) {
        const artifactId = z.string().min(1).parse(args.artifactId);
        const ack = typeof args.ackHumanChanges === 'boolean' ? args.ackHumanChanges : true;
        const store = await resolveStore(exec);
        const res = await store.getForAgent(artifactId, ack);
        return JSON.parse(JSON.stringify(res)) as Record<string, JsonValue>;
      },
    }),

    defineTool({
      name: 'artifact_patch_slides',
      description:
        'Incrementally update a Slides deck (replaceSlide, insertSlideAfter, deleteSlide, reorderSlides, patchBlock, setTheme) while preserving untouched slides, user edits, and comments.',
      parameters: {
        artifactId: { type: 'string', required: true },
        ops: { type: 'array', required: true, items: { type: 'json' } },
        replyToComments: { type: 'array', items: { type: 'json' } },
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
        'Update HTML for an HTML Bench or an Artboard variant while preserving comments, controlState, and valid tweakValues.',
      parameters: {
        artifactId: { type: 'string', required: true },
        variantId: { type: 'string', description: 'Target Artboard variant ID (omit for HTML Bench)' },
        html: { type: 'string', required: true },
        sharedTokensCss: { type: 'string' },
        replyToComments: { type: 'array', items: { type: 'json' } },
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
        'Incrementally patch Document blocks by blockId (replace, insertAfter, delete) without overwriting untouched blocks or comments.',
      parameters: {
        artifactId: { type: 'string', required: true },
        ops: { type: 'array', required: true, items: { type: 'json' } },
        noteAsks: { type: 'array', items: { type: 'json' } },
        replyToComments: { type: 'array', items: { type: 'json' } },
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
        const { artifact, warnings } = await store.patchDoc(parsed);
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
        replyToComments: { type: 'array', items: { type: 'json' } },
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
      name: 'artifact_patch_verify',
      description:
        'Update Verify claims (with real rawOutput, from, capturedAt, and copiedScalars) or gaps while honoring human reject locks.',
      parameters: {
        artifactId: { type: 'string', required: true },
        upsertClaims: { type: 'array', items: { type: 'json' } },
        upsertGaps: { type: 'array', items: { type: 'json' } },
        builtUrlOrHtml: { type: 'string' },
        replyToComments: { type: 'array', items: { type: 'json' } },
        snapshotRev: { type: 'integer' },
      },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render: (_args, value) => {
          const v = value as { artifactId: string; title: string; rev: number; warnings?: DiagnosticItem[] };
          return [
            {
              type: 'text',
              text: `Updated verify report "${v.title}" (id: ${v.artifactId}, rev: ${v.rev}).${formatWarningsText(v.warnings ?? [])}`,
            },
          ];
        },
        presentationMeta: (_args, value) => value,
      },
      async execute(args, exec) {
        const parsed = PatchVerifyArgsSchema.parse(args);
        const store = await resolveStore(exec);
        const { artifact, warnings } = await store.patchVerify(parsed);
        return {
          ...(summarizeArtifactMeta(artifact, warnings) as Record<string, unknown>),
          warnings,
        };
      },
    }),

    defineTool({
      name: 'artifact_resolve_comments',
      description:
        'Resolve open comments with Agent replies. Refuses if unread human follow-ups arrived after snapshotRev or if a Verify claim is still human-rejected.',
      parameters: {
        artifactId: { type: 'string', required: true },
        snapshotRev: { type: 'integer' },
        resolutions: { type: 'array', required: true, items: { type: 'json' } },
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
