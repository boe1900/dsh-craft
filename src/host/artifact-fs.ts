import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { parseDeckXml, serializeSlidesToXml } from '../shared/deck-xml.js';
import { parseDocXml } from '../shared/doc-xml.js';
import {
  ArtifactSchema,
  type Artifact,
  type ArtifactPayload,
  type CommentPin,
  type VerifyClaim,
} from '../shared/schema.js';
import { parseVerifyXml, serializeVerifyToXml } from '../shared/verify-xml.js';

export type ArtifactKind = ArtifactPayload['kind'];

export const ARTIFACT_KINDS: readonly ArtifactKind[] = [
  'document',
  'whiteboard',
  'html',
  'slides',
  'artboard',
  'verify',
] as const;

interface StoredArtifactMeta {
  version: 1;
  id: string;
  sessionId: string;
  kind: ArtifactKind;
  title: string;
  rev: number;
  updatedAt: string;
  lastEditedBy: 'agent' | 'user';
  humanEditSeq: number;
  agentAckedSeq: number;
  pendingHumanChanges: Artifact['pendingHumanChanges'];
  diagnostics: Artifact['diagnostics'];
  payloadMeta?: Record<string, unknown>;
}

interface StoredCommentsFile {
  version?: number;
  threads?: CommentPin[];
}

export function assertSafeSegment(id: string, label = 'id'): string {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(id)) {
    throw new Error(`Invalid ${label} "${id}"`);
  }
  return id;
}

export function artifactDirPath(rootDir: string, kind: ArtifactKind, artifactId: string): string {
  assertSafeSegment(artifactId, 'artifactId');
  return path.join(rootDir, kind, artifactId);
}

async function writeFileAtomic(targetPath: string, content: string): Promise<void> {
  await fsp.mkdir(path.dirname(targetPath), { recursive: true });
  const tmp = `${targetPath}.tmp.${process.pid}.${randomUUID().slice(0, 8)}`;
  await fsp.writeFile(tmp, content, 'utf8');
  await fsp.rename(tmp, targetPath);
}

async function pruneStaleFiles(dir: string, keepNames: Set<string>, ext: string): Promise<void> {
  let entries: fs.Dirent[];
  try {
    entries = await fsp.readdir(dir, { withFileTypes: true });
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') return;
    throw err;
  }
  for (const entry of entries) {
    if (entry.isFile() && entry.name.endsWith(ext) && !keepNames.has(entry.name)) {
      await fsp.rm(path.join(dir, entry.name), { force: true });
    }
  }
}

function parseCommentsRaw(raw: string | undefined): CommentPin[] {
  if (!raw) return [];
  const parsed = JSON.parse(raw) as StoredCommentsFile | CommentPin[];
  if (Array.isArray(parsed)) return parsed;
  if (parsed && Array.isArray(parsed.threads)) return parsed.threads;
  return [];
}

function assembleArtifact(
  meta: StoredArtifactMeta,
  comments: CommentPin[],
  payload: ArtifactPayload,
): Artifact {
  return ArtifactSchema.parse({
    id: meta.id,
    sessionId: meta.sessionId,
    title: meta.title,
    rev: meta.rev,
    updatedAt: meta.updatedAt,
    lastEditedBy: meta.lastEditedBy,
    humanEditSeq: meta.humanEditSeq,
    agentAckedSeq: meta.agentAckedSeq,
    pendingHumanChanges: meta.pendingHumanChanges,
    diagnostics: meta.diagnostics,
    comments,
    payload,
  });
}

function resolveRelativeUnder(baseDir: string, rel: string): string | undefined {
  const normalized = path.normalize(rel).replace(/^[/\\]+/, '');
  const resolved = path.resolve(baseDir, normalized);
  if (!resolved.startsWith(path.resolve(baseDir) + path.sep)) return undefined;
  return resolved;
}

