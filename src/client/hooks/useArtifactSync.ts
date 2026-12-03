import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CRAFT_RPC_CHANNEL,
  type CraftRpcResult,
  type ReportRuntimeDiagnosticsRequest,
  type SubmitFeedbackRequest,
  type UserEditOperation,
} from '../../shared/protocol.js';
import type { Artifact, CommentAnchor, DiagnosticItem } from '../../shared/schema.js';

export interface RpcCaller {
  call(channel: string, endpoint: string, payload?: unknown, signal?: AbortSignal): Promise<{
    ok: boolean;
    value?: unknown;
    error?: { message: string };
  }>;
}

export interface CraftClientApi {
  readonly sessionId: string;
  getArtifact(artifactId: string): Promise<Artifact>;
  listArtifacts(opts?: { all?: boolean }): Promise<Artifact[]>;
  exportPptMaster(artifactId: string, snapshot: string): Promise<string>;
  applyEdit(req: Omit<UserEditOperation, 'sessionId'>): Promise<Artifact>;
  addComment(input: {
    artifactId: string;
    expectedRev: number;
    anchor: CommentAnchor;
    body: string;
  }): Promise<Artifact>;
  replyComment(input: {
    artifactId: string;
    expectedRev: number;
    commentId: string;
    body: string;
  }): Promise<Artifact>;
  deleteComment(input: { artifactId: string; expectedRev: number; commentId: string }): Promise<Artifact>;
  submitFeedback(req: Omit<SubmitFeedbackRequest, 'sessionId'>): Promise<{
    artifact: Artifact;
    wake: { delivered: boolean; mode?: string };
  }>;
  reportDiagnostics(req: Omit<ReportRuntimeDiagnosticsRequest, 'sessionId'>): Promise<Artifact>;
}

export class ClientConflictError extends Error {
  readonly latestArtifact: Artifact;
  constructor(message: string, latestArtifact: Artifact) {
    super(message);
    this.name = 'ClientConflictError';
    this.latestArtifact = latestArtifact;
  }
}

export function createCraftClient(rpc: RpcCaller, sessionId: string): CraftClientApi {
  async function invoke<T>(endpoint: string, payload: Record<string, unknown>): Promise<T> {
    const outer = await rpc.call(CRAFT_RPC_CHANNEL, endpoint, { ...payload, sessionId });
    if (!outer.ok) {
      throw new Error(outer.error?.message ?? 'RPC call failed');
    }
    const inner = outer.value as CraftRpcResult<T> | undefined;
    if (!inner || typeof inner !== 'object' || !('status' in inner)) {
      throw new Error('Invalid Craft RPC envelope');
    }
    if (inner.status === 'error') {
      if (inner.error.code === 'CONFLICT' && inner.error.latestArtifact) {
        throw new ClientConflictError(inner.error.message, inner.error.latestArtifact);
      }
      throw new Error(inner.error.message);
    }
    return inner.data;
  }

  return {
    sessionId,
    async getArtifact(artifactId) {
      const res = await invoke<{ artifact: Artifact }>('get', { artifactId });
      return res.artifact;
    },
    async listArtifacts(opts) {
      const res = await invoke<{ artifacts: Artifact[] }>('list', opts?.all ? { all: true } : {});
      return res.artifacts;
    },
    async exportPptMaster(artifactId, snapshot) {
      const res = await invoke<{ downloadPath: string }>('exportPptMaster', { artifactId, snapshot });
      return res.downloadPath;
    },
    async applyEdit(req) {
      const res = await invoke<{ artifact: Artifact }>('edit', req as unknown as Record<string, unknown>);
      return res.artifact;
    },
    async addComment(input) {
      const res = await invoke<{ artifact: Artifact }>('comment', input as unknown as Record<string, unknown>);
      return res.artifact;
    },
    async replyComment(input) {
      const res = await invoke<{ artifact: Artifact }>('replyComment', input as unknown as Record<string, unknown>);
      return res.artifact;
    },
    async deleteComment(input) {
      const res = await invoke<{ artifact: Artifact }>('deleteComment', input);
      return res.artifact;
    },
    async submitFeedback(req) {
      return await invoke<{ artifact: Artifact; wake: { delivered: boolean; mode?: string } }>(
        'submitFeedback',
        req as unknown as Record<string, unknown>,
      );
    },
    async reportDiagnostics(req) {
      const res = await invoke<{ artifact: Artifact }>(
        'reportDiagnostics',
        req as unknown as Record<string, unknown>,
      );
      return res.artifact;
    },
  };
}

