import type { Context } from '@deepseek-ai/cordis';
import type { SessionId } from '@deepseek-ai/dsh-session';
import z from '@deepseek-ai/schemastery';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CRAFT_DOCUMD_VIEWER_PATH,
  CRAFT_DOCUMENT_ASSET_PATH,
  CRAFT_PPT_MASTER_ASSET_PATH,
  CRAFT_RPC_CHANNEL,
  isActiveArtifactKind,
  type CraftRpcResult,
} from '../shared/protocol.js';
import type { Artifact } from '../shared/schema.js';
import { deliverFeedbackWake } from './feedback.js';
import { registerCraftPrompt } from './prompt.js';
import { ArtifactStore, ConflictError } from './store.js';
import { artifactDirPath, assertSafeSegment } from './artifact-fs.js';
import { registerCraftTools, type StoreResolver } from './tools.js';
import { preparePptMasterExport, readPptMasterAsset } from './ppt-master.js';

export const name = 'dsh-craft';
export const inject = ['connection'];

export const Config = z.object({
  artifactsDir: z.string().default('.dsh-artifacts'),
});

export const CRAFT_SERVICE = 'dshCraftService';

export interface CraftHostService {
  readonly artifactsDir: string;
  getStoreForWorkspace(workspaceRoot: string): ArtifactStore;
  resolveStoreForSession(sessionId?: string, agent?: { id?: string }): Promise<ArtifactStore>;
  resolveStoreForArtifact(artifact: Artifact): Promise<ArtifactStore | undefined>;
  listAllArtifacts(): Promise<Artifact[]>;
  onArtifactUpdated(listener: (artifact: Artifact) => void): () => void;
}

function getOptionalService<T>(ctx: Context, serviceName: string): T | undefined {
  const getter = ctx as unknown as {
    get?(key: string): T | undefined;
    root?: { get?(key: string): T | undefined };
  };
  try {
    return getter.get?.(serviceName) ?? getter.root?.get?.(serviceName);
  } catch {
    return undefined;
  }
}

export function createCraftService(ctx: Context, artifactsDir = '.dsh-artifacts'): CraftHostService {
  const stores = new Map<string, ArtifactStore>();
  const globalListeners = new Set<(artifact: Artifact) => void>();

  const getStoreForWorkspace = (workspaceRoot: string): ArtifactStore => {
    const key = workspaceRoot || process.cwd();
    let store = stores.get(key);
    if (!store) {
      store = new ArtifactStore(key, artifactsDir);
      store.onUpdate((artifact) => {
        (ctx as unknown as { emit?(event: string, data: Artifact): void }).emit?.(
          'craft/updated',
          artifact,
        );
        for (const l of globalListeners) l(artifact);
      });
      stores.set(key, store);
    }
    return store;
  };

  const resolveWorkspaceForSession = async (
    sessionId?: string,
    agent?: { id?: string },
  ): Promise<string> => {
    const sid = (sessionId ?? agent?.id) as SessionId | undefined;
    const liveAgent =
      agent ??
      (sid
        ? getOptionalService<{ get?(id: SessionId): { id?: string } | undefined }>(ctx, 'agents')
            ?.get?.(sid)
        : undefined);
    const wd = getOptionalService<{ ensure?(agent: unknown): Promise<string> }>(
      ctx,
      'workingDirectory',
    );
    if (liveAgent && wd?.ensure) {
      try {
        const dir = await wd.ensure(liveAgent);
        if (dir) return dir;
      } catch {
        // Fallback to session store.
      }
    }
    if (sid) {
      const sessions = getOptionalService<{
        get?(id: SessionId): { meta?: { cwd?: string }; cwd?: string } | undefined;
      }>(ctx, 'sessions');
      const rec = sessions?.get?.(sid);
      const cwd = rec?.meta?.cwd ?? rec?.cwd;
      if (cwd) return cwd;
    }
    return process.cwd();
  };

  return {
    artifactsDir,
    getStoreForWorkspace,
    async resolveStoreForSession(sessionId, agent) {
      const ws = await resolveWorkspaceForSession(sessionId, agent);
      return getStoreForWorkspace(ws);
    },
    async resolveStoreForArtifact(artifact) {
      const candidates = new Set<ArtifactStore>(stores.values());
      candidates.add(getStoreForWorkspace(process.cwd()));
      for (const store of candidates) {
        const current = await store.read(artifact.id);
        if (current?.sessionId === artifact.sessionId && current.updatedAt === artifact.updatedAt) {
          return store;
        }
      }
      return undefined;
    },
    async listAllArtifacts() {
      const seenStores = new Set<ArtifactStore>(stores.values());
      seenStores.add(getStoreForWorkspace(process.cwd()));
      const sessionsSvc = getOptionalService<{
        list?(): Array<{ id?: string; meta?: { cwd?: string }; cwd?: string }>;
        values?(): Iterable<{ id?: string; meta?: { cwd?: string }; cwd?: string }>;
      }>(ctx, 'sessions');
      const sessionRecords = sessionsSvc?.list?.() ?? (sessionsSvc?.values ? Array.from(sessionsSvc.values()) : []);
      for (const rec of sessionRecords) {
        const cwd = rec?.meta?.cwd ?? rec?.cwd;
        if (cwd) seenStores.add(getStoreForWorkspace(cwd));
      }
      const deduped = new Map<string, Artifact>();
      for (const store of seenStores) {
        const items = await store.listBySession(undefined);
        for (const item of items) {
          const prev = deduped.get(item.id);
          if (!prev || item.updatedAt > prev.updatedAt) {
            deduped.set(item.id, item);
          }
        }
      }
      return Array.from(deduped.values()).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },
    onArtifactUpdated(listener) {
      globalListeners.add(listener);
      return () => globalListeners.delete(listener);
    },
  };
}