function readPayloadFromFiles(
  dir: string,
  meta: StoredArtifactMeta,
  readText: (filePath: string) => string | undefined,
): ArtifactPayload {
  const pm = meta.payloadMeta ?? {};
  const requireText = (filePath: string): string => {
    const val = readText(filePath);
    if (val === undefined) throw new Error(`Missing artifact file: ${filePath}`);
    return val;
  };

  switch (meta.kind) {
    case 'document': {
      const xml = requireText(path.join(dir, 'doc.xml'));
      const { blocks } = parseDocXml(xml);
      return {
        kind: 'document',
        xml,
        blocks,
        ...(pm.embeddedWhiteboards
          ? { embeddedWhiteboards: pm.embeddedWhiteboards as Record<string, unknown> }
          : {}),
      };
    }
    case 'html': {
      const html = requireText(path.join(dir, 'index.html'));
      return { kind: 'html', ...pm, html } as ArtifactPayload;
    }
    case 'whiteboard': {
      const pagesMeta = JSON.parse(requireText(path.join(dir, 'pages.json'))) as {
        activePageId?: string;
        pages: Array<{ id: string; name: string }>;
      };
      const pages = (pagesMeta.pages ?? []).map((p) => {
        const safePid = assertSafeSegment(p.id, 'pageId');
        const scene = JSON.parse(
          requireText(path.join(dir, 'pages', `${safePid}.excalidraw`)),
        ) as Record<string, unknown>;
        return { id: p.id, name: p.name, scene };
      });
      const sceneRaw = readText(path.join(dir, 'scene.excalidraw'));
      const activeScene = sceneRaw
        ? (JSON.parse(sceneRaw) as Record<string, unknown>)
        : pages[0]?.scene;
      return {
        kind: 'whiteboard',
        activePageId: pagesMeta.activePageId,
        pages,
        ...(activeScene ? { scene: activeScene } : {}),
      };
    }
    case 'slides': {
      const xmlRaw = readText(path.join(dir, 'deck.xml'));
      if (xmlRaw !== undefined) {
        const parsed = parseDeckXml(xmlRaw);
        const slides = Array.isArray(pm.slidesSnapshot) ? pm.slidesSnapshot : parsed.slides;
        return {
          kind: 'slides',
          xml: xmlRaw,
          aspectRatio: (pm.aspectRatio as '16:9' | '4:3') ?? parsed.aspectRatio,
          themePreset: parsed.themePreset,
          theme: parsed.theme,
          accentColor: parsed.accentColor,
          defaultTransition: (pm.defaultTransition as 'view') ?? 'view',
          groups: parsed.groups,
          slides,
        } as ArtifactPayload;
      }
      const deck = JSON.parse(requireText(path.join(dir, 'deck.json'))) as Record<string, unknown>;
      return { kind: 'slides', ...deck } as ArtifactPayload;
    }
    case 'artboard': {
      const canvas = JSON.parse(requireText(path.join(dir, 'canvas.json'))) as Record<
        string,
        unknown
      > & { variants?: Array<Record<string, unknown>> };
      const tokensCss = readText(path.join(dir, 'pages', 'tokens.css'));
      const variants = (canvas.variants ?? []).map((v) => {
        const vid = assertSafeSegment(String(v.id ?? ''), 'variantId');
        const html = requireText(path.join(dir, 'variants', `${vid}.html`));
        return { ...v, html };
      });
      return {
        ...canvas,
        kind: 'artboard',
        ...(tokensCss !== undefined && !canvas.sharedTokensCss ? { sharedTokensCss: tokensCss } : {}),
        variants,
      } as ArtifactPayload;
    }
    case 'verify': {
      const xmlRaw = readText(path.join(dir, 'verify.xml'));
      if (xmlRaw !== undefined) {
        const parsed = parseVerifyXml(xmlRaw, (rel) => {
          const target = resolveRelativeUnder(dir, rel);
          return target ? readText(target) : undefined;
        });
        const claimOverrides = new Map(
          ((pm.claimMeta as Array<Partial<VerifyClaim> & { id: string }>) ?? []).map((c) => [
            c.id,
            c,
          ]),
        );
        const claims = parsed.claims.map((c) => {
          const ov = claimOverrides.get(c.id);
          return ov ? { ...c, ...ov } : c;
        });
        return {
          kind: 'verify',
          xml: xmlRaw,
          summaryXml: parsed.summaryXml,
          refs: parsed.refs,
          linkedArtifactIds:
            (pm.linkedArtifactIds as string[] | undefined) ?? parsed.linkedArtifactIds,
          approvedVariantHtml: pm.approvedVariantHtml as string | undefined,
          builtUrlOrHtml: pm.builtUrlOrHtml as string | undefined,
          claims,
          gaps: (pm.gaps as typeof parsed.gaps | undefined) ?? parsed.gaps,
          overallVerdict: (pm.overallVerdict as 'pending' | 'pass' | 'reject') ?? 'pending',
        };
      }
      const verify = JSON.parse(requireText(path.join(dir, 'verify.json'))) as Record<
        string,
        unknown
      >;
      return { kind: 'verify', ...verify } as ArtifactPayload;
    }
  }
}

