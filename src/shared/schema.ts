import { z } from 'zod';
import { PPT_TEMPLATE_IDS } from './ppt-templates.js';

/** Supported stable identifier pattern across artifacts, slides, blocks, and comments. */
export const StableIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/, 'Invalid stable identifier');

export const ArtifactTypeSchema = z.enum([
  'slides',
  'artboard',
  'html',
  'document',
  'whiteboard',
  'verify',
]);
export type ArtifactType = z.infer<typeof ArtifactTypeSchema>;

export const DocumentTextRangeSchema = z.object({
  blockId: z.string(),
  quote: z.string(),
  start: z.number().int().nonnegative(),
});

export const DocumentDiagramAnchorSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('node'), id: z.string() }),
  z.object({ kind: z.literal('edge'), from: z.string(), to: z.string(), index: z.number().int().nonnegative() }),
]);
export type DocumentDiagramAnchor = z.infer<typeof DocumentDiagramAnchorSchema>;

// ============================================================================
// Comment Anchors & Delivery Receipt State Machine
// ============================================================================

const HtmlViewportSchema = z.object({ w: z.number().positive(), h: z.number().positive() });

export const CommentAnchorSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('slide_block'),
    slideId: z.string(),
    blockIds: z.array(z.string()).default([]),
    xRatio: z.number().min(0).max(1).optional(),
    yRatio: z.number().min(0).max(1).optional(),
    quote: z.string().max(240).optional(),
  }),
  z.object({
    kind: z.literal('element'),
    variantId: z.string(),
    selector: z.string(),
    reactComponent: z.string().optional(),
    sourceLocation: z
      .object({
        file: z.string(),
        line: z.number().int().positive().optional(),
      })
      .optional(),
    xRatio: z.number().min(0).max(1),
    yRatio: z.number().min(0).max(1),
    quote: z.string().max(240).optional(),
    html: z.object({
      route: z.string(),
      viewport: HtmlViewportSchema,
      rect: z.object({ x: z.number(), y: z.number(), w: z.number(), h: z.number() }).optional(),
      tag: z.string().optional(),
    }).optional(),
  }),
  z.object({
    kind: z.literal('html_page'),
    route: z.string(),
    viewport: HtmlViewportSchema,
  }),
  z.object({
    kind: z.literal('block'),
    blockId: z.string(),
    quote: z.string().max(240).optional(),
    textOffset: z.number().int().nonnegative().optional(),
    textRanges: z.array(DocumentTextRangeSchema).optional(),
    diagram: DocumentDiagramAnchorSchema.optional(),
    target: z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('mermaid'), elementId: z.string() }),
      z.object({
        kind: z.literal('whiteboard'),
        artifactId: z.string(),
        frameId: z.string().optional(),
        elementId: z.string(),
      }),
    ]).optional(),
  }),
  z.object({
    kind: z.literal('whiteboard_node'),
    pageId: z.string(),
    elementId: z.string().optional(),
    elements: z.array(z.string()).optional(),
    revs: z.record(z.string(), z.number()).optional(),
    x: z.number().optional(),
    y: z.number().optional(),
    quote: z.string().max(240).optional(),
  }),
  z.object({
    kind: z.literal('verify_item'),
    itemId: z.string(),
  }),
]);
export type CommentAnchor = z.infer<typeof CommentAnchorSchema>;

export const CommentMessageSchema = z.object({
  id: z.string(),
  author: z.enum(['user', 'agent']),
  body: z.string(),
  createdAt: z.string(),
});
export type CommentMessage = z.infer<typeof CommentMessageSchema>;

export const CommentPinSchema = z.object({
  id: z.string(),
  author: z.enum(['user', 'agent']),
  anchor: CommentAnchorSchema,
  body: z.string(),
  status: z.enum(['open', 'resolved']).default('open'),
  waitingOn: z.enum(['agent', 'human']).default('agent'),
  unreadByAgent: z.boolean().default(true),
  orphan: z.boolean().default(false),
  createdAt: z.string(),
  updatedAt: z.string(),
  replies: z.array(CommentMessageSchema).default([]),
});
export type CommentPin = z.infer<typeof CommentPinSchema>;