async function readDocumdViewerAsset(relativePath: string): Promise<Buffer> {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const packageRoot = (() => {
    try {
      return path.dirname(createRequire(import.meta.url).resolve('@markdown-viewer/documd/package.json'));
    } catch {
      return undefined;
    }
  })();
  const candidates = [
    path.resolve(here, '../../documd-viewer', relativePath),
    path.resolve(here, '../documd-viewer', relativePath),
    path.resolve(process.cwd(), 'documd-viewer', relativePath),
    ...(packageRoot ? [path.resolve(packageRoot, relativePath)] : []),
    path.resolve(here, '../../node_modules/@markdown-viewer/documd', relativePath),
    path.resolve(here, '../../../node_modules/@markdown-viewer/documd', relativePath),
    path.resolve(process.cwd(), 'node_modules/@markdown-viewer/documd', relativePath),
  ];
  for (const filePath of candidates) {
    try {
      return await fs.readFile(filePath);
    } catch {
      // Try the next source location.
    }
  }
  throw new Error(`docu.md asset not found: ${relativePath}`);
}

function documdContentType(relativePath: string): string {
  const ext = path.extname(relativePath).toLowerCase();
  return ({
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
  } as Record<string, string>)[ext] ?? 'application/octet-stream';
}

function isWithinDirectory(root: string, target: string): boolean {
  const relative = path.relative(path.resolve(root), path.resolve(target));
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}