function readOptionalSync(filePath: string): string | undefined {
  try {
    return fs.readFileSync(filePath, 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') return undefined;
    throw err;
  }
}

export function readArtifactSync(rootDir: string, artifactId: string): Artifact | undefined {
  assertSafeSegment(artifactId, 'artifactId');
  for (const kind of ARTIFACT_KINDS) {
    const dir = artifactDirPath(rootDir, kind, artifactId);
    const metaRaw = readOptionalSync(path.join(dir, 'meta.json'));
    if (metaRaw === undefined) continue;
    try {
      const meta = JSON.parse(metaRaw) as StoredArtifactMeta;
      const comments = parseCommentsRaw(readOptionalSync(path.join(dir, 'comments.json')));
      const payload = readPayloadFromFiles(dir, meta, readOptionalSync);
      return assembleArtifact(meta, comments, payload);
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export async function readArtifactAsync(
  rootDir: string,
  artifactId: string,
): Promise<Artifact | undefined> {
  assertSafeSegment(artifactId, 'artifactId');
  for (const kind of ARTIFACT_KINDS) {
    const dir = artifactDirPath(rootDir, kind, artifactId);
    const metaPath = path.join(dir, 'meta.json');
    let metaRaw: string;
    try {
      metaRaw = await fsp.readFile(metaPath, 'utf8');
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') continue;
      throw err;
    }
    const meta = JSON.parse(metaRaw) as StoredArtifactMeta;

    const fileMap = new Map<string, string>();
    const loadOpt = async (p: string) => {
      try {
        fileMap.set(p, await fsp.readFile(p, 'utf8'));
      } catch (err) {
        if ((err as NodeJS.ErrnoException)?.code !== 'ENOENT') throw err;
      }
    };

    await loadOpt(path.join(dir, 'comments.json'));
    if (meta.kind === 'document') {
      await loadOpt(path.join(dir, 'doc.xml'));
    } else if (meta.kind === 'html') {
      await loadOpt(path.join(dir, 'index.html'));
    } else if (meta.kind === 'slides') {
      await loadOpt(path.join(dir, 'deck.xml'));
      await loadOpt(path.join(dir, 'deck.json'));
    } else if (meta.kind === 'verify') {
      await loadOpt(path.join(dir, 'verify.xml'));
      await loadOpt(path.join(dir, 'verify.json'));
      const evDir = path.join(dir, 'evidence');
      try {
        const evFiles = await fsp.readdir(evDir, { withFileTypes: true });
        await Promise.all(
          evFiles
            .filter((f) => f.isFile())
            .map((f) => loadOpt(path.join(evDir, f.name))),
        );
      } catch (err) {
        if ((err as NodeJS.ErrnoException)?.code !== 'ENOENT') throw err;
      }
    } else if (meta.kind === 'whiteboard') {
      await loadOpt(path.join(dir, 'pages.json'));
      await loadOpt(path.join(dir, 'scene.excalidraw'));
      const pagesMetaRaw = fileMap.get(path.join(dir, 'pages.json'));
      if (pagesMetaRaw) {
        const pm = JSON.parse(pagesMetaRaw) as { pages?: Array<{ id: string }> };
        await Promise.all(
          (pm.pages ?? []).map((pg) =>
            loadOpt(path.join(dir, 'pages', `${assertSafeSegment(pg.id, 'pageId')}.excalidraw`)),
          ),
        );
      }
    } else if (meta.kind === 'artboard') {
      await loadOpt(path.join(dir, 'canvas.json'));
      await loadOpt(path.join(dir, 'pages', 'tokens.css'));
      const canvasRaw = fileMap.get(path.join(dir, 'canvas.json'));
      if (canvasRaw) {
        const cv = JSON.parse(canvasRaw) as { variants?: Array<{ id: string }> };
        await Promise.all(
          (cv.variants ?? []).map((v) =>
            loadOpt(path.join(dir, 'variants', `${assertSafeSegment(v.id, 'variantId')}.html`)),
          ),
        );
      }
    }

    const comments = parseCommentsRaw(fileMap.get(path.join(dir, 'comments.json')));
    const payload = readPayloadFromFiles(dir, meta, (p) => fileMap.get(p));
    return assembleArtifact(meta, comments, payload);
  }
  return undefined;
}

export async function listArtifactsOnDisk(
  rootDir: string,
  sessionId?: string,
): Promise<Artifact[]> {
  const items: Artifact[] = [];
  for (const kind of ARTIFACT_KINDS) {
    const kindDir = path.join(rootDir, kind);
    let entries: fs.Dirent[];
    try {
      entries = await fsp.readdir(kindDir, { withFileTypes: true });
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') continue;
      throw err;
    }
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      try {
        const art = await readArtifactAsync(rootDir, entry.name);
        if (art && (!sessionId || art.sessionId === sessionId)) {
          items.push(art);
        }
      } catch {
        // Ignore incomplete or corrupted directory entries.
      }
    }
  }
  items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return items;
}

export async function writeArtifactSplitAtomic(
  rootDir: string,
  artifact: Artifact,
): Promise<Artifact> {
  const normalized = ArtifactSchema.parse(artifact);
  const dir = artifactDirPath(rootDir, normalized.payload.kind, normalized.id);
  await fsp.mkdir(dir, { recursive: true });

  let payloadMeta: Record<string, unknown> | undefined;

  switch (normalized.payload.kind) {
    case 'document': {
      await writeFileAtomic(path.join(dir, 'doc.xml'), normalized.payload.xml);
      if (normalized.payload.embeddedWhiteboards) {
        payloadMeta = { embeddedWhiteboards: normalized.payload.embeddedWhiteboards };
      }
      break;
    }
    case 'html': {
      const { kind: _k, html, ...rest } = normalized.payload;
      await writeFileAtomic(path.join(dir, 'index.html'), html);
      payloadMeta = rest;
      break;
    }
    case 'whiteboard': {
      const wb = normalized.payload;
      const pagesDir = path.join(dir, 'pages');
      const keepPages = new Set<string>();
      for (const pg of wb.pages) {
        const safePid = assertSafeSegment(pg.id, 'pageId');
        const fileName = `${safePid}.excalidraw`;
        keepPages.add(fileName);
        await writeFileAtomic(
          path.join(pagesDir, fileName),
          `${JSON.stringify(pg.scene, null, 2)}\n`,
        );
      }
      await pruneStaleFiles(pagesDir, keepPages, '.excalidraw');

      const activePage = wb.pages.find((p) => p.id === wb.activePageId) ?? wb.pages[0];
      const mainScene = activePage?.scene ?? wb.scene;
      if (mainScene) {
        await writeFileAtomic(
          path.join(dir, 'scene.excalidraw'),
          `${JSON.stringify(mainScene, null, 2)}\n`,
        );
      }
      await writeFileAtomic(
        path.join(dir, 'pages.json'),
        `${JSON.stringify(
          {
            activePageId: wb.activePageId,
            pages: wb.pages.map((p) => ({ id: p.id, name: p.name })),
          },
          null,
          2,
        )}\n`,
      );
      break;
    }
    case 'slides': {
      const deckXml =
        normalized.payload.xml ?? serializeSlidesToXml(normalized.payload, normalized.title);
      await writeFileAtomic(path.join(dir, 'deck.xml'), deckXml);
      payloadMeta = {
        aspectRatio: normalized.payload.aspectRatio,
        defaultTransition: normalized.payload.defaultTransition,
        slidesSnapshot: normalized.payload.slides,
      };
      break;
    }
    case 'artboard': {
      const { kind: _k, variants, ...canvasMeta } = normalized.payload;
      const variantsDir = path.join(dir, 'variants');
      const keepVariants = new Set<string>();
      const compactVariants: Array<Record<string, unknown>> = [];
      for (const v of variants) {
        const safeVid = assertSafeSegment(v.id, 'variantId');
        const fileName = `${safeVid}.html`;
        keepVariants.add(fileName);
        await writeFileAtomic(path.join(variantsDir, fileName), v.html);
        const { html: _h, ...rest } = v;
        compactVariants.push(rest);
      }
      await pruneStaleFiles(variantsDir, keepVariants, '.html');
      if (normalized.payload.sharedTokensCss) {
        await writeFileAtomic(
          path.join(dir, 'pages', 'tokens.css'),
          normalized.payload.sharedTokensCss,
        );
      }
      await writeFileAtomic(
        path.join(dir, 'canvas.json'),
        `${JSON.stringify({ ...canvasMeta, variants: compactVariants }, null, 2)}\n`,
      );
      break;
    }
    case 'verify': {
      const vp = normalized.payload;
      const evDir = path.join(dir, 'evidence');
      const keepEv = new Set<string>();
      for (const c of vp.claims) {
        if (c.rawOutput) {
          const fileName = c.outputSrc
            ? path.basename(c.outputSrc)
            : `${assertSafeSegment(c.id, 'claimId')}.txt`;
          keepEv.add(fileName);
          await writeFileAtomic(path.join(evDir, fileName), c.rawOutput);
        }
      }
      await pruneStaleFiles(evDir, keepEv, '.txt');

      const verifyXml = vp.xml ?? serializeVerifyToXml(vp, normalized.title);
      await writeFileAtomic(path.join(dir, 'verify.xml'), verifyXml);
      payloadMeta = {
        linkedArtifactIds: vp.linkedArtifactIds,
        approvedVariantHtml: vp.approvedVariantHtml,
        builtUrlOrHtml: vp.builtUrlOrHtml,
        overallVerdict: vp.overallVerdict,
        gaps: vp.gaps,
        claimMeta: vp.claims.map((c) => ({
          id: c.id,
          copiedScalars: c.copiedScalars,
          command: c.command,
          status: c.status,
          userVerdict: c.userVerdict,
          humanLockedRejected: c.humanLockedRejected,
        })),
      };
      break;
    }
  }

  await writeFileAtomic(
    path.join(dir, 'comments.json'),
    `${JSON.stringify({ version: 1, threads: normalized.comments }, null, 2)}\n`,
  );

  const meta: StoredArtifactMeta = {
    version: 1,
    id: normalized.id,
    sessionId: normalized.sessionId,
    kind: normalized.payload.kind,
    title: normalized.title,
    rev: normalized.rev,
    updatedAt: normalized.updatedAt,
    lastEditedBy: normalized.lastEditedBy,
    humanEditSeq: normalized.humanEditSeq,
    agentAckedSeq: normalized.agentAckedSeq,
    pendingHumanChanges: normalized.pendingHumanChanges,
    diagnostics: normalized.diagnostics,
    ...(payloadMeta ? { payloadMeta } : {}),
  };
  await writeFileAtomic(path.join(dir, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`);

  return normalized;
}