// ============================================================================
// Human-Edit Protection Ledger & Dual-Stage Diagnostics
// ============================================================================

export const HumanChangeEntrySchema = z.object({
  seq: z.number().int().positive(),
  targetType: z.enum([
    'slide',
    'slide_block',
    'slide_order',
    'doc_block',
    'whiteboard_scene',
    'artboard_tweak',
    'html_tweak',
  ]),
  targetId: z.string(),
  field: z.string(),
  previousValue: z.unknown().optional(),
  currentValue: z.unknown().optional(),
  editedAt: z.string(),
});
export type HumanChangeEntry = z.infer<typeof HumanChangeEntrySchema>;

export const DiagnosticItemSchema = z.object({
  code: z.string(),
  severity: z.enum(['error', 'warning']),
  source: z.enum(['static', 'browser']),
  location: z.string().optional(),
  message: z.string(),
});
export type DiagnosticItem = z.infer<typeof DiagnosticItemSchema>;

export const ArtifactDiagnosticsSchema = z.object({
  staticIssues: z.array(DiagnosticItemSchema).default([]),
  runtimeIssues: z.array(DiagnosticItemSchema).default([]),
  browserCheckedRev: z.number().int().min(0).default(0),
});
export type ArtifactDiagnostics = z.infer<typeof ArtifactDiagnosticsSchema>;

// ============================================================================
// 1. Slides Payload (Core Priority)
// ============================================================================

export const ThemeColorRefSchema = z.union([
  z.enum(['paper', 'surface', 'ink', 'muted', 'faint', 'accent', 'info']),
  z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/, 'Expected #RRGGBB or #RRGGBBAA'),
]);

export const SlideBlockStyleSchema = z.object({
  x: z.number().min(0).max(1280).optional(),
  y: z.number().min(0).max(720).optional(),
  w: z.union([z.number().min(20).max(1280), z.literal('fill')]).optional(),
  h: z.number().min(20).max(720).optional(),
  fit: z.enum(['clip', 'shrink']).optional(),
  size: z.number().min(8).max(400).optional(),
  weight: z.number().int().min(100).max(900).optional(),
  font: z.string().max(80).optional(),
  leading: z.number().min(0.8).max(3).optional(),
  tracking: z.number().min(-20).max(100).optional(),
  align: z.enum(['left', 'center', 'right', 'justify']).optional(),
  color: ThemeColorRefSchema.optional(),
  pad: z.number().min(0).max(200).optional(),
  fill: ThemeColorRefSchema.optional(),
  opacity: z.number().min(0).max(100).optional(),
  radius: z.number().min(0).max(360).optional(),
  border: z.enum(['solid', 'dashed', 'dotted']).optional(),
  shadow: z.string().max(64).optional(),
});
export type SlideBlockStyle = z.infer<typeof SlideBlockStyleSchema>;

export const SlideBlockSchema = z.object({
  blockId: StableIdSchema,
  type: z.enum([
    'title',
    'subtitle',
    'label',
    'bullets',
    'text',
    'code',
    'magic_move',
    'callout',
    'metric',
    'quote',
    'mermaid',
    'math',
    'image',
    'html_embed',
    'artifact_embed',
  ]),
  content: z.string(),
  items: z.array(z.string()).optional(),
  codeLang: z.string().optional(),
  codeHighlightLines: z.string().optional(),
  codeDiff: z.boolean().optional(),
  magicSteps: z.array(z.string()).min(2).optional(),
  embedTarget: z
    .object({
      kind: z.string().optional(),
      artifactId: z.string(),
      frame: z.string().optional(),
      subId: z.string().optional(),
    })
    .optional(),
  step: z.union([z.number().int().min(1), z.literal('with')]).optional(),
  steps: z.boolean().optional(),
  morphKey: z.string().optional(),
  slot: z.enum(['header', 'main', 'left', 'right', 'footer']).default('main'),
  style: SlideBlockStyleSchema.optional(),
});
export type SlideBlock = z.infer<typeof SlideBlockSchema>;

