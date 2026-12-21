import { defineTool } from '@deepseek-ai/dsh-tools';
import type { Context } from '@deepseek-ai/cordis';
import type { JsonValue } from '@deepseek-ai/dsh-util-values';
import { z } from 'zod';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import {
  ArtifactPayloadSchema,
  CommentReplyInputSchema,
  SlidePatchOpSchema,
  type Artifact,
  type DiagnosticItem,
} from '../shared/schema.js';
import { ACTIVE_ARTIFACT_KINDS, isActiveArtifactKind } from '../shared/protocol.js';
import { readArtifactSource, validateArtifactXml } from './artifact-source.js';
import { readMarkdownSource } from './markdown-file.js';
import { artifactDirPath } from './artifact-fs.js';
import type { ArtifactStore } from './store.js';
import { PPT_TEMPLATES, PPT_TEMPLATE_IDS } from '../shared/ppt-templates.js';
import {
  getPptMasterRuntime,
  loadPptMasterReferences,
  PPT_MASTER_GUIDE,
  PPT_MASTER_REFERENCE_TOPICS,
  preparePptMasterProject,
  stagePptMasterDeck,
} from './ppt-master.js';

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

function summarizeArtifactMeta(
  artifact: Artifact,
  warnings: DiagnosticItem[] = [],
): Record<string, JsonValue> {
  const openComments = artifact.comments.filter((c) => c.status === 'open').length;
  let itemCount = 0;
  if (artifact.payload.kind === 'slides') itemCount = artifact.payload.slides.length;
  else if (artifact.payload.kind === 'document') itemCount = Math.max(1, artifact.payload.markdown.split(/\r?\n/).length);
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

const sourceKinds = {
  html: { name: 'index.html', draft: 'draft.html', extensions: ['.html', '.htm'], tool: 'artifact_update_html',
    guide: 'Write a self-contained HTML page with inline CSS/JS. Use stable IDs on controls and data-art-id on significant elements. Optional controls use data-craft-tweaks.' },
  slides: { name: 'deck.xml', draft: 'draft.deck.xml', extensions: ['.xml'], tool: 'artifact_patch_slides',
    guide: 'Write <deck> with stable <slide id="..." layout="..."> IDs and <notes> for speaker notes. Use cover, fact, two-cols, code, quote or end as needed. Keep each slide focused. Use <col> for two-cols and CDATA for Mermaid or code.' },
} as const;
type SourceKind = keyof typeof sourceKinds;

function isSourceKind(kind: string): kind is SourceKind {
  return Object.hasOwn(sourceKinds, kind);
}

function sourcePaths(store: ArtifactStore, kind: SourceKind, artifactId: string) {
  const dir = artifactDirPath(store.baseDir, kind, artifactId);
  return { sourcePath: path.join(dir, sourceKinds[kind].name), draftPath: path.join(dir, sourceKinds[kind].draft) };
}

async function readSource(store: ArtifactStore, kind: SourceKind, filename: string): Promise<string> {
  const source = await readArtifactSource(filename, store.workspaceDir, store.baseDir, sourceKinds[kind].extensions);
  if (!source.trim()) throw new Error('sourceFile is empty.');
  return kind === 'slides' ? validateArtifactXml(source, filename, 'deck') : source;
}

const CreateArgsSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(1),
  kind: z.enum(ACTIVE_ARTIFACT_KINDS).optional(),
  payload: z.unknown().optional(),
  sourceFile: z.string().min(1).optional(),
  markdown: z.string().optional(),
});
const InlineCreatePayloadSchema = z.object({ kind: z.string().optional() }).passthrough();
const ActivePayloadSchema = ArtifactPayloadSchema.refine(
  (payload) => isActiveArtifactKind(payload.kind),
  'Artifact kind is paused.',
);

const PatchSlidesArgsSchema = z.object({
  artifactId: z.string().min(1),
  ops: z.array(SlidePatchOpSchema).min(1).optional(),
  sourceFile: z.string().min(1).optional(),
  replyToComments: z.array(CommentReplyInputSchema).optional(),
  snapshotRev: z.number().int().optional(),
  overwriteReason: z.string().optional(),
}).refine((input) => Boolean(input.ops) !== Boolean(input.sourceFile), 'Provide either ops or sourceFile.')
  .refine((input) => !input.sourceFile || input.snapshotRev !== undefined, 'sourceFile requires snapshotRev.');