export function useArtifactSync(
  client: CraftClientApi | null,
  artifactId: string | null,
  pollIntervalMs = 2000,
) {
  const [artifact, setArtifact] = useState<Artifact | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflictNotice, setConflictNotice] = useState<string | null>(null);
  const requestScope = useMemo(() => ({ client, artifactId }), [client, artifactId]);
  const scopeRef = useRef(requestScope);
  scopeRef.current = requestScope;
  const activeArtifact = artifact?.id === artifactId ? artifact : null;

  const refresh = useCallback(async () => {
    if (!client || !artifactId) return;
    try {
      const latest = await client.getArtifact(artifactId);
      if (scopeRef.current !== requestScope) return;
      setArtifact((previous) => previous?.id === latest.id && previous.rev >= latest.rev ? previous : latest);
      setError(null);
    } catch (err) {
      if (scopeRef.current === requestScope) setError(err instanceof Error ? err.message : String(err));
    }
  }, [client, artifactId, requestScope]);

  useEffect(() => {
    if (!client || !artifactId) return;
    setLoading(true);
    setError(null);
    setConflictNotice(null);
    void refresh().finally(() => {
      if (scopeRef.current === requestScope) setLoading(false);
    });
    const timer = setInterval(() => {
      void refresh();
    }, pollIntervalMs);
    return () => clearInterval(timer);
  }, [client, artifactId, pollIntervalMs, refresh, requestScope]);

  const runMutation = useCallback(
    async <T,>(fn: (current: Artifact) => Promise<Artifact>): Promise<Artifact | null> => {
      if (!activeArtifact) return null;
      try {
        const next = await fn(activeArtifact);
        if (scopeRef.current !== requestScope) return next;
        setArtifact(next);
        setConflictNotice(null);
        setError(null);
        return next;
      } catch (err) {
        if (scopeRef.current !== requestScope) return null;
        if (err instanceof ClientConflictError) {
          setArtifact(err.latestArtifact);
          setConflictNotice('检测到 Agent 新写入，已自动同步最新版本。');
          return null;
        }
        setError(err instanceof Error ? err.message : String(err));
        return null;
      }
    },
    [activeArtifact, requestScope],
  );

  const commitEdit = useCallback(
    async (mutation: UserEditOperation['mutation'], expectedRev?: number) => {
      if (!client || !activeArtifact) return null;
      return runMutation((cur) =>
        client.applyEdit({
          artifactId: cur.id,
          expectedRev: expectedRev ?? cur.rev,
          mutation,
        }),
      );
    },
    [client, activeArtifact, runMutation],
  );

  const addComment = useCallback(
    async (anchor: CommentAnchor, body: string) => {
      if (!client || !activeArtifact) return null;
      return runMutation((cur) =>
        client.addComment({
          artifactId: cur.id,
          expectedRev: cur.rev,
          anchor,
          body,
        }),
      );
    },
    [client, activeArtifact, runMutation],
  );

  const replyComment = useCallback(
    async (commentId: string, body: string) => {
      if (!client || !activeArtifact) return null;
      return runMutation((cur) =>
        client.replyComment({
          artifactId: cur.id,
          expectedRev: cur.rev,
          commentId,
          body,
        }),
      );
    },
    [client, activeArtifact, runMutation],
  );

  const deleteComment = useCallback(
    (commentId: string) => {
      if (!client) return Promise.resolve(null);
      return runMutation((cur) => client.deleteComment({ artifactId: cur.id, expectedRev: cur.rev, commentId }));
    },
    [client, runMutation],
  );

  const submitFeedback = useCallback(
    async (opts?: Omit<SubmitFeedbackRequest, 'sessionId' | 'artifactId' | 'expectedRev'>, expectedRev?: number) => {
      if (!client || !activeArtifact) return null;
      const res = await client.submitFeedback({
        artifactId: activeArtifact.id,
        expectedRev: expectedRev ?? activeArtifact.rev,
        ...opts,
      });
      if (scopeRef.current === requestScope) setArtifact(res.artifact);
      return res;
    },
    [client, activeArtifact, requestScope],
  );

  const reportDiagnostics = useCallback(
    async (issues: DiagnosticItem[]) => {
      if (!client || !activeArtifact) return;
      try {
        const next = await client.reportDiagnostics({
          artifactId: activeArtifact.id,
          rev: activeArtifact.rev,
          issues,
        });
        if (scopeRef.current === requestScope) setArtifact(next);
      } catch {
        // Non-blocking background diagnostic upload.
      }
    },
    [client, activeArtifact, requestScope],
  );

  return {
    artifact: activeArtifact,
    loading,
    error,
    conflictNotice,
    refresh,
    commitEdit,
    addComment,
    replyComment,
    deleteComment,
    submitFeedback,
    reportDiagnostics,
  };
}