export const SlideLayoutSchema = z.enum([
  'cover',
  'section',
  'statement',
  'two_column',
  'image',
  'quote',
  'fact',
  'code',
  'metrics_grid',
  'end',
  'blank',
]);

export const SlideTransitionSchema = z.enum(['view', 'fade', 'slide-left', 'slide-up', 'none']);

export const SlideSchema = z.object({
  slideId: StableIdSchema,
  sourceFile: z.string().optional(),
  layout: SlideLayoutSchema,
  title: z.string().optional(),
  groupId: z.string().optional(),
  free: z.boolean().default(false),
  hidden: z.boolean().default(false),
  zoom: z.number().min(0.3).max(1).optional(),
  transition: SlideTransitionSchema.optional(),
  notes: z.string().default(''),
  blocks: z.array(SlideBlockSchema),
});
export type Slide = z.infer<typeof SlideSchema>;

export const SlideGroupSchema = z.object({
  id: StableIdSchema,
  title: z.string(),
});
export type SlideGroup = z.infer<typeof SlideGroupSchema>;

export const SlidesPayloadSchema = z.object({
  kind: z.literal('slides'),
  pptMaster: z.object({
    projectDir: z.string(),
    templateId: z.enum(PPT_TEMPLATE_IDS).optional(),
    assetBase: z.string(),
    snapshot: z.string().uuid(),
    exportReady: z.boolean(),
    nativeChartsAndTables: z.boolean().default(false),
  }).optional(),
  xml: z.string().optional(),
  aspectRatio: z.enum(['16:9', '4:3']).default('16:9'),
  themePreset: z.enum(['paper', 'mono']).default('paper'),
  theme: z.enum(['auto', 'light', 'dark']).default('auto'),
  accentColor: z.string().default('#3186ff'),
  defaultTransition: SlideTransitionSchema.default('view'),
  groups: z.array(SlideGroupSchema).default([]),
  slides: z.array(SlideSchema).default([]),
});
export type SlidesPayload = z.infer<typeof SlidesPayloadSchema>;

// ============================================================================
// 2. Artboard Payload
// ============================================================================

export const ArtboardVariantSchema = z.object({
  id: StableIdSchema,
  title: z.string(),
  summary: z.string().optional(),
  page: z.string().optional(),
  recommended: z.boolean().default(false),
  deviceFrame: z.enum(['desktop', 'phone', 'tablet', 'component']).default('component'),
  w: z.number().int().min(120).max(2560).default(640),
  h: z.number().int().min(120).max(2560).default(400),
  x: z.number().optional(),
  y: z.number().optional(),
  html: z.string(),
  props: z.record(z.string(), z.unknown()).optional(),
});
export type ArtboardVariant = z.infer<typeof ArtboardVariantSchema>;

export const ArtboardGroupSchema = z.object({
  id: StableIdSchema,
  title: z.string(),
  mode: z.enum(['organize', 'choose', 'verify']).default('choose'),
  variantIds: z.array(z.string()),
  recommendedVariantId: z.string().optional(),
  selectedVariantId: z.string().optional(),
  verdict: z.enum(['pending', 'pass', 'reject']).optional(),
  from: z.string().optional(),
  capturedAt: z.string().optional(),
});
export type ArtboardGroup = z.infer<typeof ArtboardGroupSchema>;

export const ArtboardFlowEdgeSchema = z.object({
  id: StableIdSchema,
  from: z.string(),
  to: z.string(),
  label: z.string().max(32).optional(),
});

export const ArtboardFlowConditionSchema = z.object({
  id: StableIdSchema,
  text: z.string(),
  x: z.number().optional(),
  y: z.number().optional(),
});

export const InspectorTweakSchema = z.object({
  variantId: z.string(),
  selector: z.string(),
  property: z.string(),
  fromValue: z.string(),
  toValue: z.string(),
});
export type InspectorTweak = z.infer<typeof InspectorTweakSchema>;

export const ArtboardPageSchema = z.object({
  id: StableIdSchema,
  name: z.string(),
});

