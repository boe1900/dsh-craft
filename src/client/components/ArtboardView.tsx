import React, { useEffect, useRef, useState } from 'react';
import { injectIframeBridge } from '../../shared/iframe-bridge.js';
import type { UserEditOperation } from '../../shared/protocol.js';
import type {
  ArtboardPayload,
  Artifact,
  CommentAnchor,
  DiagnosticItem,
} from '../../shared/schema.js';
import { IconCheck, IconDownload, IconExpand } from './CraftIcons.js';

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
  const [expandedVariantId, setExpandedVariantId] = useState<string | null>(null);
  const [tweakProp, setTweakProp] = useState('color');
  const [tweakVal, setTweakVal] = useState('');
  const iframeRefs = useRef<Map<string, HTMLIFrameElement>>(new Map());
  const runtimeIssuesRef = useRef<DiagnosticItem[]>([]);

  useEffect(() => {
    for (const iframe of iframeRefs.current.values()) {
      iframe.contentWindow?.postMessage(
        { target: 'dsh-craft-iframe', type: 'SET_INSPECT_MODE', enabled: pinMode },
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
      if (!msg || msg.source !== 'dsh-craft-iframe' || !msg.variantId) return;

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
        target: 'dsh-craft-iframe',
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

  const activePage = payload.activePage ?? payload.pages?.[0]?.id;
  const pageVariants = activePage
    ? payload.variants.filter((v) => !v.page || v.page === activePage)
    : payload.variants;
  const visibleVariants = expandedVariantId
    ? pageVariants.filter((v) => v.id === expandedVariantId)
    : pageVariants;
  const pageNotes = (payload.notes ?? []).filter((n) => !activePage || !n.page || n.page === activePage);
  const chosenCount = payload.selectedVariantId ? 1 : 0;

  return (
    <div
      className="adk-scroll-area adk-dot-canvas"
      style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          padding: '10px 14px',
          borderRadius: 11,
          border: '1px solid var(--adk-border)',
          background: 'var(--adk-surface)',
          boxShadow: 'var(--adk-shadow-sm)',
        }}
      >
        <div style={{ fontSize: 12.5, lineHeight: 1.45 }}>
          <span style={{ color: 'var(--adk-muted)', marginRight: 6, fontWeight: 500 }}>Prompt</span>
          <span style={{ fontWeight: 500 }}>{payload.prompt}</span>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
          {payload.pages && payload.pages.length > 0 && (
            <div className="adk-seg">
              {payload.pages.map((pg) => (
                <button
                  key={pg.id}
                  type="button"
                  className="adk-seg-btn"
                  data-active={activePage === pg.id}
                  onClick={() => void onCommitEdit({ kind: 'artboard_select_page', pageId: pg.id })}
                >
                  {pg.name}
                </button>
              ))}
            </div>
          )}
          {payload.sharedTokensCss && (
            <span className="adk-badge" title="已挂载 tokens.css 共享变量">
              tokens.css
            </span>
          )}
          <button
            type="button"
            className="adk-btn adk-btn-sm"
            onClick={() => {
              const { kind: _k, ...canvas } = payload;
              const blob = new Blob([JSON.stringify(canvas, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `${artifact.title || 'canvas'}.json`;
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 500);
            }}
            title="导出 Artideck canvas.json"
          >
            <IconDownload size={12} />
            canvas.json
          </button>
          <span className={`adk-badge ${payload.roundStatus === 'submitted' ? 'adk-badge-ok' : ''}`}>
            {payload.roundStatus === 'submitted' ? '已提交轮次' : '方案选型中'}
          </span>
          {payload.roundStatus === 'submitted' && (
            <button
              type="button"
              className="adk-btn adk-btn-sm"
              onClick={() => void onCommitEdit({ kind: 'artboard_withdraw' })}
            >
              撤回重选
            </button>
          )}
        </div>
      </div>

      {pageNotes.length > 0 && (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {pageNotes.map((n) => (
            <div
              key={n.id}
              style={{
                flex: n.kind === 'title' ? '1 1 100%' : '0 1 360px',
                padding: '9px 12px',
                borderRadius: 9,
                border: '1px solid var(--adk-border)',
                background: n.color || 'var(--adk-surface)',
                color: n.color ? '#1f2937' : 'var(--adk-ink)',
                fontSize: 12.5,
              }}
            >
              <div style={{ fontWeight: n.kind === 'title' ? 650 : 500 }}>{n.text}</div>
              {n.description && (
                <div style={{ fontSize: 11.5, opacity: 0.78, marginTop: 3 }}>{n.description}</div>
              )}
            </div>
          ))}
        </div>
      )}

      {payload.edges.length > 0 && (
        <div className="adk-note-callout" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <strong style={{ fontSize: 11.5, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.75 }}>
            Flow
          </strong>
          {payload.edges.map((e, i) => (
            <span key={i} className="adk-badge">
              {e.from} → {e.label ? `${e.label} → ` : ''}
              {e.to}
            </span>
          ))}
        </div>
      )}

      {pickedElement && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            flexWrap: 'wrap',
            padding: '9px 12px',
            borderRadius: 10,
            border: '1px solid var(--adk-accent)',
            background: 'var(--adk-accent-soft)',
            fontSize: 12,
          }}
        >
          <span>
            已拾取 <code>{pickedElement.selector}</code>
          </span>
          <select
            value={tweakProp}
            onChange={(e) => setTweakProp(e.target.value)}
            className="adk-input"
            style={{ width: 140 }}
          >
            <option value="color">color</option>
            <option value="backgroundColor">backgroundColor</option>
            <option value="fontSize">fontSize</option>
            <option value="padding">padding</option>
          </select>
          <input
            type="text"
            placeholder="例如 #c9643b 或 16px"
            value={tweakVal}
            onChange={(e) => setTweakVal(e.target.value)}
            className="adk-input"
            style={{ width: 150 }}
          />
          <button type="button" className="adk-btn adk-btn-primary adk-btn-sm" onClick={() => void applyCssTweak()}>
            预览微调
          </button>
          <button
            type="button"
            className="adk-btn adk-btn-sm"
            onClick={() => {
              const iframe = iframeRefs.current.get(pickedElement.variantId);
              iframe?.contentWindow?.postMessage(
                { target: 'dsh-craft-iframe', type: 'REMOVE_ELEMENT', selector: pickedElement.selector },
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
            移除元素
          </button>
        </div>
      )}

      <div
        className="adk-artboard-grid"
        style={expandedVariantId ? { gridTemplateColumns: '1fr' } : undefined}
      >
        {visibleVariants.map((v) => {
          const isSelected = payload.selectedVariantId === v.id;
          const isExpanded = expandedVariantId === v.id;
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
              <div className="adk-variant-head">
                <div
                  style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, cursor: 'pointer' }}
                  onClick={() => void onCommitEdit({ kind: 'artboard_select', variantId: v.id })}
                >
                  <span className="adk-radio-dot" data-checked={isSelected} />
                  <strong style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {v.title}
                  </strong>
                  {v.recommended && <span className="adk-badge adk-badge-accent">Recommended</span>}
                  {v.deviceFrame === 'phone' && <span className="adk-badge">iOS</span>}
                  {commentCount > 0 && <span className="adk-badge adk-badge-warn">{commentCount} 批注</span>}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <button
                    type="button"
                    className={`adk-btn adk-btn-sm ${isSelected ? 'adk-btn-primary' : ''}`}
                    onClick={() => void onCommitEdit({ kind: 'artboard_select', variantId: v.id })}
                  >
                    {isSelected ? (
                      <>
                        <IconCheck size={12} />
                        已选
                      </>
                    ) : (
                      '选择方案'
                    )}
                  </button>
                  <button
                    type="button"
                    className="adk-btn adk-btn-ghost adk-btn-icon adk-btn-sm"
                    title={isExpanded ? '恢复网格视图' : '放大查看'}
                    onClick={() => setExpandedVariantId(isExpanded ? null : v.id)}
                  >
                    <IconExpand size={12} />
                  </button>
                </div>
              </div>

              {v.summary && (
                <div
                  style={{
                    padding: '7px 12px',
                    fontSize: 12,
                    color: 'var(--adk-ink-2)',
                    borderBottom: '1px solid var(--adk-border)',
                    background: 'var(--adk-surface-2)',
                  }}
                >
                  {v.summary}
                </div>
              )}

              <div
                style={{
                  padding: v.deviceFrame === 'phone' ? 18 : 0,
                  display: 'flex',
                  justifyContent: 'center',
                  background: v.deviceFrame === 'phone' ? 'var(--adk-surface-subtle)' : '#ffffff',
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
                    height:
                      v.deviceFrame === 'phone'
                        ? 560
                        : isExpanded
                          ? Math.min(Math.max(v.h, 460), 740)
                          : Math.min(Math.max(v.h, 320), 580),
                    border: v.deviceFrame === 'phone' ? '8px solid #27272a' : '0',
                    borderRadius: v.deviceFrame === 'phone' ? 32 : 0,
                    background: '#ffffff',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="adk-floating-dock-wrap">
        <div className="adk-floating-dock adk-tabular">
          <span style={{ fontWeight: 600 }}>
            {payload.variants.find((v) => v.id === payload.selectedVariantId)?.title ?? '未选择方案'}
          </span>
          <span style={{ color: 'var(--adk-muted)' }}>·</span>
          <span style={{ color: chosenCount > 0 ? 'var(--adk-accent)' : 'var(--adk-muted)', fontWeight: 500 }}>
            {chosenCount} / 1 chosen
          </span>
          {payload.variants.some((v) => v.recommended) && (
            <button
              type="button"
              className="adk-btn adk-btn-sm"
              style={{ borderRadius: 999, padding: '2px 10px' }}
              onClick={() => {
                const rec = payload.variants.find((v) => v.recommended);
                if (rec) void onCommitEdit({ kind: 'artboard_select', variantId: rec.id });
              }}
            >
              按推荐
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
