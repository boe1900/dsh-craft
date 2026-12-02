import React, { useEffect, useMemo, useState } from 'react';
import { WorkspaceSurface } from '../../src/client/components/WorkspaceModal';
import { createCraftClient, type RpcCaller } from '../../src/client/hooks/useArtifactSync';
import { ensureCraftStyles } from '../../src/client/styles';
import {
  type DocumentEmbedState,
  type ParentToEmbedMessage,
  postToParent,
  type WhiteboardEmbedState,
} from './bridge';
import { HaklexDocumentApp } from './HaklexDocumentApp';
import { HaklexWhiteboardApp } from './HaklexWhiteboardApp';

type EmbedState = DocumentEmbedState | WhiteboardEmbedState;

type StandaloneKind = 'document' | 'whiteboard' | 'slides' | 'artboard' | 'html' | 'verify';

function parseRouteLocation(): { kind?: StandaloneKind; artifactId?: string } {
  const pathMatch = window.location.pathname.match(
    /^\/(document|whiteboard|slides|artboard|html|verify)\/([^/?#]+)/,
  );
  if (pathMatch) {
    return {
      kind: pathMatch[1] as StandaloneKind,
      artifactId: decodeURIComponent(pathMatch[2]!),
    };
  }
  const params = new URLSearchParams(window.location.search);
  const modeParam = params.get('mode') as StandaloneKind | null;
  const idParam = params.get('id') || undefined;
  return { kind: modeParam ?? undefined, artifactId: idParam };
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
  const [scrollToBlockId, setScrollToBlockId] = useState<string | null>(null);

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
        const msg = e.data as ParentToEmbedMessage | undefined;
        if (!msg || msg.source !== 'dsh-craft-parent') return;
        if (msg.type === 'SYNC_STATE') {
          setEmbedState(msg.state);
        } else if (msg.type === 'SCROLL_TO_BLOCK') {
          setScrollToBlockId(msg.blockId);
        }
      };
      window.addEventListener('message', onMessage);
      postToParent({ source: 'dsh-craft-embed', type: 'READY' });
      return () => window.removeEventListener('message', onMessage);
    }

    // Standalone direct URL mode for ALL 6 kinds:
    // /document/<id>, /whiteboard/<id>, /slides/<id>, /artboard/<id>, /html/<id>, /verify/<id>
    ensureCraftStyles();
    const route = parseRouteLocation();
    if (!route.artifactId || route.artifactId === 'probe') {
      setStandaloneError(
        '缺少产物 ID（示例：/document/<id>、/whiteboard/<id>、/slides/<id>、/artboard/<id>、/html/<id>、/verify/<id>）',
      );
      return;
    }

    let cancelled = false;
    const bootstrapClient = createCraftClient(httpRpc, '');
    void bootstrapClient
      .getArtifact(route.artifactId)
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
    return (
      <WorkspaceSurface
        client={standaloneClient}
        artifactId={standaloneTarget.artifactId}
        standalone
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

  return <HaklexDocumentApp state={embedState} scrollToBlockId={scrollToBlockId} />;
};
