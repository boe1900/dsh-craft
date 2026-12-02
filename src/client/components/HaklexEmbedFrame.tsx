import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CRAFT_DOCUMENT_WEB_PATH,
  CRAFT_EMBED_API_ROUTE,
  CRAFT_EMBED_WEB_PATH,
  CRAFT_WHITEBOARD_WEB_PATH,
} from '../../shared/protocol.js';

const API_EMBED_URL = `/api${CRAFT_EMBED_API_ROUTE}`;

let cachedTransportModePromise: Promise<'clean-path' | 'embed-prefix' | 'api-route'> | null = null;

/**
 * Probe which DSH HTTP mount serves the React 19 embed bundle:
 * 1) Direct Artideck-style paths (`/document/<id>` & `/whiteboard/<id>`) on `webServer`
 * 2) Fallback `/dsh-craft-embed` on `webServer`
 * 3) Authenticated Connection Fetch route `/api/dsh-craft/embed`
 */
function resolveTransportMode(): Promise<'clean-path' | 'embed-prefix' | 'api-route'> {
  if (!cachedTransportModePromise) {
    cachedTransportModePromise = (async () => {
      try {
        const res = await fetch(`${CRAFT_DOCUMENT_WEB_PATH}/probe`, {
          method: 'HEAD',
          credentials: 'same-origin',
        });
        if (res.ok) return 'clean-path';
      } catch {
        // Try next route.
      }
      try {
        const res = await fetch(CRAFT_EMBED_WEB_PATH, {
          method: 'HEAD',
          credentials: 'same-origin',
        });
        if (res.ok) return 'embed-prefix';
      } catch {
        // Try next route.
      }
      return 'api-route';
    })();
  }
  return cachedTransportModePromise;
}

export interface HaklexEmbedFrameProps {
  mode: 'document' | 'whiteboard';
  artifactId: string;
  title: string;
  state: unknown;
  frameRef?: { current: HTMLIFrameElement | null };
  onEmbedMessage: (msg: Record<string, unknown>) => void;
}

export const HaklexEmbedFrame: React.FC<HaklexEmbedFrameProps> = ({
  mode,
  artifactId,
  title,
  state,
  frameRef,
  onEmbedMessage,
}) => {
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const localFrameRef = useRef<HTMLIFrameElement | null>(null);
  const iframeRef = frameRef ?? localFrameRef;
  const attachFrame = useCallback((frame: HTMLIFrameElement | null) => {
    iframeRef.current = frame;
  }, [iframeRef]);
  const latestStateRef = useRef(state);
  latestStateRef.current = state;
  const onMessageRef = useRef(onEmbedMessage);
  onMessageRef.current = onEmbedMessage;

  useEffect(() => {
    let cancelled = false;
    void resolveTransportMode().then((transport) => {
      if (cancelled) return;
      const encodedId = encodeURIComponent(artifactId);
      if (transport === 'clean-path') {
        const base = mode === 'whiteboard' ? CRAFT_WHITEBOARD_WEB_PATH : CRAFT_DOCUMENT_WEB_PATH;
        setEmbedUrl(`${base}/${encodedId}`);
      } else if (transport === 'embed-prefix') {
        setEmbedUrl(`${CRAFT_EMBED_WEB_PATH}?mode=${mode}&id=${encodedId}`);
      } else {
        setEmbedUrl(`${API_EMBED_URL}?mode=${mode}&id=${encodedId}`);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [mode, artifactId]);

  useEffect(() => {
    const handler = (e: MessageEvent) => {
      const win = iframeRef.current?.contentWindow;
      if (win && e.source !== win) return;
      const msg = e.data as Record<string, unknown> | undefined;
      if (!msg || msg.source !== 'dsh-craft-embed') return;
      if (msg.type === 'READY') {
        setReady(true);
        iframeRef.current?.contentWindow?.postMessage(
          { source: 'dsh-craft-parent', type: 'SYNC_STATE', state: latestStateRef.current },
          '*',
        );
        return;
      }
      onMessageRef.current(msg);
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [iframeRef]);

  useEffect(() => {
    if (!ready) return;
    iframeRef.current?.contentWindow?.postMessage(
      { source: 'dsh-craft-parent', type: 'SYNC_STATE', state },
      '*',
    );
  }, [iframeRef, ready, state]);

  if (!embedUrl) {
    return (
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--adk-muted)',
          fontSize: 13,
        }}
      >
        正在连接服务...
      </div>
    );
  }

  return (
    <iframe
      ref={attachFrame}
      title={title}
      src={embedUrl}
      sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-downloads"
      style={{
        flex: 1,
        width: '100%',
        height: '100%',
        minHeight: 0,
        border: 0,
        display: 'block',
        background: 'var(--adk-surface)',
      }}
    />
  );
};
