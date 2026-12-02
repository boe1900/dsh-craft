import React, { useEffect, useMemo, useState } from 'react';
import { WorkspaceSurface } from '../../src/client/components/WorkspaceModal';
import { createCraftClient, type RpcCaller } from '../../src/client/hooks/useArtifactSync';
import { ensureCraftStyles } from '../../src/client/styles';
import {
  type DocumentEmbedState,
  type EmbedCommentPin,
  type ParentToEmbedMessage,
  postToParent,
  type WhiteboardEmbedState,
} from './bridge';
import { HaklexDocumentApp } from './HaklexDocumentApp';
import { HaklexWhiteboardApp } from './HaklexWhiteboardApp';

type EmbedState = DocumentEmbedState | WhiteboardEmbedState;

function readArtifactId(): string | undefined {
  const pathMatch = window.location.pathname.match(/^\/(document|whiteboard|slides|html)\/([^/?#]+)/);
  return pathMatch ? decodeURIComponent(pathMatch[2]!) : new URLSearchParams(window.location.search).get('id') ?? undefined;
}

function createStandaloneHttpRpc(): RpcCaller {
  return {
    async call(channel, endpoint, payload, signal) {
      const normalizedChannel = channel.startsWith('/') ? channel : `/${channel}`;
      const res = await fetch(`${normalizedChannel}/${endpoint}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rpcId: `standalone_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          payload,
        }),
        signal,
      });
      if (!res.ok) {
        return { ok: false, error: { message: `HTTP ${res.status}` } };
      }
      const envelope = (await res.json()) as {
        result?: { ok: boolean; value?: unknown; error?: { message: string } };
      };
      return envelope.result ?? { ok: false, error: { message: 'Invalid RPC response' } };
    },
  };
}

export const App: React.FC = () => {
  const [embedState, setEmbedState] = useState<EmbedState | null>(null);
  const [standaloneTarget, setStandaloneTarget] = useState<{
    artifactId: string;
    sessionId: string;
  } | null>(null);
  const [standaloneError, setStandaloneError] = useState<string | null>(null);
  const [commentToLocate, setCommentToLocate] = useState<Pick<EmbedCommentPin, 'id' | 'anchor'> | null>(null);

  const isEmbedded = typeof window !== 'undefined' && window.parent !== window;
  const httpRpc = useMemo(() => createStandaloneHttpRpc(), []);
  const standaloneClient = useMemo(
    () =>
      standaloneTarget ? createCraftClient(httpRpc, standaloneTarget.sessionId) : null,
    [httpRpc, standaloneTarget],
  );

  useEffect(() => {
    if (isEmbedded) {
      const onMessage = (e: MessageEvent) => {
        if (e.source !== window.parent) return;
        const msg = e.data as ParentToEmbedMessage | undefined;
        if (!msg || msg.source !== 'dsh-craft-parent') return;
        if (msg.type === 'SYNC_STATE') {
          setEmbedState(msg.state);
        } else if (msg.type === 'LOCATE_DOC_COMMENT' && msg.comment?.anchor?.kind === 'block') {
          setCommentToLocate(msg.comment);
        }
      };
      window.addEventListener('message', onMessage);
      postToParent({ source: 'dsh-craft-embed', type: 'READY' });
      return () => window.removeEventListener('message', onMessage);
    }

    ensureCraftStyles();
    const artifactId = readArtifactId();
    if (!artifactId || artifactId === 'probe') {
      setStandaloneError(
        '缺少产物 ID（示例：/document/<id>、/whiteboard/<id>、/slides/<id>、/html/<id>）',
      );
      return;
    }

    let cancelled = false;
    const bootstrapClient = createCraftClient(httpRpc, new URLSearchParams(window.location.search).get('sessionId') ?? '');
    void bootstrapClient
      .getArtifact(artifactId)
      .then((art) => {
        if (cancelled) return;
        setStandaloneTarget({
          artifactId: art.id,
          sessionId: art.sessionId || 'standalone',
        });
      })
      .catch((err) => {
        if (!cancelled) {
          setStandaloneError(err instanceof Error ? err.message : String(err));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isEmbedded, httpRpc]);

  if (standaloneError) {
    return (
      <div
        className="dsh-embed-shell"
        style={{ alignItems: 'center', justifyContent: 'center', color: 'var(--dsh-muted)', fontSize: 13 }}
      >
        加载失败：{standaloneError}
      </div>
    );
  }

  if (!isEmbedded && standaloneClient && standaloneTarget) {
    const params = new URLSearchParams(window.location.search);
    const audienceSlideIndex = params.has('craft-audience') ? Math.max(0, Number(params.get('slide')) || 0) : undefined;
    return (
      <WorkspaceSurface
        client={standaloneClient}
        artifactId={standaloneTarget.artifactId}
        standalone
        audienceSlideIndex={audienceSlideIndex}
      />
    );
  }

  if (!embedState) {
    return (
      <div
        className="dsh-embed-shell"
        style={{ alignItems: 'center', justifyContent: 'center', color: 'var(--dsh-muted)', fontSize: 13 }}
      >
        正在加载工作区...
      </div>
    );
  }

  if (embedState.mode === 'whiteboard') {
    return <HaklexWhiteboardApp state={embedState} />;
  }

  return <HaklexDocumentApp key={embedState.artifactId} state={embedState}
    commentToLocate={commentToLocate} onLocateComment={setCommentToLocate} />;
};