const UpdateHtmlArgsSchema = z.object({
  artifactId: z.string().min(1),
  html: z.string().min(1).optional(),
  sourceFile: z.string().min(1).optional(),
  replyToComments: z.array(CommentReplyInputSchema).optional(),
  snapshotRev: z.number().int().optional(),
}).refine((input) => Boolean(input.html) !== Boolean(input.sourceFile), 'Provide either html or sourceFile.')
  .refine((input) => !input.sourceFile || input.snapshotRev !== undefined, 'sourceFile requires snapshotRev.');

const PatchDocArgsSchema = z.object({
  artifactId: z.string().min(1),
  markdown: z.string().optional(),
  sourceFile: z.string().min(1).optional(),
  snapshotRev: z.number().int().optional(),
}).refine((input) => (input.markdown !== undefined) !== Boolean(input.sourceFile), 'Provide either markdown or sourceFile.')
  .refine((input) => !input.sourceFile || input.snapshotRev !== undefined, 'sourceFile requires snapshotRev.');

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
        'Create a Craft artifact and render its card. Documents are native Markdown previews. Pass markdown directly for a document, or omit it to create a starter document.',
      parameters: {
        id: { type: 'string', description: 'Optional lowercase kebab-case slug id' },
        title: { type: 'string', required: true, description: 'Human-readable artifact title' },
        kind: { type: 'string', enum: ACTIVE_ARTIFACT_KINDS, description: 'Artifact type. Set this when creating an artifact.' },
        payload: {
          oneOf: [{ type: 'object', additionalProperties: true }, { type: 'string' }],
          description: 'Optional legacy inline content as an object or a JSON-encoded object. Omit for drafts and file-based creation.',
        },
        sourceFile: { type: 'string', description: 'A saved Markdown, index.html, or deck.xml file inside the workspace. Supply this when the native source already exists.' },
        markdown: { type: 'string', description: 'Native Markdown content for a document. The document is preview-only.' },
      },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render: (args, value) => {
          const v = value as {
            artifactId: string; kind: string; title: string; rev: number; warnings?: DiagnosticItem[];
            markdownPath?: string; sourcePath?: string; draftPath?: string; guide?: string;
          };
          const paths = v.markdownPath
            ? `\nPublished Markdown: ${v.markdownPath}`
            : v.sourcePath ? `\nPublished source: ${v.sourcePath}` : '';
          const draftSteps = v.guide && v.draftPath && isSourceKind(v.kind)
            ? `\nUse DSH write with file_path=${JSON.stringify(v.draftPath)} and the draft source as content.\nThen call ${sourceKinds[v.kind].tool}(${JSON.stringify({ artifactId: v.artifactId, sourceFile: v.draftPath, snapshotRev: v.rev })}).`
              : '';
          return [
            {
              type: 'text',
              text: `Created ${v.kind} artifact "${v.title}" (id: ${v.artifactId}, rev: ${v.rev}).${paths}${draftSteps}${v.guide ? '\n\n' + v.guide : ''}${formatWarningsText(v.warnings ?? [])}`,
            },
          ];
        },
        presentationMeta: (_args, value) => value,
      },
      async execute(args, exec) {
        const parsed = CreateArgsSchema.parse(args);
        let payload = parsed.payload;
        if (typeof payload === 'string') {
          try {
            payload = JSON.parse(payload);
          } catch {
            throw new Error('payload must be an object or its JSON encoding. For a draft, pass kind and title directly.');
          }
        }
        const inline = payload === undefined ? {} : InlineCreatePayloadSchema.parse(payload);
        if (parsed.kind && inline.kind !== undefined && parsed.kind !== inline.kind) {
          throw new Error('kind and payload.kind must match when both are provided.');
        }
        const artifactKind = parsed.kind ?? inline.kind;
        if (!artifactKind) throw new Error('Set kind to html, slides, or document.');
        const input: Record<string, unknown> = { ...inline, kind: artifactKind };
        if (input.pptMaster !== undefined) throw new Error('Use artifact_ppt_master to publish ppt-master slides.');
        const store = await resolveStore(exec);
        if (artifactKind === 'document') {
          input.markdown = parsed.sourceFile
            ? await readMarkdownSource(parsed.sourceFile, store.workspaceDir, store.baseDir)
            : parsed.markdown ?? (typeof input.markdown === 'string' ? input.markdown : `# ${parsed.title}\n`);
        }
        const kind = typeof input.kind === 'string' && isSourceKind(input.kind) ? input.kind : undefined;
        if (parsed.sourceFile && artifactKind !== 'document' && !kind) throw new Error('sourceFile is for Markdown, HTML, or slides.');
        let starter = false;
        if (kind) {
          const content = kind === 'slides' ? input.xml ?? input.slides : input.html;
          if (parsed.sourceFile && content !== undefined) throw new Error('Provide either sourceFile or inline content.');
          if (parsed.sourceFile) {
            const source = await readSource(store, kind, parsed.sourceFile);
            if (kind === 'slides') input.xml = source;
            else if (kind === 'html') input.html = source;
          } else if (content === undefined) {
            starter = true;
            if (kind === 'slides') input.xml = `<deck title="${parsed.title.replaceAll('&', '&amp;').replaceAll('"', '&quot;')}"><slide id="cover" layout="cover"><h1>${parsed.title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</h1></slide></deck>`;
            else if (kind === 'html') input.html = `<!doctype html><meta charset="utf-8"><title>${parsed.title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</title><main><h1>${parsed.title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</h1></main>`;
          }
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
          ...(artifact.payload.kind === 'document' ? { markdownPath: store.documentPaths(artifact.id).markdownPath } : {}),
          ...(kind ? sourcePaths(store, kind, artifact.id) : {}),
          ...(kind && starter ? { guide: sourceKinds[kind].guide } : {}),
          warnings,
        };
      },
    }),

    defineTool({
      name: 'artifact_get',
      description:
        'Read Artifact state and snapshotRev. Use view: "feedback" for pending comments, user edits, native source paths, and relevant document blocks.',
      parameters: {
        artifactId: { type: 'string', required: true, description: 'Artifact ID to inspect' },
        view: { type: 'string', enum: ['full', 'feedback'], description: 'Use feedback for comments and source paths. Full returns the entire artifact.' },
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
        const res = await store.getForAgent(artifactId, ack);
        const kind = res.artifact.payload.kind;
        const pptMaster = res.artifact.payload.kind === 'slides' && res.artifact.payload.pptMaster;
        const paths = pptMaster && res.artifact.payload.kind === 'slides'
          ? {
              projectDir: path.resolve(store.workspaceDir, pptMaster.projectDir),
              pages: res.artifact.payload.slides.map((s) => ({
                slideId: s.slideId,
                sourcePath: path.resolve(store.workspaceDir, pptMaster.projectDir, s.sourceFile!),
              })),
            }
          : kind === 'document' ? store.documentPaths(artifactId)
          : isSourceKind(kind) ? sourcePaths(store, kind, artifactId) : {};
        if (args.view === 'feedback') {
          return JSON.parse(JSON.stringify({
            ...summarizeArtifactMeta(res.artifact),
            snapshotRev: res.snapshotRev,
            unconsumedHumanChanges: res.unconsumedHumanChanges,
            ...paths,
            comments: res.artifact.comments.filter((c) => c.status === 'open' && c.waitingOn === 'agent'),
            diagnostics: [...res.artifact.diagnostics.staticIssues, ...res.artifact.diagnostics.runtimeIssues],
          })) as Record<string, JsonValue>;
        }
        return JSON.parse(JSON.stringify({ ...res, ...paths })) as Record<string, JsonValue>;
      },
    }),

    defineTool({
      name: 'artifact_ppt_master',
      description: 'For a new Craft Quick Generate deck, start with title. This returns an initialized project and a cover draft. Publish saved SVG pages with projectDir, or request specific upstream references with references.',
      parameters: {
        projectDir: { type: 'string', description: 'Workspace project directory containing svg_output and craft-slides.json.' },
        title: { type: 'string', description: 'Deck title. Without projectDir, initializes a new project and returns the cover draft and preview call.' },
        aspectRatio: { type: 'string', enum: ['16:9', '4:3'], description: 'Canvas for a new project, defaults to 16:9.' },
        templateId: { type: 'string', enum: PPT_TEMPLATE_IDS, description: 'Built-in 16:9 template for a new project. ' +
          PPT_TEMPLATE_IDS.map((id) => id + ' = ' + PPT_TEMPLATES[id].name).join(', ') },
        references: { type: 'array', items: { type: 'string', enum: PPT_MASTER_REFERENCE_TOPICS }, description: 'Return official authoring docs for these page types in one call.' },
        artifactId: { type: 'string', description: 'Existing ppt-master artifact to republish.' },
        snapshotRev: { type: 'integer', description: 'Latest artifact revision. Required when republishing.' },
        previewOnly: { type: 'boolean', description: 'Preview all saved pages on the same artifact after each new page. Skips final validation and PPTX compilation.' },
        exportPptx: { type: 'boolean', description: 'Also build a PPTX now when the user requests the file. Defaults to false.' },
        nativeChartsAndTables: { type: 'boolean', description: 'Export marked charts and tables as native PowerPoint objects.' },
        replyToComments: COMMENT_REPLIES,
      },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render: (_args, value) => {
          const { referenceText, templateSpecText, ...summary } = value;
          return [
            { type: 'text', text: JSON.stringify(summary, null, 2) },
            ...(typeof templateSpecText === 'string' ? [{ type: 'text' as const, text: templateSpecText }] : []),
            ...(typeof referenceText === 'string' ? [{ type: 'text' as const, text: referenceText }] : []),
          ];
        },
        presentationMeta: (_args, value) => typeof value.artifactId === 'string' ? value : null,
      },
      async execute(args, exec): Promise<Record<string, JsonValue>> {
        const input = z.object({
          projectDir: z.string().min(1).optional(), title: z.string().min(1).optional(),
          aspectRatio: z.enum(['16:9', '4:3']).default('16:9'),
          templateId: z.enum(PPT_TEMPLATE_IDS).optional(),
          references: z.array(z.enum(PPT_MASTER_REFERENCE_TOPICS)).optional(),
          artifactId: z.string().min(1).optional(), snapshotRev: z.number().int().optional(),
          previewOnly: z.boolean().default(false), exportPptx: z.boolean().default(false),
          nativeChartsAndTables: z.boolean().optional(),
          replyToComments: z.array(CommentReplyInputSchema).optional(),
        }).parse(args);
        if (!input.projectDir) {
          const retainedChartExport = input.nativeChartsAndTables ?? false;
          const referenceText = input.references?.length ? await loadPptMasterReferences(input.references) : undefined;
          if (!input.title) return {
            ...await getPptMasterRuntime(), guide: PPT_MASTER_GUIDE,
            ...(referenceText ? { referenceText } : {}),
          };
          const store = await resolveStore(exec);
          const project = await preparePptMasterProject(store.workspaceDir, input.title, input.aspectRatio, input.templateId);
          return {
            ...project, guide: PPT_MASTER_GUIDE,
            ...(input.templateId ? { templateGuide: 'Use the template instructions included in this result. Write 1280×720 SVG pages with transparent backgrounds and slide-local content. Craft applies the shared background and accent when publishing, including the PowerPoint master and blank layout.' } : {}),
            coverPublishArgs: {
              projectDir: project.projectDir, title: input.title, previewOnly: true,
              nativeChartsAndTables: retainedChartExport,
            },
            ...(referenceText ? { referenceText } : {}),
          };
        }
        if (input.templateId) throw new Error('Select the template when initializing a project with title.');
        const store = await resolveStore(exec);
        const current = input.artifactId ? await store.require(input.artifactId) : undefined;
        const currentPptMaster = current?.payload.kind === 'slides' ? current.payload.pptMaster : undefined;
        if (current && !currentPptMaster) {
          throw new Error('The artifact does not use ppt-master.');
        }
        if (current && current.rev !== input.snapshotRev) throw new Error('Artifact changed. Read the latest snapshotRev with artifact_get.');
        if (!current && !input.title) throw new Error('Provide a title for a new artifact.');
        if (input.previewOnly && (input.exportPptx || input.replyToComments?.length)) {
          throw new Error('Publish with final validation to export a PPTX or reply to comments.');
        }
        const id = current?.id ?? 'art_' + randomUUID().replace(/-/g, '').slice(0, 12);
        const sessionId = current?.sessionId ?? exec.agent?.id ?? 'default';
        const staged = await stagePptMasterDeck({
          ...input, projectDir: input.projectDir, workspaceDir: store.workspaceDir,
          baseDir: store.baseDir, artifactId: id, sessionId,
          previousTemplate: currentPptMaster ? { id: currentPptMaster.templateId } : undefined,
          nativeChartsAndTables: input.nativeChartsAndTables ?? currentPptMaster?.nativeChartsAndTables ?? false,
        });
        try {
          const { artifact, warnings } = current
            ? await store.patchSlides({
                artifactId: id, snapshotRev: input.snapshotRev, pptMasterDeck: staged.payload,
                replyToComments: input.replyToComments,
              })
            : await store.create({ id, sessionId, title: input.title!, payload: staged.payload });
          const pptMaster = staged.payload.pptMaster!;
          const publishArgs = {
            projectDir: input.projectDir, artifactId: id, snapshotRev: artifact.rev,
            nativeChartsAndTables: pptMaster.nativeChartsAndTables,
          };
          return {
            ...summarizeArtifactMeta(artifact, warnings), warnings,
            exportReady: pptMaster.exportReady,
            ...(pptMaster.templateId ? { templateId: pptMaster.templateId } : {}),
            ...(staged.pptxPath ? { pptxPath: staged.pptxPath, downloadPath: pptMaster.assetBase + '/deck.pptx' } : {}),
            ...(input.previewOnly ? { previewArgs: { ...publishArgs, previewOnly: true }, publishArgs } : {}),
          };
        } catch (error) {
          await staged.cleanup();
          throw error;
        }
      },
    }),

    defineTool({
      name: 'artifact_patch_slides',
      description:
        'Publish a saved deck.xml by sourceFile and snapshotRev, or use ops for a small incremental slide edit.',
      parameters: {
        artifactId: { type: 'string', required: true },
        ops: { type: 'array', items: { type: 'json' } },
        sourceFile: { type: 'string', description: 'Saved deck.xml or draft.deck.xml. Requires snapshotRev.' },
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
        const { sourceFile, ...patch } = parsed;
        const xml = sourceFile ? await readSource(store, 'slides', sourceFile) : undefined;
        const { artifact, warnings } = await store.patchSlides({ ...patch, xml });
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
        html: { type: 'string', description: 'Inline HTML for small pages.' },
        sourceFile: { type: 'string', description: 'Saved index.html or draft.html. Requires snapshotRev.' },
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
        const { sourceFile, ...patch } = parsed;
        const html = sourceFile ? await readSource(store, 'html', sourceFile) : patch.html!;
        const { artifact, warnings } = await store.updateHtml({ ...patch, html });
        return {
          ...(summarizeArtifactMeta(artifact, warnings) as Record<string, unknown>),
          warnings,
        };
      },
    }),

    defineTool({
      name: 'artifact_patch_doc',
      description:
        "Replace a Document's complete Markdown source. Use markdown for inline content or sourceFile for a saved .md file. Documents are preview-only.",
      parameters: {
        artifactId: { type: 'string', required: true },
        markdown: { type: 'string', description: 'Complete Markdown document content.' },
        sourceFile: { type: 'string', description: 'Saved .md file inside the workspace or Craft artifact directory. Requires snapshotRev.' },
        snapshotRev: { type: 'integer' },
      },
      output: {
        schema: { type: 'object', additionalProperties: true },
        render: (_args, value) => {
          const v = value as { artifactId: string; title: string; rev: number; warnings?: DiagnosticItem[] };
          return [{ type: 'text', text: `Updated Markdown document "${v.title}" (id: ${v.artifactId}, rev: ${v.rev}).${formatWarningsText(v.warnings ?? [])}` }];
        },
        presentationMeta: (_args, value) => value,
      },
      async execute(args, exec) {
        const parsed = PatchDocArgsSchema.parse(args);
        const hasInline = parsed.markdown !== undefined;
        if (hasInline === Boolean(parsed.sourceFile)) throw new Error('Provide either markdown or sourceFile.');
        if (parsed.sourceFile && parsed.snapshotRev === undefined) throw new Error('sourceFile requires snapshotRev.');
        const store = await resolveStore(exec);
        const markdown = parsed.sourceFile
          ? await readMarkdownSource(parsed.sourceFile, store.workspaceDir, store.baseDir)
          : parsed.markdown!;
        const { artifact, warnings } = await store.patchDoc({ artifactId: parsed.artifactId, markdown, snapshotRev: parsed.snapshotRev });
        return { ...(summarizeArtifactMeta(artifact, warnings) as Record<string, unknown>), markdownPath: store.documentPaths(artifact.id).markdownPath, warnings };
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

  ];

  for (const toolDef of toolDefs) {
    ctx.effect(() => toolsRuntime.register(toolDef));
  }
}
