import React, { useEffect, useMemo, useRef } from 'react';
import { injectIframeBridge } from '../../shared/iframe-bridge.js';
import type { UserEditOperation } from '../../shared/protocol.js';
import type {
  Artifact,
  CommentAnchor,
  DiagnosticItem,
  HtmlBenchPayload,
} from '../../shared/schema.js';

interface HtmlBenchViewProps {
  artifact: Artifact;
  payload: HtmlBenchPayload;
  pinMode: boolean;
  onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
  onRequestComment: (anchor: CommentAnchor) => void;
  onReportDiagnostics: (issues: DiagnosticItem[]) => Promise<void>;
}

export const HtmlBenchView: React.FC<HtmlBenchViewProps> = ({
  artifact,
  payload,
  pinMode,
  onCommitEdit,
  onRequestComment,
  onReportDiagnostics,
}) => {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const wrappedHtml = useMemo(
    () =>
      injectIframeBridge(payload.html, {
        variantId: 'html-bench',
        initialControlState: payload.controlState,
        initialTweaks: payload.tweakValues,
      }),
    [payload.html],
  );

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { target: 'dsh-artideck-iframe', type: 'SET_INSPECT_MODE', enabled: pinMode },
      '*',
    );
  }, [pinMode]);

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      {
        target: 'dsh-artideck-iframe',
        type: 'APPLY_TWEAKS',
        tweakValues: payload.tweakValues,
      },
      '*',
    );
  }, [payload.tweakValues]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const msg = e.data as {
        source?: string;
        variantId?: string;
        type?: string;
        payload?: Record<string, unknown>;
      };
      if (!msg || msg.source !== 'dsh-artideck-iframe' || msg.variantId !== 'html-bench') return;

      if (msg.type === 'STATE_CHANGE' && msg.payload?.controlState) {
        const nextState = msg.payload.controlState as Record<string, string | number | boolean>;
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(() => {
          void onCommitEdit({ kind: 'html_control_state', controlState: nextState });
        }, 350);
      } else if (msg.type === 'ELEMENT_PICKED' && msg.payload) {
        onRequestComment({
          kind: 'element',
          variantId: 'html-bench',
          selector: String(msg.payload.selector ?? 'body'),
          quote: typeof msg.payload.quote === 'string' ? msg.payload.quote : undefined,
          xRatio: Number(msg.payload.xRatio ?? 0.5),
          yRatio: Number(msg.payload.yRatio ?? 0.5),
        });
      } else if (msg.type === 'RUNTIME_ERROR' && msg.payload?.message) {
        void onReportDiagnostics([
          {
            code: 'E_IFRAME_RUNTIME',
            severity: 'error',
            source: 'browser',
            location: 'html-bench',
            message: String(msg.payload.message),
          },
        ]);
      } else if (msg.type === 'LOADED') {
        void onReportDiagnostics([]);
      }
    };

    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [onCommitEdit, onRequestComment, onReportDiagnostics]);

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      {artifact.diagnostics.runtimeIssues.length > 0 && (
        <div
          style={{
            padding: '6px 14px',
            background: 'rgba(239,68,68,0.16)',
            color: '#fca5a5',
            fontSize: 12,
          }}
        >
          运行时异常：{artifact.diagnostics.runtimeIssues.map((i) => i.message).join(' | ')}
        </div>
      )}
      <iframe
        ref={iframeRef}
        title={artifact.title}
        sandbox="allow-scripts"
        srcDoc={wrappedHtml}
        onLoad={() => {
          iframeRef.current?.contentWindow?.postMessage(
            {
              target: 'dsh-artideck-iframe',
              type: 'RESTORE_STATE',
              controlState: payload.controlState,
            },
            '*',
          );
          iframeRef.current?.contentWindow?.postMessage(
            {
              target: 'dsh-artideck-iframe',
              type: 'APPLY_TWEAKS',
              tweakValues: payload.tweakValues,
            },
            '*',
          );
        }}
        style={{ flex: 1, width: '100%', border: 0, background: '#fff' }}
      />
    </div>
  );
};