function makeRpcHandler(ctx: Context, service: CraftHostService) {
  return async (
    endpoint: string,
    rawPayload: unknown,
  ): Promise<CraftRpcResult<unknown>> => {
    const payload = (rawPayload ?? {}) as Record<string, unknown>;
    const sessionId = typeof payload.sessionId === 'string' && payload.sessionId.trim()
      ? payload.sessionId
      : undefined;

    try {
      if (endpoint === 'list' && (payload.all === true || !sessionId)) {
        const artifacts = (await service.listAllArtifacts()).filter((item) => isActiveArtifactKind(item.payload.kind));
        return { status: 'ok', data: { artifacts } };
      }
      const store = await service.resolveStoreForSession(sessionId);
      if (endpoint === 'get') {
        const artifactId = String(payload.artifactId ?? '');
        const artifact = sessionId
          ? await store.require(artifactId)
          : (await store.read(artifactId)) ?? (await service.listAllArtifacts()).find((item) => item.id === artifactId);
        if (!artifact || !isActiveArtifactKind(artifact.payload.kind)) {
          throw new Error(`Artifact "${artifactId}" is unavailable.`);
        }
        return { status: 'ok', data: { artifact } };
      }
      if (endpoint === 'exportPptMaster') {
        if (!sessionId || typeof payload.artifactId !== 'string' || typeof payload.snapshot !== 'string') {
          throw new Error('Invalid ppt-master export request.');
        }
        const artifact = await store.require(payload.artifactId);
        const slides = artifact.payload;
        if (artifact.sessionId !== sessionId || slides.kind !== 'slides' || slides.pptMaster?.snapshot !== payload.snapshot) {
          throw new Error('演示版本已更新，请刷新后重新导出。');
        }
        await preparePptMasterExport(store.baseDir, artifact.id, slides);
        const latest = await store.require(artifact.id);
        if (latest.payload.kind !== 'slides' || latest.payload.pptMaster?.snapshot !== payload.snapshot) {
          throw new Error('演示版本已更新，请刷新后重新导出。');
        }
        return { status: 'ok', data: { downloadPath: slides.pptMaster.assetBase + '/deck.pptx' } };
      }
      if (typeof payload.artifactId === 'string') {
        const artifact = await store.require(payload.artifactId);
        if (!isActiveArtifactKind(artifact.payload.kind)) throw new Error('Artifact kind is paused.');
      }

      switch (endpoint) {
        case 'list': {
          const artifacts = (await store.listBySession(sessionId)).filter((item) => isActiveArtifactKind(item.payload.kind));
          return { status: 'ok', data: { artifacts } };
        }
        case 'edit': {
          const artifact = await store.applyUserEdit(payload as never);
          return { status: 'ok', data: { artifact } };
        }
        case 'comment': {
          const artifact = await store.addComment(payload as never);
          return { status: 'ok', data: { artifact } };
        }
        case 'replyComment': {
          const artifact = await store.replyCommentAsUser(payload as never);
          return { status: 'ok', data: { artifact } };
        }
        case 'deleteComment': {
          if (typeof payload.artifactId !== 'string' || typeof payload.expectedRev !== 'number' || typeof payload.commentId !== 'string') {
            throw new Error('Invalid comment deletion request.');
          }
          const artifact = await store.deleteComment({
            artifactId: payload.artifactId, expectedRev: payload.expectedRev, commentId: payload.commentId,
          });
          return { status: 'ok', data: { artifact } };
        }
        case 'submitFeedback': {
          const artifact = await store.applyFeedbackSubmission(payload as never);
          const wake = await deliverFeedbackWake(ctx, artifact);
          return { status: 'ok', data: { artifact, wake } };
        }
        case 'reportDiagnostics': {
          const artifact = await store.reportRuntimeDiagnostics(payload as never);
          return { status: 'ok', data: { artifact } };
        }
        default:
          return {
            status: 'error',
            error: { code: 'UNKNOWN_ENDPOINT', message: `Unknown RPC endpoint: ${endpoint}` },
          };
      }
    } catch (err) {
      if (err instanceof ConflictError) {
        return {
          status: 'error',
          error: {
            code: err.code,
            message: err.message,
            latestArtifact: err.latestArtifact,
          },
        };
      }
      return {
        status: 'error',
        error: {
          code: (err as { code?: string })?.code ?? 'INTERNAL_ERROR',
          message: err instanceof Error ? err.message : String(err),
        },
      };
    }
  };
}