export const ArtboardNoteSchema = z.object({
  id: StableIdSchema,
  kind: z.enum(['title', 'sticky', 'condition']).default('sticky'),
  page: z.string().optional(),
  x: z.number().optional(),
  y: z.number().optional(),
  text: z.string(),
  description: z.string().optional(),
  color: z.string().optional(),
  beside: z.string().optional(),
});

export const ArtboardPayloadSchema = z.object({
  kind: z.literal('artboard'),
  prompt: z.string().default(''),
  roundStatus: z.enum(['draft', 'submitted']).default('draft'),
  sharedTokensCss: z.string().optional(),
  activePage: z.string().optional(),
  pages: z.array(ArtboardPageSchema).optional(),
  notes: z.array(ArtboardNoteSchema).optional(),
  selectedVariantId: z.string().optional(),
  variants: z.array(ArtboardVariantSchema).min(1).max(12),
  groups: z.array(ArtboardGroupSchema).default([]),
  edges: z.array(ArtboardFlowEdgeSchema).default([]),
  conditions: z.array(ArtboardFlowConditionSchema).default([]),
  inspectorTweaks: z.array(InspectorTweakSchema).default([]),
  removedElements: z
    .array(
      z.object({
        variantId: z.string(),
        selector: z.string(),
        text: z.string().optional(),
      }),
    )
    .default([]),
});
export type ArtboardPayload = z.infer<typeof ArtboardPayloadSchema>;

// ============================================================================
// 3. HTML Bench Payload
// ============================================================================

export const TweakControlDefSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('color'),
    default: z.string(),
    label: z.string().optional(),
    section: z.string().optional(),
    options: z.array(z.string()).max(32).optional(),
  }),
  z.object({
    type: z.literal('range'),
    default: z.number(),
    min: z.number(),
    max: z.number(),
    step: z.number().positive().default(1),
    label: z.string().optional(),
    section: z.string().optional(),
  }),
  z.object({
    type: z.literal('number'),
    default: z.number(),
    min: z.number().optional(),
    max: z.number().optional(),
    step: z.number().positive().optional(),
    label: z.string().optional(),
    section: z.string().optional(),
  }),
  z.object({
    type: z.literal('boolean'),
    default: z.boolean(),
    label: z.string().optional(),
    section: z.string().optional(),
  }),
  z.object({
    type: z.literal('enum'),
    default: z.string(),
    options: z
      .array(z.union([z.string(), z.object({ value: z.string(), label: z.string() })]))
      .min(1)
      .max(32),
    label: z.string().optional(),
    section: z.string().optional(),
  }),
  z.object({
    type: z.literal('text'),
    default: z.string().max(512),
    label: z.string().optional(),
    section: z.string().optional(),
  }),
]);
export type TweakControlDef = z.infer<typeof TweakControlDefSchema>;

export const HtmlBenchPayloadSchema = z.object({
  kind: z.literal('html'),
  html: z.string(),
  controlState: z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .default({}),
  tweakSchema: z.record(z.string(), TweakControlDefSchema).optional(),
  tweakValues: z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .default({}),
});
export type HtmlBenchPayload = z.infer<typeof HtmlBenchPayloadSchema>;

// ============================================================================
// 4. Document Payload
// ============================================================================

export const DocAskSchema = z.object({
  askId: StableIdSchema,
  prompt: z.string(),
  options: z
    .array(
      z.object({
        value: z.string(),
        label: z.string(),
      }),
    )
    .optional(),
  recommend: z.string().optional(),
  chosenValue: z.string().optional(),
  submitted: z.boolean().default(false),
});
export type DocAsk = z.infer<typeof DocAskSchema>;

export const DocRefSchema = z.object({
  targetKind: z.string(),
  artifactId: z.string(),
  subId: z.string().optional(),
  label: z.string().optional(),
  group: z.string().optional(),
  block: z.string().optional(),
  frame: z.string().optional(),
  to: z.string().optional(),
  shot: z.string().optional(),
  embed: z.boolean().optional(),
});
export type DocRef = z.infer<typeof DocRefSchema>;

