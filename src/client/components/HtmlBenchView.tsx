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
  const commitRef = useRef(onCommitEdit);
  commitRef.current = onCommitEdit;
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
      { target: 'dsh-craft-iframe', type: 'SET_INSPECT_MODE', enabled: pinMode },
      '*',
    );
  }, [pinMode]);

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      {
        target: 'dsh-craft-iframe',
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
      if (e.source !== iframeRef.current?.contentWindow || !msg || msg.source !== 'dsh-craft-iframe' || msg.variantId !== 'html-bench') return;

      if (msg.type === 'STATE_CHANGE' && msg.payload?.controlState) {
        const nextState = msg.payload.controlState as Record<string, string | number | boolean>;
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(() => {
          saveTimerRef.current = null;
          void commitRef.current({ kind: 'html_control_state', controlState: nextState });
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
    };
  }, [onRequestComment, onReportDiagnostics]);

  useEffect(() => () => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
  }, []);

  return (
    <div className="adk-html-workbench">
      <div className="adk-html-stage-wrap">
        {artifact.diagnostics.runtimeIssues.length > 0 && (
          <div
            style={{
              padding: '7px 12px',
              borderRadius: 8,
              border: '1px solid rgba(220,38,38,0.28)',
              background: 'var(--adk-err-soft)',
              color: 'var(--adk-err)',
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
          className="adk-html-frame"
          onLoad={() => {
            iframeRef.current?.contentWindow?.postMessage(
              { target: 'dsh-craft-iframe', type: 'SET_INSPECT_MODE', enabled: pinMode },
              '*',
            );
            iframeRef.current?.contentWindow?.postMessage(
              {
                target: 'dsh-craft-iframe',
                type: 'RESTORE_STATE',
                controlState: payload.controlState,
              },
              '*',
            );
            iframeRef.current?.contentWindow?.postMessage(
              {
                target: 'dsh-craft-iframe',
                type: 'APPLY_TWEAKS',
                tweakValues: payload.tweakValues,
              },
              '*',
            );
          }}
        />
      </div>
    </div>
  );
};