function registerHttpFallback(webCtx: Context, rpcHandler: ReturnType<typeof makeRpcHandler>, service: CraftHostService): void {
  const webServer = (webCtx as unknown as {
    webServer?: {
      register(route: {
        kind: 'prefix';
        path: string;
        handler: (req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse) => Promise<void>;
      }): () => void;
    };
  }).webServer;
  if (!webServer?.register) return;

  webCtx.effect(() => webServer.register({
    kind: 'prefix',
    path: CRAFT_PPT_MASTER_ASSET_PATH,
    handler: async (req, res) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { Allow: 'GET, HEAD' }).end();
        return;
      }
      const connection = getOptionalService<{ requestRejection?(r: unknown): number | undefined }>(webCtx, 'connection');
      const rejection = connection?.requestRejection?.(req);
      if (rejection !== undefined) {
        res.writeHead(rejection).end();
        return;
      }
      try {
        const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
        const segments = pathname.slice(CRAFT_PPT_MASTER_ASSET_PATH.length + 1).split('/').map(decodeURIComponent);
        const [sessionId, artifactId, snapshot, file] = segments;
        if (segments.length !== 4 || !sessionId || !artifactId || !snapshot || !file) throw new Error('Invalid asset path.');
        const store = await service.resolveStoreForSession(sessionId);
        const artifact = await store.require(artifactId);
        const payload = artifact.payload;
        if (artifact.sessionId !== sessionId || payload.kind !== 'slides' || payload.pptMaster?.snapshot !== snapshot) {
          throw new Error('No published snapshot.');
        }
        const isDeck = file === 'deck.pptx';
        if (!isDeck && !payload.slides.some((slide) => file === slide.slideId + '.svg')) {
          throw new Error('No such asset.');
        }
        const bytes = await readPptMasterAsset(store.baseDir, artifactId, snapshot, file);
        res.writeHead(200, {
          'Content-Type': isDeck ? 'application/vnd.openxmlformats-officedocument.presentationml.presentation' : 'image/svg+xml',
          'Content-Length': bytes.length,
          'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
          'X-Content-Type-Options': 'nosniff',
          'Cache-Control': 'private, no-cache',
          ...(isDeck ? { 'Content-Disposition': 'attachment; filename="slides.pptx"' } : {}),
        }).end(req.method === 'HEAD' ? undefined : bytes);
      } catch {
        res.writeHead(404).end();
      }
    },
  }));

  webCtx.effect(() =>
    webServer.register({
      kind: 'prefix',
      path: CRAFT_RPC_CHANNEL,
      handler: async (req, res) => {
        if (req.method !== 'POST') {
          res.setHeader('Allow', 'POST');
          res.writeHead(405);
          res.end();
          return;
        }
        const connection = getOptionalService<{
          requestRejection?(r: unknown): number | undefined;
        }>(webCtx, 'connection');
        const rejection = connection?.requestRejection?.(req);
        if (rejection !== undefined) {
          res.writeHead(rejection);
          res.end(rejection === 401 ? 'unauthorized' : 'forbidden');
          return;
        }

        const chunks: Buffer[] = [];
        let total = 0;
        for await (const chunk of req) {
          const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          total += buf.length;
          if (total > 8 * 1024 * 1024) {
            res.writeHead(413);
            res.end('payload too large');
            return;
          }
          chunks.push(buf);
        }

        let body: { rpcId?: string; payload?: unknown } = {};
        try {
          body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        } catch {
          res.writeHead(400);
          res.end('body is not JSON');
          return;
        }

        const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
        const endpoint = pathname.startsWith(`${CRAFT_RPC_CHANNEL}/`)
          ? pathname.slice(CRAFT_RPC_CHANNEL.length + 1)
          : '';
        const result = await rpcHandler(endpoint, body.payload);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            type: 'server-response',
            rpcId: body.rpcId,
            result: { ok: true, value: result },
          }),
        );
      },
    }),
  );

  const serveDocumdAssetRoute = async (
    req: import('node:http').IncomingMessage,
    res: import('node:http').ServerResponse,
  ): Promise<void> => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const connection = getOptionalService<{ requestRejection?(r: unknown): number | undefined }>(webCtx, 'connection');
    const rejection = connection?.requestRejection?.(req);
    if (rejection !== undefined) {
      res.writeHead(rejection).end();
      return;
    }
    try {
      const pathname = new URL(req.url ?? '/', 'http://localhost').pathname;
      const relativePath = decodeURIComponent(pathname.slice(CRAFT_DOCUMD_VIEWER_PATH.length + 1));
      if (!relativePath || relativePath.includes('..') || relativePath.startsWith('/')) throw new Error('Invalid viewer asset.');
      const bytes = await readDocumdViewerAsset(relativePath);
      res.writeHead(200, {
        'Content-Type': documdContentType(relativePath),
        'Content-Length': bytes.length,
        'Cache-Control': relativePath === 'viewer.html' || relativePath === 'viewer.js' ? 'no-cache' : 'public, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(req.method === 'HEAD' ? undefined : bytes);
    } catch {
      res.writeHead(404).end();
    }
  };

  const serveDocumentAssetRoute = async (
    req: import('node:http').IncomingMessage,
    res: import('node:http').ServerResponse,
  ): Promise<void> => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const connection = getOptionalService<{ requestRejection?(r: unknown): number | undefined }>(webCtx, 'connection');
    const rejection = connection?.requestRejection?.(req);
    if (rejection !== undefined) {
      res.writeHead(rejection).end();
      return;
    }
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const pathname = decodeURIComponent(url.pathname);
      const parts = pathname.slice(CRAFT_DOCUMENT_ASSET_PATH.length + 1).split('/').filter(Boolean);
      const artifactId = assertSafeSegment(parts.shift() ?? '', 'artifactId');
      const artifact = (await service.listAllArtifacts()).find((item) => item.id === artifactId && item.payload.kind === 'document');
      if (!artifact) throw new Error('Document not found.');
      const store = await service.resolveStoreForArtifact(artifact);
      if (!store) throw new Error('Document store not found.');
      const documentDir = artifactDirPath(store.baseDir, 'document', artifactId);
      const requested = parts.length > 0 ? parts.join('/') : 'document.md';
      const queryPath = url.searchParams.get('path');
      const candidate = queryPath && queryPath.trim() ? queryPath : requested;
      const localPath = path.isAbsolute(candidate) ? path.resolve(candidate) : path.resolve(documentDir, candidate);
      if (!isWithinDirectory(documentDir, localPath)) throw new Error('Asset outside document directory.');
      const resolvedPath = await fs.realpath(localPath);
      if (!isWithinDirectory(await fs.realpath(documentDir), resolvedPath)) throw new Error('Asset resolves outside document directory.');
      const relativeResolvedPath = path.relative(await fs.realpath(documentDir), resolvedPath);
      if (relativeResolvedPath === 'meta.json' || relativeResolvedPath === 'comments.json') {
        throw new Error('Internal artifact state is not a document asset.');
      }
      const bytes = await fs.readFile(resolvedPath);
      const contentType = candidate.endsWith('.md') ? 'text/markdown; charset=utf-8' : documdContentType(candidate);
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': bytes.length,
        'Cache-Control': 'private, no-cache',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(req.method === 'HEAD' ? undefined : bytes);
    } catch {
      res.writeHead(404).end();
    }
  };

  webCtx.effect(() => webServer.register({
    kind: 'prefix',
    path: CRAFT_DOCUMD_VIEWER_PATH,
    handler: serveDocumdAssetRoute,
  }));
  webCtx.effect(() => webServer.register({
    kind: 'prefix',
    path: CRAFT_DOCUMENT_ASSET_PATH,
    handler: serveDocumentAssetRoute,
  }));

}

export function apply(
  ctx: Context,
  config: { artifactsDir?: string } = {},
): void {
  const service = createCraftService(ctx, config.artifactsDir ?? '.dsh-artifacts');
  (ctx as unknown as { provide(key: string, val: CraftHostService): void }).provide(
    CRAFT_SERVICE,
    service,
  );

  const rpcHandler = makeRpcHandler(ctx, service);

  ctx.inject(['webServer'], (webCtx) => {
    registerHttpFallback(webCtx, rpcHandler, service);
    try {
      const conn = getOptionalService<{
        rpc?: {
          handle?(
            channel: string,
            handler: (endpoint: string, payload: unknown) => Promise<unknown>,
            opts?: { authority?: string },
          ): void;
        };
      }>(ctx, 'connection');
      conn?.rpc?.handle?.(
        CRAFT_RPC_CHANNEL,
        async (endpoint, payload) => ({ ok: true, value: await rpcHandler(endpoint, payload) }),
        { authority: 'trusted-host' },
      );
    } catch {
      // Optional direct RPC bridge when present.
    }
  });
}

export { registerCraftPrompt, registerCraftTools };
export type { StoreResolver };