export const DocStepItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  bodyXml: z.string(),
});
export type DocStepItem = z.infer<typeof DocStepItemSchema>;

export const DocTableCellSchema = z.object({
  isHeader: z.boolean().default(false),
  contentXml: z.string(),
});
export type DocTableCell = z.infer<typeof DocTableCellSchema>;

export const DocFootnoteDefSchema = z.object({
  ref: z.string(),
  contentXml: z.string(),
});
export type DocFootnoteDef = z.infer<typeof DocFootnoteDefSchema>;

export const DocBlockSchema = z.object({
  blockId: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/, 'Invalid document block identifier'),
  type: z.enum([
    'heading',
    'paragraph',
    'list',
    'checklist',
    'code',
    'mermaid',
    'math',
    'chart',
    'callout',
    'details',
    'steps',
    'table',
    'hr',
    'image',
    'footnote_section',
    'quote',
  ]),
  level: z.number().int().min(1).max(4).optional(),
  markdown: z.string().default(''),
  rawXml: z.string().optional(),
  rawOuterXml: z.string().optional(),
  summary: z.string().optional(),
  detailsOpen: z.boolean().optional(),
  alertType: z.enum(['note', 'tip', 'important', 'warning', 'caution']).optional(),
  codeLang: z.string().optional(),
  ordered: z.boolean().optional(),
  listStart: z.number().int().optional(),
  listItems: z
    .array(
      z.object({
        checked: z.boolean().optional(),
        contentXml: z.string(),
      }),
    )
    .optional(),
  chartSpec: z.record(z.string(), z.unknown()).optional(),
  steps: z.array(DocStepItemSchema).optional(),
  tableRows: z.array(z.array(DocTableCellSchema)).optional(),
  footnotes: z.array(DocFootnoteDefSchema).optional(),
  imageSrc: z.string().optional(),
  imageAlt: z.string().optional(),
  imageWidth: z.union([z.number(), z.string()]).optional(),
  imageHeight: z.union([z.number(), z.string()]).optional(),
  imageCaption: z.string().optional(),
  asks: z.array(DocAskSchema).optional(),
  refs: z.array(DocRefSchema).optional(),
});
export type DocBlock = z.infer<typeof DocBlockSchema>;

export const DocumentPayloadSchema = z.object({
  kind: z.literal('document'),
  xml: z.string().min(1),
  blocks: z.array(DocBlockSchema).default([]),
  embeddedWhiteboards: z.record(z.string(), z.unknown()).optional(),
});
export type DocumentPayload = z.infer<typeof DocumentPayloadSchema>;

// ============================================================================
// 4b. Whiteboard Payload (Excalidraw Multi-Page Scene)
// ============================================================================

export const WhiteboardPageSchema = z.object({
  id: StableIdSchema,
  name: z.string(),
  scene: z.record(z.string(), z.unknown()),
});
export type WhiteboardPage = z.infer<typeof WhiteboardPageSchema>;

export const WhiteboardPayloadSchema = z.object({
  kind: z.literal('whiteboard'),
  activePageId: z.string().optional(),
  pages: z.array(WhiteboardPageSchema).default([]),
  scene: z.record(z.string(), z.unknown()).optional(),
});
export type WhiteboardPayload = z.infer<typeof WhiteboardPayloadSchema>;

// ============================================================================
// 5. Verify Payload
// ============================================================================

export const VerifyClaimSchema = z.object({
  id: StableIdSchema,
  judge: z.enum(['agent', 'human']).default('agent'),
  claim: z.string(),
  resultSummary: z.string().optional(),
  copiedScalars: z.array(z.string()).default([]),
  command: z.string().optional(),
  from: z.string().optional(),
  capturedAt: z.string().optional(),
  status: z.enum(['verified', 'failed', 'unverified']),
  rawOutput: z.string().optional(),
  outputSrc: z.string().optional(),
  detailXml: z.string().optional(),
  askText: z.string().optional(),
  userVerdict: z.enum(['pending', 'pass', 'reject', 'waive']).default('pending'),
  humanLockedRejected: z.boolean().default(false),
});
export type VerifyClaim = z.infer<typeof VerifyClaimSchema>;

