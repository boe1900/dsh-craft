import { randomUUID } from 'node:crypto';
import path from 'node:path';
import {
  listArtifactsOnDisk,
  artifactDirPath,
  readArtifactAsync,
  readArtifactSync,
  writeArtifactSplitAtomic,
} from './artifact-fs.js';
import { parseDeckXml, patchDeckSlideXml, serializeSlidesToXml } from '../shared/deck-xml.js';
import { parseDocXml, serializeDocToXml, updateAskInXml } from '../shared/doc-xml.js';
import { parseVerifyXml, serializeVerifyToXml } from '../shared/verify-xml.js';
import { parseTweaksFromHtml, resolveTweakValues } from '../shared/tweaks.js';
import {
  ArtifactSchema,
  SlideBlockSchema,
  type Artifact,
  type ArtifactPayload,
  type ArtifactPayloadInput,
  type CommentAnchor,
  type CommentPin,
  type CommentReplyInput,
  type DiagnosticItem,
  type DocPatchOp,
  type HumanChangeEntry,
  type SlidePatchOp,
  type SlidesPayload,
  type VerifyClaim,
  type VerifyGap,
} from '../shared/schema.js';
import type {
  ReportRuntimeDiagnosticsRequest,
  SubmitFeedbackRequest,
  UserEditOperation,
} from '../shared/protocol.js';
import {
  detectSlideHumanOverwrites,
  runStaticDiagnostics,
  validateVerifyClaims,
} from './diagnostics.js';

export class ConflictError extends Error {
  readonly code = 'CONFLICT';
  readonly latestArtifact: Artifact;
  constructor(message: string, latestArtifact: Artifact) {
    super(message);
    this.name = 'ConflictError';
    this.latestArtifact = latestArtifact;
  }
}

export class UnconsumedHumanEditsError extends Error {
  readonly code = 'E_UNCONSUMED_HUMAN_EDITS';
  readonly changes: HumanChangeEntry[];
  constructor(artifactId: string, changes: HumanChangeEntry[]) {
    super(
      `Artifact "${artifactId}" has ${changes.length} unconsumed human edit(s). Call artifact_get first to inspect user edits before patching.`,
    );
    this.name = 'UnconsumedHumanEditsError';
    this.changes = changes;
  }
}

export class UnreadCommentError extends Error {
  readonly code = 'E_REJECT_OPEN';
  constructor(message: string) {
    super(message);
    this.name = 'UnreadCommentError';
  }
}

export interface StoreListener {
  (artifact: Artifact): void;
}

export class ArtifactStore {
  readonly workspaceDir: string;
  private readonly rootDir: string;
  private readonly cache = new Map<string, Artifact>();
  private readonly listeners = new Set<StoreListener>();
  private readonly artifactWrites = new Map<string, Promise<void>>();

  constructor(workspaceRoot: string, artifactsSubdir = '.dsh-artifacts') {
    this.workspaceDir = path.resolve(workspaceRoot);
    this.rootDir = path.resolve(this.workspaceDir, artifactsSubdir);
  }

  get baseDir(): string {
    return this.rootDir;
  }

  documentPaths(artifactId: string): { xmlPath: string; draftXmlPath: string } {
    const dir = artifactDirPath(this.rootDir, 'document', artifactId);
    return { xmlPath: path.join(dir, 'doc.xml'), draftXmlPath: path.join(dir, 'draft.xml') };
  }

