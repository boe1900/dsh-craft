import React, { useEffect, useRef, useState } from 'react';
import { injectIframeBridge } from '../../shared/iframe-bridge.js';
import type { UserEditOperation } from '../../shared/protocol.js';
import type {
  ArtboardPayload,
  Artifact,
  CommentAnchor,
  DiagnosticItem,
} from '../../shared/schema.js';

interface ArtboardViewProps {
  artifact: Artifact;
  payload: ArtboardPayload;
  pinMode: boolean;
  onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
  onRequestComment: (anchor: CommentAnchor) => void;
  onReportDiagnostics: (issues: DiagnosticItem[]) => Promise<void>;
}

export const ArtboardView: React.FC<ArtboardViewProps> = ({
  artifact,
  payload,
  pinMode,
  onCommitEdit,
  onRequestComment,
  onReportDiagnostics,
}) => {
  const [pickedElement, setPickedElement] = useState<{
    variantId: string;
    selector: string;
    reactComponent?: string;
    quote?: string;
    computedStyle?: Record<string, string>;
  } | null>(null);
  const [tweakProp, setTweakProp] = useState('color');
  const [tweakVal, setTweakVal] = useState('');
  const iframeRefs = useRef<Map<string, HTMLIFrameElement>>(new Map());
  const runtimeIssuesRef = useRef<DiagnosticItem[]>([]);

  useEffect(() => {
    for (const iframe of iframeRefs.current.values()) {
      iframe.contentWindow?.postMessage(
        { target: 'dsh-artideck-iframe', type: 'SET_INSPECT_MODE', enabled: pinMode },
        '*',
      );
    }
  }, [pinMode]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const msg = e.data as {
        source?: string;
        variantId?: string;
        type?: string;
        payload?: Record<string, unknown>;
      };
      if (!msg || msg.source !== 'dsh-artideck-iframe' || !msg.variantId) return;

      if (msg.type === 'ELEMENT_PICKED' && msg.payload) {
        const selector = String(msg.payload.selector ?? 'body');
        const reactComponent =
          typeof msg.payload.reactComponent === 'string' ? msg.payload.reactComponent : undefined;
        const quote = typeof msg.payload.quote === 'string' ? msg.payload.quote : undefined;
        setPickedElement({
          variantId: msg.variantId,
          selector,
          reactComponent,
          quote,
          computedStyle: msg.payload.computedStyle as Record<string, string> | undefined,
        });
        onRequestComment({
          kind: 'element',
          variantId: msg.variantId,
          selector,
          reactComponent,
          quote,
          xRatio: Number(msg.payload.xRatio ?? 0.5),
          yRatio: Number(msg.payload.yRatio ?? 0.5),
        });
      } else if (msg.type === 'LOADED' && msg.payload?.clipped) {
        runtimeIssuesRef.current = [
          ...runtimeIssuesRef.current.filter((i) => i.location !== msg.variantId),
          {
            code: 'W_BOARD_CLIPPED',
            severity: 'warning',
            source: 'browser',
            location: msg.variantId,
            message: `Artboard variant "${msg.variantId}" content overflows its frame.`,
          },
        ];
        void onReportDiagnostics(runtimeIssuesRef.current);
      } else if (msg.type === 'RUNTIME_ERROR' && msg.payload?.message) {
        runtimeIssuesRef.current = [
          ...runtimeIssuesRef.current,
          {
            code: 'E_IFRAME_RUNTIME',
            severity: 'error',
            source: 'browser',
            location: msg.variantId,
            message: String(msg.payload.message),
          },
        ];
        void onReportDiagnostics(runtimeIssuesRef.current);
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [onRequestComment, onReportDiagnostics]);

  const applyCssTweak = async () => {
    if (!pickedElement || !tweakVal.trim()) return;
    const iframe = iframeRefs.current.get(pickedElement.variantId);
    iframe?.contentWindow?.postMessage(
      {
        target: 'dsh-artideck-iframe',
        type: 'APPLY_CSS_TWEAK',
        selector: pickedElement.selector,
        property: tweakProp,
        toValue: tweakVal.trim(),
      },
      '*',
    );
    await onCommitEdit({
      kind: 'artboard_inspector_tweak',
      tweak: {
        variantId: pickedElement.variantId,
        selector: pickedElement.selector,
        property: tweakProp,
        fromValue: pickedElement.computedStyle?.[tweakProp] ?? '',
        toValue: tweakVal.trim(),
      },
    });
  };

  return (
    <div className="adk-scroll-area" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <strong>设计任务：</strong>
          <span style={{ opacity: 0.85 }}>{payload.prompt}</span>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span className={`adk-badge ${payload.roundStatus === 'submitted' ? 'adk-badge-ok' : ''}`}>
            {payload.roundStatus === 'submitted' ? '已提交轮次 (可撤回)' : '选型草稿中'}
          </span>
          {payload.roundStatus === 'submitted' && (
            <button
              type="button"
              className="adk-btn"
              onClick={() => void onCommitEdit({ kind: 'artboard_withdraw' })}
            >
              撤回重选 (Withdraw)
            </button>
          )}
        </div>
      </div>

      {payload.edges.length > 0 && (
        <div
          style={{
            padding: '8px 12px',
            borderRadius: 8,
            border: '1px solid rgba(128,128,128,0.22)',
            fontSize: 12,
          }}
        >
          <strong>流程连线 (Flows)：</strong>
          {payload.edges.map((e) => `${e.from} —[${e.label ?? ''}]→ ${e.to}`).join('  |  ')}
        </div>
      )}

      {pickedElement && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
            padding: '8px 12px',
            borderRadius: 8,
            border: '1px solid #3186ff',
            background: 'rgba(49,134,255,0.08)',
            fontSize: 12,
          }}
        >
          <span>
            Inspector 选中：<code>{pickedElement.selector}</code>
          </span>
          <select
            value={tweakProp}
            onChange={(e) => setTweakProp(e.target.value)}
            style={{ padding: '3px 6px', borderRadius: 6, background: 'rgba(0,0,0,0.2)', color: 'inherit' }}
          >
            <option value="color">color</option>
            <option value="backgroundColor">backgroundColor</option>
            <option value="fontSize">fontSize</option>
            <option value="padding">padding</option>
          </select>
          <input
            type="text"
            placeholder="例如 #3186ff 或 16px"
            value={tweakVal}
            onChange={(e) => setTweakVal(e.target.value)}
            style={{ padding: '3px 8px', borderRadius: 6, border: '1px solid rgba(128,128,128,0.3)', background: 'transparent', color: 'inherit' }}
          />
          <button type="button" className="adk-btn adk-btn-primary" onClick={() => void applyCssTweak()}>
            预览微调并记录
          </button>
          <button
            type="button"
            className="adk-btn"
            onClick={() => {
              const iframe = iframeRefs.current.get(pickedElement.variantId);
              iframe?.contentWindow?.postMessage(
                { target: 'dsh-artideck-iframe', type: 'REMOVE_ELEMENT', selector: pickedElement.selector },
                '*',
              );
              void onCommitEdit({
                kind: 'artboard_remove_element',
                variantId: pickedElement.variantId,
                selector: pickedElement.selector,
                text: pickedElement.quote,
              });
            }}
          >
            标记移除该元素
          </button>
        </div>
      )}

      <div className="adk-artboard-grid">
        {payload.variants.map((v) => {
          const isSelected = payload.selectedVariantId === v.id;
          const wrappedHtml = injectIframeBridge(v.html, {
            variantId: v.id,
            props: v.props,
            sharedTokensCss: payload.sharedTokensCss,
          });
          const commentCount = artifact.comments.filter(
            (c) => c.status === 'open' && c.anchor.kind === 'element' && c.anchor.variantId === v.id,
          ).length;

          return (
            <div key={v.id} className="adk-variant-card" data-selected={isSelected}>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '8px 12px',
                  borderBottom: '1px solid rgba(128,128,128,0.16)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <strong>{v.title}</strong>
                  {v.recommended && <span className="adk-badge adk-badge-ok">Recommended</span>}
                  {v.deviceFrame === 'phone' && <span className="adk-badge">iOS 402×874</span>}
                  {commentCount > 0 && <span className="adk-badge adk-badge-warn">{commentCount} 批注</span>}
                </div>
                <button
                  type="button"
                  className={`adk-btn ${isSelected ? 'adk-btn-primary' : ''}`}
                  onClick={() =>
                    void onCommitEdit({ kind: 'artboard_select', variantId: v.id })
                  }
                >
                  {isSelected ? '✓ 已选此方案' : '选择方案 (Pick)'}
                </button>
              </div>
              {v.summary && (
                <div style={{ padding: '6px 12px', fontSize: 12, opacity: 0.78 }}>{v.summary}</div>
              )}
              <div
                style={{
                  padding: v.deviceFrame === 'phone' ? 16 : 0,
                  display: 'flex',
                  justifyContent: 'center',
                  background: v.deviceFrame === 'phone' ? 'rgba(0,0,0,0.28)' : 'transparent',
                }}
              >
                <iframe
                  ref={(el) => {
                    if (el) iframeRefs.current.set(v.id, el);
                    else iframeRefs.current.delete(v.id);
                  }}
                  title={v.title}
                  sandbox="allow-scripts"
                  srcDoc={wrappedHtml}
                  style={{
                    width: v.deviceFrame === 'phone' ? 402 : '100%',
                    height: v.deviceFrame === 'phone' ? 560 : Math.min(Math.max(v.h, 320), 620),
                    border: v.deviceFrame === 'phone' ? '8px solid #27272a' : '0',
                    borderRadius: v.deviceFrame === 'phone' ? 32 : 0,
                    background: '#fff',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
