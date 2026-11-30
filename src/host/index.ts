import type { Context } from '@deepseek-ai/cordis';
import type { SessionId } from '@deepseek-ai/dsh-session';
import z from '@deepseek-ai/schemastery';
import { CRAFT_RPC_CHANNEL, type CraftRpcResult } from '../shared/protocol.js';
import type { Artifact } from '../shared/schema.js';
import { deliverFeedbackWake } from './feedback.js';
import { registerCraftPrompt } from './prompt.js';
import { ArtifactStore, ConflictError } from './store.js';
import { registerCraftTools, type StoreResolver } from './tools.js';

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
        const artifacts = await service.listAllArtifacts();
        return { status: 'ok', data: { artifacts } };
      }
      const store = await service.resolveStoreForSession(sessionId);

      switch (endpoint) {
        case 'list': {
          const artifacts = await store.listBySession(sessionId);
          return { status: 'ok', data: { artifacts } };
        }
        case 'get': {
          const artifactId = String(payload.artifactId ?? '');
          const artifact = await store.require(artifactId);
          return { status: 'ok', data: { artifact } };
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

function registerHttpFallback(webCtx: Context, rpcHandler: ReturnType<typeof makeRpcHandler>): void {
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
    registerHttpFallback(webCtx, rpcHandler);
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