export const VerifyGapSchema = z.object({
  id: StableIdSchema,
  title: z.string(),
  why: z.string(),
  needs: z.string(),
  waived: z.boolean().default(false),
});
export type VerifyGap = z.infer<typeof VerifyGapSchema>;

export const VerifyPayloadSchema = z.object({
  kind: z.literal('verify'),
  xml: z.string().optional(),
  summaryXml: z.string().optional(),
  refs: z.array(DocRefSchema).optional(),
  approvedVariantHtml: z.string().optional(),
  builtUrlOrHtml: z.string().optional(),
  linkedArtifactIds: z.array(z.string()).default([]),
  claims: z.array(VerifyClaimSchema).default([]),
  gaps: z.array(VerifyGapSchema).default([]),
  overallVerdict: z.enum(['pending', 'pass', 'reject']).default('pending'),
});
export type VerifyPayload = z.infer<typeof VerifyPayloadSchema>;

// ============================================================================
// Top-level Artifact Entity & Patch Ops
// ============================================================================

export const ArtifactPayloadSchema = z.discriminatedUnion('kind', [
  SlidesPayloadSchema,
  ArtboardPayloadSchema,
  HtmlBenchPayloadSchema,
  DocumentPayloadSchema,
  WhiteboardPayloadSchema,
  VerifyPayloadSchema,
]);
export type ArtifactPayload = z.infer<typeof ArtifactPayloadSchema>;
export type ArtifactPayloadInput = z.input<typeof ArtifactPayloadSchema>;

export const ArtifactSchema = z.object({
  id: z.string(),
  sessionId: z.string(),
  title: z.string(),
  rev: z.number().int().min(1),
  lastEditedBy: z.enum(['user', 'agent']).default('agent'),
  updatedAt: z.string(),
  humanEditSeq: z.number().int().min(0).default(0),
  agentAckedSeq: z.number().int().min(0).default(0),
  pendingHumanChanges: z.array(HumanChangeEntrySchema).default([]),
  diagnostics: ArtifactDiagnosticsSchema.default({}),
  payload: ArtifactPayloadSchema,
  comments: z.array(CommentPinSchema).default([]),
});
export type Artifact = z.infer<typeof ArtifactSchema>;

export const SlidePatchOpSchema = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('replaceSlide'),
    slide: SlideSchema,
  }),
  z.object({
    op: z.literal('insertSlideAfter'),
    afterSlideId: z.string().nullable(),
    slide: SlideSchema,
  }),
  z.object({
    op: z.literal('deleteSlide'),
    slideId: z.string(),
  }),
  z.object({
    op: z.literal('reorderSlides'),
    slideIds: z.array(z.string()).min(1),
  }),
  z.object({
    op: z.literal('patchBlock'),
    slideId: z.string(),
    blockId: z.string(),
    patch: SlideBlockSchema.partial().omit({ blockId: true }),
  }),
  z.object({
    op: z.literal('setTheme'),
    themePreset: z.enum(['paper', 'mono']).optional(),
    theme: z.enum(['auto', 'light', 'dark']).optional(),
    accentColor: z.string().optional(),
    aspectRatio: z.enum(['16:9', '4:3']).optional(),
  }),
]);
export type SlidePatchOp = z.infer<typeof SlidePatchOpSchema>;

export const DocPatchOpSchema = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('replace'),
    block: DocBlockSchema,
  }),
  z.object({
    op: z.literal('insertAfter'),
    afterBlockId: z.string().nullable(),
    block: DocBlockSchema,
  }),
  z.object({
    op: z.literal('delete'),
    blockId: z.string(),
  }),
]);
export type DocPatchOp = z.infer<typeof DocPatchOpSchema>;

export const CommentReplyInputSchema = z.object({
  commentId: z.string(),
  reply: z.string(),
  resolve: z.boolean().default(true),
});
export type CommentReplyInput = z.infer<typeof CommentReplyInputSchema>;