  onUpdate(listener: StoreListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emitUpdate(artifact: Artifact): void {
    for (const listener of this.listeners) {
      try {
        listener(artifact);
      } catch {
        // Isolate listener failures.
      }
    }
  }

  private lookupSync = (artifactId: string): Artifact | undefined => {
    if (this.cache.has(artifactId)) return this.cache.get(artifactId);
    const parsed = readArtifactSync(this.rootDir, artifactId);
    if (parsed) this.cache.set(artifactId, parsed);
    return parsed;
  };

  async read(artifactId: string): Promise<Artifact | undefined> {
    await this.artifactWrites.get(artifactId);
    const parsed = await readArtifactAsync(this.rootDir, artifactId);
    if (parsed) this.cache.set(artifactId, parsed);
    return parsed;
  }

  async require(artifactId: string): Promise<Artifact> {
    const artifact = await this.read(artifactId);
    if (!artifact) throw new Error(`Artifact "${artifactId}" not found.`);
    return artifact;
  }

  async listBySession(sessionId?: string): Promise<Artifact[]> {
    return listArtifactsOnDisk(this.rootDir, sessionId);
  }

  private async writeAtomic(artifact: Artifact, expectedRev?: number | null, deletedCommentId?: string): Promise<Artifact> {
    const save = async () => {
      const normalized = await writeArtifactSplitAtomic(this.rootDir, artifact, deletedCommentId);
      this.cache.set(normalized.id, normalized);
      this.emitUpdate(normalized);
      return normalized;
    };
    if (expectedRev === undefined) return save();

    const queued = this.artifactWrites.get(artifact.id) ?? Promise.resolve();
    const write = queued.then(async () => {
      const latest = await readArtifactAsync(this.rootDir, artifact.id);
      if (expectedRev === null && latest) {
        throw new Error(`Artifact "${artifact.id}" already exists.`);
      }
      if (expectedRev !== null && latest?.rev !== expectedRev) {
        if (!latest) throw new Error(`Artifact "${artifact.id}" no longer exists.`);
        throw new ConflictError(`Artifact "${artifact.id}" changed. Expected revision ${expectedRev}, found ${latest.rev}.`, latest);
      }
      return save();
    });
    const done = write.then(() => {}, () => {});
    this.artifactWrites.set(artifact.id, done);
    try {
      return await write;
    } finally {
      if (this.artifactWrites.get(artifact.id) === done) this.artifactWrites.delete(artifact.id);
    }
  }

  private finalizeAgentArtifact(artifact: Artifact): Artifact {
    let next = artifact;
    if (next.payload.kind === 'slides') {
      let sp = next.payload;
      if (sp.xml && sp.slides.length === 0) {
        const parsed = parseDeckXml(sp.xml);
        sp = {
          ...sp,
          themePreset: parsed.themePreset,
          theme: parsed.theme,
          accentColor: parsed.accentColor,
          defaultTransition: parsed.defaultTransition,
          aspectRatio: parsed.aspectRatio,
          groups: parsed.groups.length > 0 ? parsed.groups : sp.groups,
          slides: parsed.slides,
        };
      }
      if (sp.slides.length === 0) {
        throw new Error('Slides payload requires at least 1 slide (or valid deck.xml).');
      }
      if (!sp.xml && !sp.pptMaster) {
        sp = { ...sp, xml: serializeSlidesToXml(sp, next.title) };
      }
      next = { ...next, payload: sp };
    }
    if (next.payload.kind === 'artboard') {
      if ((next.payload.pages?.length ?? 0) > 0 && !next.payload.activePage) {
        next = {
          ...next,
          payload: { ...next.payload, activePage: next.payload.pages![0]!.id },
        };
      }
    }
    if (next.payload.kind === 'verify') {
      let vp = next.payload;
      if (vp.xml && vp.claims.length === 0) {
        const parsed = parseVerifyXml(vp.xml);
        vp = {
          ...vp,
          summaryXml: vp.summaryXml ?? parsed.summaryXml,
          refs: (vp.refs?.length ?? 0) > 0 ? vp.refs : parsed.refs,
          linkedArtifactIds:
            vp.linkedArtifactIds.length > 0 ? vp.linkedArtifactIds : parsed.linkedArtifactIds,
          claims: parsed.claims,
          gaps: vp.gaps.length > 0 ? vp.gaps : parsed.gaps,
        };
      }
      const { normalizedClaims } = validateVerifyClaims(vp.claims);
      const updatedVp = {
        ...vp,
        claims: normalizedClaims,
      };
      next = {
        ...next,
        payload: {
          ...updatedVp,
          xml: updatedVp.xml ?? serializeVerifyToXml(updatedVp, next.title),
        },
      };
    }
    if (next.payload.kind === 'html') {
      const parsed = parseTweaksFromHtml(next.payload.html);
      const tweakSchema =
        Object.keys(parsed.controls).length > 0 ? parsed.controls : next.payload.tweakSchema;
      next = {
        ...next,
        payload: {
          ...next.payload,
          tweakSchema,
          tweakValues: resolveTweakValues(tweakSchema, next.payload.tweakValues),
        },
      };
    }
    if (next.payload.kind === 'document') {
      const xml = next.payload.xml;
      const blocks = parseDocXml(xml).blocks;
      next = {
        ...next,
        payload: {
          ...next.payload,
          blocks,
          xml,
        },
      };
    }
    if (next.payload.kind === 'whiteboard') {
      const pages =
        next.payload.pages.length > 0
          ? next.payload.pages
          : [
              {
                id: 'main',
                name: '主画布',
                scene: next.payload.scene ?? { type: 'excalidraw', version: 2, elements: [] },
              },
            ];
      next = {
        ...next,
        payload: {
          ...next.payload,
          pages,
          activePageId: next.payload.activePageId ?? pages[0]!.id,
        },
      };
    }

    const staticIssues = runStaticDiagnostics(next, this.lookupSync);
    const updatedComments = markOrphanedComments(next);
    return {
      ...next,
      comments: updatedComments,
      diagnostics: {
        ...next.diagnostics,
        staticIssues,
      },
    };
  }

  async create(input: {
    id?: string;
    sessionId: string;
    title: string;
    payload: ArtifactPayloadInput;
  }): Promise<{ artifact: Artifact; warnings: DiagnosticItem[] }> {
    const id = input.id ?? `art_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const now = new Date().toISOString();
    const initial: Artifact = ArtifactSchema.parse({
      id,
      sessionId: input.sessionId,
      title: input.title,
      rev: 1,
      lastEditedBy: 'agent',
      updatedAt: now,
      humanEditSeq: 0,
      agentAckedSeq: 0,
      pendingHumanChanges: [],
      diagnostics: {
        staticIssues: [],
        runtimeIssues: [],
        browserCheckedRev: 0,
      },
      payload: input.payload,
      comments: [],
    });
    const finalized = this.finalizeAgentArtifact(initial);
    const saved = await this.writeAtomic(finalized, null);
    return { artifact: saved, warnings: saved.diagnostics.staticIssues };
  }

  async getForAgent(
    artifactId: string,
    ackHumanChanges = true,
  ): Promise<{
    artifact: Artifact;
    snapshotRev: number;
    unconsumedHumanChanges: HumanChangeEntry[];
  }> {
    const current = await this.require(artifactId);
    const unconsumedHumanChanges = current.pendingHumanChanges.filter(
      (c) => c.seq > current.agentAckedSeq,
    );

    const hasUnread = current.comments.some((c) => c.unreadByAgent);
    const needsAck = ackHumanChanges && (current.agentAckedSeq < current.humanEditSeq || hasUnread);

    if (!needsAck) {
      return {
        artifact: current,
        snapshotRev: current.rev,
        unconsumedHumanChanges,
      };
    }

    const updated: Artifact = {
      ...current,
      agentAckedSeq: current.humanEditSeq,
      comments: current.comments.map((c) => (c.unreadByAgent ? { ...c, unreadByAgent: false } : c)),
    };
    const saved = await this.writeAtomic(updated, current.rev);
    return {
      artifact: saved,
      snapshotRev: saved.rev,
      unconsumedHumanChanges,
    };
  }

  private assertSourceRevision(current: Artifact, snapshotRev?: number): void {
    if (snapshotRev !== current.rev) {
      throw new ConflictError(
        `Artifact "${current.id}" changed. Review revision ${current.rev} and merge it into the draft before publishing.`,
        current,
      );
    }
  }

  async patchSlides(input: {
    artifactId: string;
    ops?: SlidePatchOp[];
    xml?: string;
    pptMasterDeck?: SlidesPayload;
    replyToComments?: CommentReplyInput[];
    snapshotRev?: number;
    overwriteReason?: string;
  }): Promise<{ artifact: Artifact; warnings: DiagnosticItem[] }> {
    const current = await this.require(input.artifactId);
    if (current.payload.kind !== 'slides') {
      throw new Error(`Artifact "${input.artifactId}" is ${current.payload.kind}, not slides.`);
    }

    if (Boolean(current.payload.pptMaster) !== Boolean(input.pptMasterDeck)) {
      throw new Error('Use the publishing tool for this deck’s engine.');
    }
    if (input.xml !== undefined || input.pptMasterDeck) this.assertSourceRevision(current, input.snapshotRev);

    const unconsumed = current.pendingHumanChanges.filter((c) => c.seq > current.agentAckedSeq);
    if (unconsumed.length > 0 && !input.overwriteReason) {
      throw new UnconsumedHumanEditsError(input.artifactId, unconsumed);
    }

    let slides = [...current.payload.slides];
    let nextPayload = { ...current.payload };
    const overwriteWarnings: DiagnosticItem[] = [];

    if (input.pptMasterDeck) {
      nextPayload = input.pptMasterDeck;
      slides = nextPayload.slides;
    }
    if (input.xml !== undefined) {
      const { title: _title, ...deck } = parseDeckXml(input.xml);
      slides = deck.slides;
      nextPayload = { ...nextPayload, ...deck };
      const byId = new Map(slides.map((slide) => [slide.slideId, slide]));
      for (const slide of current.payload.slides) {
        overwriteWarnings.push(...detectSlideHumanOverwrites(current.pendingHumanChanges, slide.slideId, byId.get(slide.slideId) ?? null));
      }
    }

    for (const op of input.ops ?? []) {
      switch (op.op) {
        case 'replaceSlide': {
          const idx = slides.findIndex((s) => s.slideId === op.slide.slideId);
          if (idx === -1) throw new Error(`Slide "${op.slide.slideId}" not found.`);
          overwriteWarnings.push(
            ...detectSlideHumanOverwrites(current.pendingHumanChanges, op.slide.slideId, op.slide),
          );
          slides[idx] = op.slide;
          break;
        }
        case 'insertSlideAfter': {
          if (slides.some((s) => s.slideId === op.slide.slideId)) {
            throw new Error(`Slide "${op.slide.slideId}" already exists.`);
          }
          if (op.afterSlideId === null) {
            slides.unshift(op.slide);
          } else {
            const idx = slides.findIndex((s) => s.slideId === op.afterSlideId);
            if (idx === -1) throw new Error(`afterSlideId "${op.afterSlideId}" not found.`);
            slides.splice(idx + 1, 0, op.slide);
          }
          break;
        }
        case 'deleteSlide': {
          const idx = slides.findIndex((s) => s.slideId === op.slideId);
          if (idx === -1) throw new Error(`Slide "${op.slideId}" not found.`);
          if (slides.length <= 1) throw new Error('Cannot delete the last slide in a deck.');
          overwriteWarnings.push(
            ...detectSlideHumanOverwrites(current.pendingHumanChanges, op.slideId, null),
          );
          slides.splice(idx, 1);
          break;
        }
        case 'reorderSlides': {
          const map = new Map(slides.map((s) => [s.slideId, s]));
          const reordered = op.slideIds.map((id) => {
            const found = map.get(id);
            if (!found) throw new Error(`Unknown slideId "${id}" in reorderSlides.`);
            map.delete(id);
            return found;
          });
          slides = [...reordered, ...map.values()];
          break;
        }
        case 'patchBlock': {
          const idx = slides.findIndex((s) => s.slideId === op.slideId);
          if (idx === -1) throw new Error(`Slide "${op.slideId}" not found.`);
          const targetSlide = slides[idx];
          const bIdx = targetSlide.blocks.findIndex((b) => b.blockId === op.blockId);
          if (bIdx === -1) {
            throw new Error(`Block "${op.blockId}" not found on slide "${op.slideId}".`);
          }
          const updatedSlide = {
            ...targetSlide,
            blocks: targetSlide.blocks.map((b, i) =>
              i === bIdx
                ? {
                    ...b,
                    ...op.patch,
                    style: op.patch.style ? { ...b.style, ...op.patch.style } : b.style,
                  }
                : b,
            ),
          };
          overwriteWarnings.push(
            ...detectSlideHumanOverwrites(current.pendingHumanChanges, op.slideId, updatedSlide),
          );
          slides[idx] = updatedSlide;
          break;
        }
        case 'setTheme': {
          nextPayload = {
            ...nextPayload,
            ...(op.themePreset !== undefined ? { themePreset: op.themePreset } : {}),
            ...(op.theme !== undefined ? { theme: op.theme } : {}),
            ...(op.accentColor !== undefined ? { accentColor: op.accentColor } : {}),
            ...(op.aspectRatio !== undefined ? { aspectRatio: op.aspectRatio } : {}),
          };
          break;
        }
      }
    }

    const updatedComments = input.replyToComments
      ? applyAgentReplies(current, input.replyToComments, input.snapshotRev)
      : current.comments;

    const updatedSlidesPayload = { ...nextPayload, slides };
    const next = this.finalizeAgentArtifact({
      ...current,
      rev: current.rev + 1,
      lastEditedBy: 'agent',
      updatedAt: new Date().toISOString(),
      payload: {
        ...updatedSlidesPayload,
        xml: nextPayload.pptMaster ? undefined : input.xml ?? serializeSlidesToXml(updatedSlidesPayload, current.title),
      },
      comments: updatedComments,
    });
    if (overwriteWarnings.length > 0) {
      next.diagnostics.staticIssues.push(...overwriteWarnings);
    }

    const saved = await this.writeAtomic(next, current.rev);
    return { artifact: saved, warnings: saved.diagnostics.staticIssues };
  }

  async updateHtml(input: {
    artifactId: string;
    variantId?: string;
    html: string;
    sharedTokensCss?: string;
    replyToComments?: CommentReplyInput[];
    snapshotRev?: number;
  }): Promise<{ artifact: Artifact; warnings: DiagnosticItem[] }> {
    const current = await this.require(input.artifactId);
    if (input.snapshotRev !== undefined) this.assertSourceRevision(current, input.snapshotRev);
    let nextPayload: ArtifactPayload;

    if (current.payload.kind === 'html') {
      nextPayload = {
        ...current.payload,
        html: input.html,
      };
    } else if (current.payload.kind === 'artboard') {
      const targetId = input.variantId ?? current.payload.variants[0]?.id;
      const idx = current.payload.variants.findIndex((v) => v.id === targetId);
      if (idx === -1) {
        throw new Error(`Artboard variant "${targetId}" not found.`);
      }
      const variants = current.payload.variants.map((v, i) =>
        i === idx ? { ...v, html: input.html } : v,
      );
      nextPayload = {
        ...current.payload,
        variants,
        ...(input.sharedTokensCss !== undefined
          ? { sharedTokensCss: input.sharedTokensCss }
          : {}),
      };
    } else {
      throw new Error(`Artifact "${input.artifactId}" (${current.payload.kind}) does not support HTML updates.`);
    }

    const updatedComments = input.replyToComments
      ? applyAgentReplies(current, input.replyToComments, input.snapshotRev)
      : current.comments;

    const next = this.finalizeAgentArtifact({
      ...current,
      rev: current.rev + 1,
      lastEditedBy: 'agent',
      updatedAt: new Date().toISOString(),
      payload: nextPayload,
      comments: updatedComments,
    });
    const saved = await this.writeAtomic(next, current.rev);
    return { artifact: saved, warnings: saved.diagnostics.staticIssues };
  }

  async patchDoc(input: {
    artifactId: string;
    ops?: DocPatchOp[];
    xml?: string;
    noteAsks?: Array<{ blockId: string; askId: string }>;
    replyToComments?: CommentReplyInput[];
    snapshotRev?: number;
    overwriteReason?: string;
  }): Promise<{ artifact: Artifact; warnings: DiagnosticItem[] }> {
    const current = await this.require(input.artifactId);
    if (current.payload.kind !== 'document') {
      throw new Error(`Artifact "${input.artifactId}" is ${current.payload.kind}, not document.`);
    }
    if (input.xml !== undefined && input.snapshotRev !== current.rev) {
      throw new ConflictError(
        `Document "${input.artifactId}" changed. Review revision ${current.rev} and merge it into the draft before publishing.`,
        current,
      );
    }

    const unconsumed = current.pendingHumanChanges.filter((c) => c.seq > current.agentAckedSeq);
    if (unconsumed.length > 0 && !input.overwriteReason) {
      throw new UnconsumedHumanEditsError(input.artifactId, unconsumed);
    }

    const blocks = input.xml === undefined ? [...current.payload.blocks] : parseDocXml(input.xml).blocks;
    if (input.xml !== undefined && new Set(blocks.map((block) => block.blockId)).size !== blocks.length) {
      throw new Error('Document XML contains duplicate block IDs.');
    }
    const overwriteWarnings: DiagnosticItem[] = [];

    for (const op of input.ops ?? []) {
      if (op.op === 'replace') {
        const idx = blocks.findIndex((b) => b.blockId === op.block.blockId);
        if (idx === -1) throw new Error(`Document block "${op.block.blockId}" not found.`);
        const humanChange = current.pendingHumanChanges.find(
          (c) => c.targetType === 'doc_block' && c.targetId === op.block.blockId,
        );
        if (humanChange && humanChange.currentValue !== op.block.markdown) {
          overwriteWarnings.push({
            code: 'W_HUMAN_EDIT_OVERWRITTEN',
            severity: 'warning',
            source: 'static',
            location: op.block.blockId,
            message: `Document block "${op.block.blockId}" had user edit "${String(humanChange.currentValue).slice(0, 80)}" modified by agent patch.`,
          });
        }
        blocks[idx] = op.block;
      } else if (op.op === 'insertAfter') {
        if (blocks.some((b) => b.blockId === op.block.blockId)) {
          throw new Error(`Document block "${op.block.blockId}" already exists.`);
        }
        if (op.afterBlockId === null) {
          blocks.unshift(op.block);
        } else {
          const idx = blocks.findIndex((b) => b.blockId === op.afterBlockId);
          if (idx === -1) throw new Error(`afterBlockId "${op.afterBlockId}" not found.`);
          blocks.splice(idx + 1, 0, op.block);
        }
      } else if (op.op === 'delete') {
        const idx = blocks.findIndex((b) => b.blockId === op.blockId);
        if (idx === -1) throw new Error(`Document block "${op.blockId}" not found.`);
        const humanChange = current.pendingHumanChanges.find(
          (c) => c.targetType === 'doc_block' && c.targetId === op.blockId,
        );
        if (humanChange) {
          overwriteWarnings.push({
            code: 'W_HUMAN_EDIT_OVERWRITTEN',
            severity: 'warning',
            source: 'static',
            location: op.blockId,
            message: `Document block "${op.blockId}" was edited by the user and deleted by agent patch.`,
          });
        }
        blocks.splice(idx, 1);
      }
    }

    let xml = input.xml ?? serializeDocToXml(blocks);
    if (input.noteAsks?.length) {
      const notedBlocks = input.xml === undefined ? parseDocXml(xml).blocks : blocks;
      for (const block of notedBlocks) {
        const source = block.rawOuterXml;
        if (!source) continue;
        const notes = input.noteAsks.filter((note) => note.blockId === block.blockId);
        const updated = notes.reduce((partial, { askId }) => updateAskInXml(partial, askId, { submitted: true }), source);
        if (updated !== source) xml = xml.replace(source, () => updated);
      }
    }

    const updatedComments = input.replyToComments
      ? applyAgentReplies(current, input.replyToComments, input.snapshotRev)
      : current.comments;

    const next = this.finalizeAgentArtifact({
      ...current,
      rev: current.rev + 1,
      lastEditedBy: 'agent',
      updatedAt: new Date().toISOString(),
      payload: {
        ...current.payload,
        kind: 'document',
        blocks,
        xml,
      },
      comments: updatedComments,
    });
    if (overwriteWarnings.length > 0) {
      next.diagnostics.staticIssues.push(...overwriteWarnings);
    }

    const saved = await this.writeAtomic(next, current.rev);
    return { artifact: saved, warnings: saved.diagnostics.staticIssues };
  }

  async patchWhiteboard(input: {
    artifactId: string;
    sceneFromFile?: { id: string; scene: Record<string, unknown> };
    upsertPages?: Array<{ id: string; name: string; scene: Record<string, unknown> }>;
    deletePageIds?: string[];
    activePageId?: string;
    replyToComments?: CommentReplyInput[];
    snapshotRev?: number;
    overwriteReason?: string;
  }): Promise<{ artifact: Artifact; warnings: DiagnosticItem[] }> {
    const current = await this.require(input.artifactId);
    if (current.payload.kind !== 'whiteboard') {
      throw new Error(`Artifact "${input.artifactId}" is ${current.payload.kind}, not whiteboard.`);
    }

    if (input.sceneFromFile) this.assertSourceRevision(current, input.snapshotRev);

    const unconsumed = current.pendingHumanChanges.filter((c) => c.seq > current.agentAckedSeq);
    if (unconsumed.length > 0 && !input.overwriteReason) {
      throw new UnconsumedHumanEditsError(input.artifactId, unconsumed);
    }

    const pagesMap = new Map(current.payload.pages.map((p) => [p.id, p]));
    const overwriteWarnings: DiagnosticItem[] = [];

    for (const delId of input.deletePageIds ?? []) {
      pagesMap.delete(delId);
    }
    const upserts = [...(input.upsertPages ?? [])];
    if (input.sceneFromFile) {
      const { id, scene } = input.sceneFromFile;
      const name = pagesMap.get(id)?.name ?? id;
      upserts.push({ id, scene, name });
    }
    for (const pg of upserts) {
      const humanEdited = current.pendingHumanChanges.find(
        (c) => c.targetType === 'whiteboard_scene' && c.targetId === pg.id,
      );
      if (humanEdited) {
        overwriteWarnings.push({
          code: 'W_HUMAN_EDIT_OVERWRITTEN',
          severity: 'warning',
          source: 'static',
          location: pg.id,
          message: `Whiteboard page "${pg.id}" had human canvas edits updated by agent patch.`,
        });
      }
      pagesMap.set(pg.id, pg);
    }

    const pages = [...pagesMap.values()];
    const activePageId = input.activePageId ?? current.payload.activePageId ?? pages[0]?.id;
    const updatedComments = input.replyToComments
      ? applyAgentReplies(current, input.replyToComments, input.snapshotRev)
      : current.comments;

    const next = this.finalizeAgentArtifact({
      ...current,
      rev: current.rev + 1,
      lastEditedBy: 'agent',
      updatedAt: new Date().toISOString(),
      payload: {
        ...current.payload,
        kind: 'whiteboard',
        pages,
        activePageId,
      },
      comments: updatedComments,
    });
    if (overwriteWarnings.length > 0) {
      next.diagnostics.staticIssues.push(...overwriteWarnings);
    }

    const saved = await this.writeAtomic(next, current.rev);
    return { artifact: saved, warnings: saved.diagnostics.staticIssues };
  }

  async patchVerify(input: {
    artifactId: string;
    upsertClaims?: VerifyClaim[];
    upsertGaps?: VerifyGap[];
    builtUrlOrHtml?: string;
    replyToComments?: CommentReplyInput[];
    snapshotRev?: number;
  }): Promise<{ artifact: Artifact; warnings: DiagnosticItem[] }> {
    const current = await this.require(input.artifactId);
    if (current.payload.kind !== 'verify') {
      throw new Error(`Artifact "${input.artifactId}" is ${current.payload.kind}, not verify.`);
    }

    const existingClaims = new Map(current.payload.claims.map((c) => [c.id, c]));
    for (const incoming of input.upsertClaims ?? []) {
      const prev = existingClaims.get(incoming.id);
      if (prev && prev.humanLockedRejected) {
        // Human Reject Lock: agent cannot clear human rejection or flip verdict back to pass
        existingClaims.set(incoming.id, {
          ...incoming,
          userVerdict: 'reject',
          humanLockedRejected: true,
        });
      } else {
        existingClaims.set(incoming.id, {
          ...incoming,
          userVerdict: prev?.userVerdict ?? incoming.userVerdict,
          humanLockedRejected: prev?.humanLockedRejected ?? false,
        });
      }
    }

    const existingGaps = new Map(current.payload.gaps.map((g) => [g.id, g]));
    for (const gap of input.upsertGaps ?? []) {
      const prev = existingGaps.get(gap.id);
      existingGaps.set(gap.id, { ...gap, waived: prev?.waived ?? gap.waived });
    }

    const updatedComments = input.replyToComments
      ? applyAgentReplies(current, input.replyToComments, input.snapshotRev)
      : current.comments;

    const mergedVerify = {
      ...current.payload,
      ...(input.builtUrlOrHtml !== undefined ? { builtUrlOrHtml: input.builtUrlOrHtml } : {}),
      claims: [...existingClaims.values()],
      gaps: [...existingGaps.values()],
    };
    const next = this.finalizeAgentArtifact({
      ...current,
      rev: current.rev + 1,
      lastEditedBy: 'agent',
      updatedAt: new Date().toISOString(),
      payload: {
        ...mergedVerify,
        xml: serializeVerifyToXml(mergedVerify, current.title),
      },
      comments: updatedComments,
    });
    const saved = await this.writeAtomic(next);
    return { artifact: saved, warnings: saved.diagnostics.staticIssues };
  }

  async resolveComments(input: {
    artifactId: string;
    snapshotRev?: number;
    resolutions: Array<{ commentId: string; reply: string }>;
  }): Promise<Artifact> {
    const current = await this.require(input.artifactId);
    const updatedComments = applyAgentReplies(
      current,
      input.resolutions.map((r) => ({ ...r, resolve: true })),
      input.snapshotRev,
    );
    const next: Artifact = {
      ...current,
      rev: current.rev + 1,
      lastEditedBy: 'agent',
      updatedAt: new Date().toISOString(),
      comments: updatedComments,
    };
    return this.writeAtomic(next, current.rev);
  }

  async applyUserEdit(req: UserEditOperation): Promise<Artifact> {
    const current = await this.require(req.artifactId);
    if (current.rev !== req.expectedRev) {
      throw new ConflictError(
        `Revision conflict on "${req.artifactId}": expected ${req.expectedRev}, disk has ${current.rev}.`,
        current,
      );
    }

    const now = new Date().toISOString();
    let seq = current.humanEditSeq;
    const pending = [...current.pendingHumanChanges];
    const recordChange = (
      targetType: HumanChangeEntry['targetType'],
      targetId: string,
      field: string,
      previousValue: unknown,
      currentValue: unknown,
    ) => {
      seq += 1;
      const existingIdx = pending.findIndex(
        (c) => c.targetType === targetType && c.targetId === targetId && c.field === field,
      );
      if (existingIdx !== -1 && pending[existingIdx].seq > current.agentAckedSeq) {
        pending[existingIdx] = {
          ...pending[existingIdx],
          seq,
          currentValue,
          editedAt: now,
        };
      } else {
        pending.push({
          seq,
          targetType,
          targetId,
          field,
          previousValue,
          currentValue,
          editedAt: now,
        });
      }
    };

    let nextPayload: ArtifactPayload = current.payload;
    const m = req.mutation;

    if (current.payload.kind === 'slides' && current.payload.pptMaster && m.kind.startsWith('slides_')) {
      throw new Error('Edit the ppt-master source project and publish it again.');
    }
    if (m.kind === 'slides_edit' && current.payload.kind === 'slides') {
      nextPayload = {
        ...current.payload,
        slides: current.payload.slides.map((s) => {
          if (s.slideId !== m.slideId) return s;
          for (const [k, v] of Object.entries(m.patch)) {
            recordChange('slide', s.slideId, k, (s as Record<string, unknown>)[k], v);
          }
          return { ...s, ...m.patch };
        }),
      };
    } else if (m.kind === 'slides_block_add' && current.payload.kind === 'slides') {
      const block = SlideBlockSchema.parse(m.block);
      const slide = current.payload.slides.find((item) => item.slideId === m.slideId);
      if (!slide || slide.blocks.some((item) => item.blockId === block.blockId)) {
        throw new Error('Slide is missing or block ID is already used.');
      }
      if (!slide.free) recordChange('slide', slide.slideId, 'free', slide.free, true);
      recordChange('slide_block', `${slide.slideId}:${block.blockId}`, 'add', undefined, block);
      nextPayload = {
        ...current.payload,
        slides: current.payload.slides.map((item) =>
          item === slide ? { ...item, free: true, blocks: [...item.blocks, block] } : item),
      };
    } else if (m.kind === 'slides_block_edit' && current.payload.kind === 'slides') {
      nextPayload = {
        ...current.payload,
        slides: current.payload.slides.map((s) => {
          if (s.slideId !== m.slideId) return s;
          if (m.free && !s.free) recordChange('slide', s.slideId, 'free', s.free, true);
          return {
            ...s,
            ...(m.free ? { free: true } : {}),
            blocks: s.blocks.map((b) => {
              if (b.blockId !== m.blockId) return b;
              for (const [k, v] of Object.entries(m.patch)) {
                if (k === 'style' && v && typeof v === 'object') {
                  for (const [sk, sv] of Object.entries(v as Record<string, unknown>)) {
                    recordChange(
                      'slide_block',
                      `${s.slideId}:${b.blockId}`,
                      `style.${sk}`,
                      (b.style as Record<string, unknown> | undefined)?.[sk],
                      sv,
                    );
                  }
                } else {
                  recordChange(
                    'slide_block',
                    `${s.slideId}:${b.blockId}`,
                    k,
                    (b as Record<string, unknown>)[k],
                    v,
                  );
                }
              }
              return {
                ...b,
                ...m.patch,
                style:
                  m.patch.style && typeof m.patch.style === 'object'
                    ? { ...b.style, ...(m.patch.style as Record<string, unknown>) }
                    : b.style,
              };
            }),
          };
        }),
      };
    } else if (m.kind === 'slides_reorder' && current.payload.kind === 'slides') {
      const map = new Map(current.payload.slides.map((s) => [s.slideId, s]));
      const prevOrder = current.payload.slides.map((s) => s.slideId);
      const reordered = m.slideIds.map((id) => map.get(id)).filter((s): s is NonNullable<typeof s> => Boolean(s));
      for (const s of map.values()) {
        if (!m.slideIds.includes(s.slideId)) reordered.push(s);
      }
      recordChange('slide_order', current.id, 'order', prevOrder, reordered.map((s) => s.slideId));
      const reorderedPayload = { ...current.payload, slides: reordered };
      nextPayload = { ...reorderedPayload, xml: serializeSlidesToXml(reorderedPayload, current.title) };
    } else if (m.kind === 'slides_xml_replace' && current.payload.kind === 'slides') {
      const parsed = parseDeckXml(m.xml);
      if (parsed.slides.length === 0) {
        throw new Error('deck.xml must contain at least one <slide>.');
      }
      recordChange('slide', current.id, 'xml', current.payload.slides.length, parsed.slides.length);
      nextPayload = {
        ...current.payload,
        xml: m.xml,
        themePreset: parsed.themePreset,
        theme: parsed.theme,
        accentColor: parsed.accentColor,
        defaultTransition: parsed.defaultTransition,
        aspectRatio: parsed.aspectRatio,
        groups: parsed.groups,
        slides: parsed.slides,
      };
    } else if (m.kind === 'doc_block_edit' && current.payload.kind === 'document') {
      const nextBlocks = current.payload.blocks.map((b) => {
        if (b.blockId !== m.blockId) return b;
        recordChange('doc_block', b.blockId, 'markdown', b.markdown, m.markdown);
        return { ...b, markdown: m.markdown, rawXml: undefined, rawOuterXml: undefined };
      });
      nextPayload = {
        ...current.payload,
        blocks: nextBlocks,
        xml: serializeDocToXml(nextBlocks),
      };
    } else if (m.kind === 'doc_ask_select' && current.payload.kind === 'document') {
      const choice = { chosenValue: m.chosenValue, submitted: false };
      const nextBlocks = current.payload.blocks.map((b) =>
        b.blockId === m.blockId && b.asks
          ? {
              ...b,
              ...(b.rawXml ? { rawXml: updateAskInXml(b.rawXml, m.askId, choice) } : {}),
              ...(b.rawOuterXml
                ? { rawOuterXml: updateAskInXml(b.rawOuterXml, m.askId, choice) }
                : {}),
              asks: b.asks.map((a) =>
                a.askId === m.askId ? { ...a, ...choice } : a,
              ),
            }
          : b,
      );
      nextPayload = {
        ...current.payload,
        blocks: nextBlocks,
        xml: updateAskInXml(current.payload.xml, m.askId, choice),
      };
    } else if (m.kind === 'doc_xml_replace' && current.payload.kind === 'document') {
      const { blocks: parsedBlocks } = parseDocXml(m.xml);
      const prevMap = new Map(current.payload.blocks.map((b) => [b.blockId, b.rawOuterXml ?? b.markdown]));
      const nextMap = new Map(parsedBlocks.map((b) => [b.blockId, b.rawOuterXml ?? b.markdown]));
      const changedIds: string[] = [];
      for (const [id, content] of nextMap) {
        if (prevMap.get(id) !== content) changedIds.push(id);
      }
      for (const id of prevMap.keys()) {
        if (!nextMap.has(id)) changedIds.push(`-${id}`);
      }
      const previousOrder = [...prevMap.keys()];
      const nextOrder = [...nextMap.keys()];
      if (previousOrder.length === nextOrder.length && previousOrder.every((id) => nextMap.has(id)) &&
        previousOrder.some((id, index) => id !== nextOrder[index])) {
        recordChange('doc_block', current.id, 'order', previousOrder, nextOrder);
      }
      recordChange(
        'doc_block',
        current.id,
        'xml_summary',
        { blocks: current.payload.blocks.length },
        { blocks: parsedBlocks.length, changedIds: changedIds.slice(0, 20) },
      );
      nextPayload = {
        ...current.payload,
        xml: m.xml,
        blocks: parsedBlocks,
      };
    } else if (m.kind === 'doc_attach_whiteboard' && current.payload.kind === 'document') {
      nextPayload = {
        ...current.payload,
        embeddedWhiteboards: {
          ...(current.payload.embeddedWhiteboards ?? {}),
          [m.whiteboardId]: m.scene,
        },
      };
    } else if (m.kind === 'whiteboard_select_page' && current.payload.kind === 'whiteboard') {
      nextPayload = {
        ...current.payload,
        activePageId: m.pageId,
      };
    } else if (m.kind === 'whiteboard_add_page' && current.payload.kind === 'whiteboard') {
      if (current.payload.pages.some((p) => p.id === m.pageId)) {
        throw new Error(`Whiteboard page "${m.pageId}" already exists.`);
      }
      nextPayload = {
        ...current.payload,
        activePageId: m.pageId,
        pages: [
          ...current.payload.pages,
          { id: m.pageId, name: m.name, scene: { type: 'excalidraw', version: 2, elements: [] } },
        ],
      };
    } else if (m.kind === 'whiteboard_scene_update' && current.payload.kind === 'whiteboard') {
      recordChange('whiteboard_scene', m.pageId, 'scene', undefined, true);
      nextPayload = {
        ...current.payload,
        pages: current.payload.pages.map((p) =>
          p.id === m.pageId ? { ...p, scene: m.scene } : p,
        ),
      };
    } else if (m.kind === 'html_control_state' && current.payload.kind === 'html') {
      nextPayload = {
        ...current.payload,
        controlState: { ...current.payload.controlState, ...m.controlState },
      };
    } else if (m.kind === 'html_tweak_values' && current.payload.kind === 'html') {
      const nextTweaks = resolveTweakValues(current.payload.tweakSchema, {
        ...current.payload.tweakValues,
        ...m.tweakValues,
      });
      recordChange('html_tweak', current.id, 'tweakValues', current.payload.tweakValues, nextTweaks);
      nextPayload = { ...current.payload, tweakValues: nextTweaks };
    } else if (m.kind === 'artboard_select' && current.payload.kind === 'artboard') {
      nextPayload = {
        ...current.payload,
        selectedVariantId: m.groupId ? current.payload.selectedVariantId : m.variantId,
        groups: current.payload.groups.map((g) =>
          g.id === m.groupId ? { ...g, selectedVariantId: m.variantId } : g,
        ),
      };
    } else if (m.kind === 'artboard_select_page' && current.payload.kind === 'artboard') {
      nextPayload = { ...current.payload, activePage: m.pageId };
    } else if (m.kind === 'artboard_withdraw' && current.payload.kind === 'artboard') {
      nextPayload = { ...current.payload, roundStatus: 'draft' };
    } else if (m.kind === 'artboard_inspector_tweak' && current.payload.kind === 'artboard') {
      const filtered = current.payload.inspectorTweaks.filter(
        (t) => !(t.variantId === m.tweak.variantId && t.selector === m.tweak.selector && t.property === m.tweak.property),
      );
      recordChange('artboard_tweak', m.tweak.variantId, `${m.tweak.selector}:${m.tweak.property}`, m.tweak.fromValue, m.tweak.toValue);
      nextPayload = { ...current.payload, inspectorTweaks: [...filtered, m.tweak] };
    } else if (m.kind === 'artboard_remove_element' && current.payload.kind === 'artboard') {
      nextPayload = {
        ...current.payload,
        removedElements: [
          ...current.payload.removedElements,
          { variantId: m.variantId, selector: m.selector, text: m.text },
        ],
      };
    } else if (m.kind === 'verify_claim_verdict' && current.payload.kind === 'verify') {
      const nextClaims = current.payload.claims.map((c) => {
        if (c.id !== m.claimId) return c;
        const locked = m.verdict === 'reject' ? true : m.verdict === 'pass' || m.verdict === 'waive' ? false : c.humanLockedRejected;
        return { ...c, userVerdict: m.verdict, humanLockedRejected: locked };
      });
      nextPayload = { ...current.payload, claims: nextClaims };
    } else if (m.kind === 'verify_gap_waive' && current.payload.kind === 'verify') {
      nextPayload = {
        ...current.payload,
        gaps: current.payload.gaps.map((g) => (g.id === m.gapId ? { ...g, waived: m.waived } : g)),
      };
    } else if (m.kind === 'verify_overall_verdict' && current.payload.kind === 'verify') {
      nextPayload = { ...current.payload, overallVerdict: m.verdict };
    } else if (m.kind === 'verify_xml_replace' && current.payload.kind === 'verify') {
      const parsed = parseVerifyXml(m.xml);
      nextPayload = {
        ...current.payload,
        xml: m.xml,
        summaryXml: parsed.summaryXml,
        refs: parsed.refs,
        linkedArtifactIds: parsed.linkedArtifactIds,
        claims: parsed.claims,
        gaps: parsed.gaps,
      };
    } else {
      throw new Error(`Unsupported mutation "${m.kind}" for payload "${current.payload.kind}".`);
    }

    const staticIssues = runStaticDiagnostics(
      { ...current, payload: nextPayload },
      this.lookupSync,
    );

    if (current.payload.kind === 'slides' && nextPayload.kind === 'slides' && current.payload.xml &&
      (m.kind === 'slides_edit' || m.kind === 'slides_block_add' || m.kind === 'slides_block_edit')) {
      const before = current.payload.slides.find((slide) => slide.slideId === m.slideId);
      const after = nextPayload.slides.find((slide) => slide.slideId === m.slideId);
      if (before && after) nextPayload = { ...nextPayload, xml: patchDeckSlideXml(current.payload.xml, before, after) };
    }

    const next: Artifact = {
      ...current,
      rev: current.rev + 1,
      lastEditedBy: 'user',
      updatedAt: now,
      humanEditSeq: seq,
      pendingHumanChanges: pending,
      payload: nextPayload,
      diagnostics: {
        ...current.diagnostics,
        staticIssues,
      },
    };
    return this.writeAtomic(next, current.rev);
  }

  async addComment(input: {
    artifactId: string;
    expectedRev: number;
    anchor: CommentAnchor;
    body: string;
  }): Promise<Artifact> {
    const current = await this.require(input.artifactId);
    if (current.rev !== input.expectedRev) {
      throw new ConflictError(
        `Revision conflict on "${input.artifactId}": expected ${input.expectedRev}, disk has ${current.rev}.`,
        current,
      );
    }
    const now = new Date().toISOString();
    const pin: CommentPin = {
      id: `c_${randomUUID().replace(/-/g, '').slice(0, 8)}`,
      author: 'user',
      anchor: input.anchor,
      body: input.body,
      status: 'open',
      waitingOn: 'agent',
      unreadByAgent: true,
      orphan: false,
      createdAt: now,
      updatedAt: now,
      replies: [],
    };
    return this.writeAtomic({
      ...current,
      rev: current.rev + 1,
      lastEditedBy: 'user',
      updatedAt: now,
      comments: [...current.comments, pin],
    }, current.rev);
  }

  async replyCommentAsUser(input: {
    artifactId: string;
    expectedRev: number;
    commentId: string;
    body: string;
  }): Promise<Artifact> {
    const current = await this.require(input.artifactId);
    if (current.rev !== input.expectedRev) {
      throw new ConflictError(
        `Revision conflict on "${input.artifactId}": expected ${input.expectedRev}, disk has ${current.rev}.`,
        current,
      );
    }
    const now = new Date().toISOString();
    const comments = current.comments.map((c) => {
      if (c.id !== input.commentId) return c;
      return {
        ...c,
        status: 'open' as const,
        waitingOn: 'agent' as const,
        unreadByAgent: true,
        updatedAt: now,
        replies: [
          ...c.replies,
          { id: `r_${randomUUID().slice(0, 8)}`, author: 'user' as const, body: input.body, createdAt: now },
        ],
      };
    });
    return this.writeAtomic({
      ...current,
      rev: current.rev + 1,
      lastEditedBy: 'user',
      updatedAt: now,
      comments,
    }, current.rev);
  }

  async deleteComment(input: { artifactId: string; expectedRev: number; commentId: string }): Promise<Artifact> {
    const current = await this.require(input.artifactId);
    const comments = current.comments.filter((comment) => comment.id !== input.commentId);
    if (comments.length === current.comments.length) return current;
    if (current.rev !== input.expectedRev) {
      throw new ConflictError(
        `Revision conflict on "${input.artifactId}": expected ${input.expectedRev}, disk has ${current.rev}.`,
        current,
      );
    }
    return this.writeAtomic({
      ...current,
      comments,
      rev: current.rev + 1,
      lastEditedBy: 'user',
      updatedAt: new Date().toISOString(),
    }, current.rev, input.commentId);
  }

  async applyFeedbackSubmission(req: SubmitFeedbackRequest): Promise<Artifact> {
    let working = await this.require(req.artifactId);
    if (working.rev !== req.expectedRev) {
      throw new ConflictError(
        `Revision conflict on "${req.artifactId}": expected ${req.expectedRev}, disk has ${working.rev}.`,
        working,
      );
    }

    const now = new Date().toISOString();
    let payload = working.payload;

    if (payload.kind === 'artboard') {
      payload = {
        ...payload,
        roundStatus: req.action === 'withdraw' ? 'draft' : 'submitted',
        ...(req.selectedVariantId !== undefined ? { selectedVariantId: req.selectedVariantId } : {}),
      };
    } else if (payload.kind === 'verify' && req.overallVerdict !== undefined) {
      payload = {
        ...payload,
        overallVerdict: req.overallVerdict,
      };
    }

    let comments = [...working.comments];
    for (const c of req.newComments ?? []) {
      comments.push({
        id: `c_${randomUUID().replace(/-/g, '').slice(0, 8)}`,
        author: 'user',
        anchor: c.anchor,
        body: c.body,
        status: 'open',
        waitingOn: 'agent',
        unreadByAgent: true,
        orphan: false,
        createdAt: now,
        updatedAt: now,
        replies: [],
      });
    }

    if (req.replyToComment) {
      comments = comments.map((c) =>
        c.id === req.replyToComment!.commentId
          ? {
              ...c,
              status: 'open',
              waitingOn: 'agent',
              unreadByAgent: true,
              updatedAt: now,
              replies: [
                ...c.replies,
                {
                  id: `r_${randomUUID().slice(0, 8)}`,
                  author: 'user',
                  body: req.replyToComment!.body,
                  createdAt: now,
                },
              ],
            }
          : c,
      );
    }

    working = {
      ...working,
      rev: working.rev + 1,
      lastEditedBy: 'user',
      updatedAt: now,
      payload,
      comments,
    };
    return this.writeAtomic(working, req.expectedRev);
  }

  async reportRuntimeDiagnostics(req: ReportRuntimeDiagnosticsRequest): Promise<Artifact> {
    const current = await this.require(req.artifactId);
    if (req.rev < current.rev) {
      // Stale browser measurement from an older rev: ignore silently.
      return current;
    }
    const next: Artifact = {
      ...current,
      diagnostics: {
        ...current.diagnostics,
        runtimeIssues: req.issues.map((i) => ({ ...i, source: 'browser' as const })),
        browserCheckedRev: req.rev,
      },
    };
    return this.writeAtomic(next, current.rev);
  }
}

function applyAgentReplies(
  artifact: Artifact,
  replies: CommentReplyInput[],
  snapshotRev?: number,
): CommentPin[] {
  if (snapshotRev !== undefined && snapshotRev < artifact.rev) {
    const hasUnreadAfterSnapshot = artifact.comments.some((c) => c.unreadByAgent);
    if (hasUnreadAfterSnapshot) {
      throw new UnreadCommentError(
        'New human comment/reply arrived after your last artifact_get snapshot. Call artifact_get first.',
      );
    }
  }

  const replyMap = new Map(replies.map((r) => [r.commentId, r]));
  const now = new Date().toISOString();

  return artifact.comments.map((pin) => {
    const req = replyMap.get(pin.id);
    if (!req) return pin;

    if (req.resolve && pin.unreadByAgent) {
      throw new UnreadCommentError(
        `Cannot resolve comment "${pin.id}" while it holds an unread human message. Call artifact_get first.`,
      );
    }

    if (req.resolve && pin.anchor.kind === 'verify_item' && artifact.payload.kind === 'verify') {
      const itemId = pin.anchor.itemId;
      const claim = artifact.payload.claims.find((c) => c.id === itemId);
      if (claim && (claim.humanLockedRejected || claim.userVerdict === 'reject')) {
        throw new UnreadCommentError(
          `Cannot resolve comment "${pin.id}" on rejected verify item "${claim.id}". Wait for the human to pass or waive it.`,
        );
      }
    }

    const willResolve = Boolean(req.resolve);
    return {
      ...pin,
      status: willResolve ? ('resolved' as const) : ('open' as const),
      waitingOn: 'human' as const,
      unreadByAgent: false,
      updatedAt: now,
      replies: [
        ...pin.replies,
        {
          id: `r_${randomUUID().slice(0, 8)}`,
          author: 'agent' as const,
          body: req.reply,
          createdAt: now,
        },
      ],
    };
  });
}

function markOrphanedComments(artifact: Artifact): CommentPin[] {
  return artifact.comments.map((pin) => {
    const a = pin.anchor;
    let alive = true;
    if (a.kind === 'slide_block' && artifact.payload.kind === 'slides') {
      const slide = artifact.payload.slides.find((s) => s.slideId === a.slideId);
      if (!slide) {
        alive = false;
      } else if (a.blockIds.length > 0) {
        alive = a.blockIds.some((id) => slide.blocks.some((b) => b.blockId === id));
      }
    } else if (a.kind === 'block' && artifact.payload.kind === 'document') {
      alive = artifact.payload.blocks.some((b) => b.blockId === a.blockId);
    } else if (a.kind === 'element' && artifact.payload.kind === 'artboard') {
      alive = artifact.payload.variants.some((v) => v.id === a.variantId);
    } else if (a.kind === 'whiteboard_node' && artifact.payload.kind === 'whiteboard') {
      const pg = artifact.payload.pages.find((p) => p.id === a.pageId);
      if (!pg) {
        alive = false;
      } else if (a.elementId) {
        const els = Array.isArray((pg.scene as { elements?: unknown[] }).elements)
          ? (pg.scene as { elements: Array<{ id?: string; isDeleted?: boolean }> }).elements
          : [];
        alive = els.some((e) => e.id === a.elementId && !e.isDeleted);
      }
    } else if (a.kind === 'verify_item' && artifact.payload.kind === 'verify') {
      alive =
        artifact.payload.claims.some((c) => c.id === a.itemId) ||
        artifact.payload.gaps.some((g) => g.id === a.itemId);
    }
    return alive ? pin : { ...pin, orphan: true };
  });
}
