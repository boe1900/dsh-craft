import React, { useEffect, useRef, useState } from 'react';
import { injectIframeBridge } from '../../shared/iframe-bridge.js';
import type { UserEditOperation } from '../../shared/protocol.js';
import type {
  ArtboardGroup,
  ArtboardPayload,
  Artifact,
  CommentAnchor,
  DiagnosticItem,
} from '../../shared/schema.js';
import { IconCheck, IconDownload, IconExpand, IconPin } from './CraftIcons.js';

interface ArtboardViewProps {
  artifact: Artifact;
  payload: ArtboardPayload;
  pinMode: boolean;
  onTogglePinMode: () => void;
  onSubmitRound: () => Promise<void>;
  submitting: boolean;
  onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
  onRequestComment: (anchor: CommentAnchor) => void;
  onReportDiagnostics: (issues: DiagnosticItem[]) => Promise<void>;
}

export const ArtboardView: React.FC<ArtboardViewProps> = ({
  artifact,
  payload,
  pinMode,
  onTogglePinMode,
  onSubmitRound,
  submitting,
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
  const [showToolbarMenu, setShowToolbarMenu] = useState(false);
  const [tweakProp, setTweakProp] = useState('color');
  const [tweakVal, setTweakVal] = useState('');
  const [handMode, setHandMode] = useState(false);
  const dragRef = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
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
      if (!msg || msg.source !== 'dsh-craft-iframe' || !msg.variantId ||
        e.source !== iframeRefs.current.get(msg.variantId)?.contentWindow) return;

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
  const pageNotes = (payload.notes ?? []).filter(
    (n) => (!activePage || !n.page || n.page === activePage) && n.kind !== 'condition',
  );
  const pageConditions = [
    ...payload.conditions,
    ...(payload.notes ?? [])
      .filter((n) => n.kind === 'condition' && (!activePage || !n.page || n.page === activePage))
      .map((n) => ({ id: n.id, text: n.text, x: n.x, y: n.y })),
  ];
  const pageNodeIds = new Set([
    ...pageVariants.map((v) => v.id),
    ...pageConditions.map((c) => c.id),
  ]);
  const pageEdges = payload.edges.filter(
    (e) => pageNodeIds.has(e.from) || pageNodeIds.has(e.to),
  );
  const isFlowCanvas = !expandedVariantId && pageEdges.length > 0 && pageVariants.length > 0;
  const chooseGroups = payload.groups.filter((group) => group.mode === 'choose');
  const hadLegacyChoice = chooseGroups.length === 0 && payload.variants.some((variant) =>
    !payload.groups.some((group) => group.variantIds.includes(variant.id)));
  const choiceCount = chooseGroups.length || Number(hadLegacyChoice);
  const chosenCount = chooseGroups.length
    ? chooseGroups.filter((group) => group.selectedVariantId ||
        group.variantIds.includes(payload.selectedVariantId ?? '')).length
    : Number(Boolean(payload.selectedVariantId && hadLegacyChoice));

  const groupedVariantIds = new Set(payload.groups.flatMap((g) => g.variantIds));
  const activeGroups = payload.groups
    .map((g) => ({
      group: g,
      variants: visibleVariants.filter((v) => g.variantIds.includes(v.id)),
    }))
    .filter((entry) => entry.variants.length > 0);
  const ungroupedVariants = visibleVariants.filter((v) => !groupedVariantIds.has(v.id));

  const renderVariantItem = (v: (typeof visibleVariants)[number], group?: ArtboardGroup) => {
    const isChoice = !group || group.mode === 'choose';
    const isSelected = isChoice && (group?.selectedVariantId ?? payload.selectedVariantId) === v.id;
    const recommended = v.recommended || group?.recommendedVariantId === v.id;
    const canChoose = isChoice && payload.roundStatus === 'draft';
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
      <div key={v.id} className="adk-variant-outer">
        {/* Artideck clean radio header row OUTSIDE & ABOVE card */}
        <div className="adk-variant-radio-bar">
          <div className="adk-variant-title">
            {isChoice && (
              <button
                type="button"
                className="adk-variant-choice"
                aria-label={`选择 ${v.title}`}
                aria-pressed={isSelected}
                disabled={!canChoose}
                onClick={() => void onCommitEdit({ kind: 'artboard_select', variantId: v.id, groupId: group?.id })}
              >
                <span className="adk-radio-dot" data-checked={isSelected} />
              </button>
            )}
            <strong
              style={{
                fontSize: 13,
                fontWeight: 600,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {v.title}
            </strong>
            {recommended && <span className="adk-badge adk-badge-accent">推荐</span>}
            {commentCount > 0 && <span className="adk-badge adk-badge-warn">{commentCount} 批注</span>}
          </div>

          <button
            type="button"
            className="adk-btn adk-btn-ghost adk-btn-icon adk-btn-sm"
            title={isExpanded ? '恢复网格视图' : '放大查看'}
            onClick={() => setExpandedVariantId(isExpanded ? null : v.id)}
          >
            <IconExpand size={12} />
          </button>
        </div>

        <div className="adk-variant-card" data-selected={isSelected}>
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

          <div className="adk-artboard-preview" data-device={v.deviceFrame} style={{ maxWidth: v.w }}>

            <iframe
              ref={(el) => {
                if (el) iframeRefs.current.set(v.id, el);
                else iframeRefs.current.delete(v.id);
              }}
              title={v.title}
              sandbox="allow-scripts"
              srcDoc={wrappedHtml}
              style={{ width: v.w, height: v.h, zoom: `min(1, calc(100cqw / ${v.w}px))` }}
              onLoad={(event) => event.currentTarget.contentWindow?.postMessage(
                { target: 'dsh-craft-iframe', type: 'SET_INSPECT_MODE', enabled: pinMode }, '*',
              )}
            />
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className="adk-scroll-area adk-artboard-workspace"
      data-hand={handMode}
      onPointerDown={(event) => {
        if (!handMode || event.button !== 0 || event.target instanceof Element &&
          event.target.closest('button,select,input,.adk-artboard-float-bar')) return;
        const canvas = event.currentTarget;
        dragRef.current = { x: event.clientX, y: event.clientY, left: canvas.scrollLeft, top: canvas.scrollTop };
        canvas.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        const drag = dragRef.current;
        if (!drag) return;
        event.currentTarget.scrollLeft = drag.left + drag.x - event.clientX;
        event.currentTarget.scrollTop = drag.top + drag.y - event.clientY;
      }}
      onLostPointerCapture={() => { dragRef.current = null; }}
    >
      {/* Artideck Floating Top Frosted Pill Bar */}
      <div className="adk-artboard-float-bar-wrap">
        <div className="adk-artboard-float-bar" style={{ position: 'relative' }}>
          {payload.pages && payload.pages.length > 0 && (
            <select
              className="adk-tool-select"
              aria-label="画板页面"
              value={activePage}
              onChange={(event) => {
                setExpandedVariantId(null);
                setPickedElement(null);
                void onCommitEdit({ kind: 'artboard_select_page', pageId: event.target.value });
              }}
            >
              {payload.pages.map((page) => <option key={page.id} value={page.id}>{page.name}</option>)}
            </select>
          )}

          <span className="adk-tool-sep" />
          <button type="button" className="adk-tool-btn" aria-pressed={!handMode && !pinMode} data-active={!handMode && !pinMode} onClick={() => {
            setHandMode(false);
            if (pinMode) onTogglePinMode();
          }}>选择</button>
          <button type="button" className="adk-tool-btn" aria-pressed={handMode} data-active={handMode} onClick={() => {
            setHandMode(true);
            if (pinMode) onTogglePinMode();
          }}>抓手</button>
          <button type="button" className="adk-tool-btn" title="画板评论" aria-pressed={pinMode} data-active={pinMode} onClick={() => {
            setHandMode(false);
            onTogglePinMode();
          }}><IconPin size={14} /></button>

          {payload.roundStatus === 'submitted' && (
            <button
              type="button"
              className="adk-btn adk-btn-sm"
              onClick={() => void onCommitEdit({ kind: 'artboard_withdraw' })}
            >
              撤回重选
            </button>
          )}

          <button
            type="button"
            className="adk-btn adk-btn-ghost adk-btn-icon adk-btn-sm"
            title="导出与令牌信息"
            onClick={() => setShowToolbarMenu((v) => !v)}
          >
            ···
          </button>

          {showToolbarMenu && (
            <div
              className="adk-doc-card"
              style={{
                position: 'absolute',
                top: 38,
                right: 0,
                zIndex: 45,
                padding: 4,
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
                minWidth: 164,
              }}
            >
              <button
                type="button"
                className="adk-btn adk-btn-ghost adk-btn-sm"
                style={{ justifyContent: 'flex-start' }}
                onClick={() => {
                  setShowToolbarMenu(false);
                  const { kind: _k, ...canvas } = payload;
                  const blob = new Blob([JSON.stringify(canvas, null, 2)], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${artifact.title || 'canvas'}.json`;
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(url), 500);
                }}
              >
                <IconDownload size={12} />
                导出 canvas.json
              </button>
              {payload.sharedTokensCss && (
                <div style={{ padding: '4px 8px', fontSize: 11, color: 'var(--adk-muted)' }}>
                  已挂载 tokens.css 共享变量
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {payload.prompt && (
        <div style={{ fontSize: 13, color: 'var(--adk-ink-2)', lineHeight: 1.5, padding: '0 2px' }}>
          {payload.prompt}
        </div>
      )}

      {pageNotes.length > 0 && (
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {pageNotes.map((n) =>
            n.kind === 'title' ? (
              <div key={n.id} style={{ flex: '1 1 100%', padding: '2px 2px 4px' }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--adk-ink)' }}>{n.text}</div>
                {n.description && (
                  <div style={{ fontSize: 12.5, color: 'var(--adk-muted)', marginTop: 3 }}>
                    {n.description}
                  </div>
                )}
              </div>
            ) : (
              <div
                key={n.id}
                style={{
                  flex: '0 1 320px',
                  padding: '9px 12px',
                  borderRadius: 9,
                  border: '1px solid rgba(217, 119, 6, 0.25)',
                  background: n.color || '#fef3c7',
                  color: '#451a03',
                  fontSize: 12,
                  lineHeight: 1.5,
                  boxShadow: 'var(--adk-shadow-sm)',
                }}
              >
                <div style={{ fontWeight: 600 }}>{n.text}</div>
                {n.description && (
                  <div style={{ fontSize: 11.5, opacity: 0.85, marginTop: 3 }}>{n.description}</div>
                )}
              </div>
            ),
          )}
        </div>
      )}

      {pageEdges.length > 0 && (
        <div className="adk-note-callout" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <strong style={{ fontSize: 11.5, textTransform: 'uppercase', letterSpacing: '0.06em', opacity: 0.75 }}>
            Flow
          </strong>
          {pageEdges.map((e, i) => (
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

      {isFlowCanvas ? (
        (() => {
          const FLOW_SCALE = 0.52;
          const NODE_W_DEFAULT = 300;
          const NODE_H_DEFAULT = 190;
          const COND_W = 200;
          const COND_H = 56;
          type NodeBox = {
            id: string;
            kind: 'variant' | 'condition';
            x: number;
            y: number;
            w: number;
            h: number;
            title: string;
            html?: string;
            variant?: (typeof visibleVariants)[number];
          };

          const boxes = new Map<string, NodeBox>();
          visibleVariants.forEach((v, idx) => {
            const sx = v.x !== undefined ? v.x * FLOW_SCALE : 32 + idx * 360;
            const sy = v.y !== undefined ? v.y * FLOW_SCALE : 40;
            const sw = Math.min(Math.max(Math.round((v.w || 640) * FLOW_SCALE), 260), 380);
            const sh = Math.min(Math.max(Math.round((v.h || 400) * FLOW_SCALE), 170), 260);
            boxes.set(v.id, {
              id: v.id,
              kind: 'variant',
              x: sx,
              y: sy,
              w: sw,
              h: sh,
              title: v.title,
              html: v.html,
              variant: v,
            });
          });
          pageConditions.forEach((c, idx) => {
            const sx = c.x !== undefined ? c.x * FLOW_SCALE : 32 + idx * 240;
            const sy = c.y !== undefined ? c.y * FLOW_SCALE : 90;
            boxes.set(c.id, {
              id: c.id,
              kind: 'condition',
              x: sx,
              y: sy,
              w: COND_W,
              h: COND_H,
              title: c.text,
            });
          });

          const allBoxes = [...boxes.values()];
          const minX = Math.min(0, ...allBoxes.map((b) => b.x)) - 24;
          const minY = Math.min(0, ...allBoxes.map((b) => b.y)) - 24;
          const maxX = Math.max(820, ...allBoxes.map((b) => b.x + b.w)) + 48;
          const maxY = Math.max(440, ...allBoxes.map((b) => b.y + b.h)) + 48;
          const canvasW = maxX - minX;
          const canvasH = maxY - minY;

          return (
            <div className="adk-flow-stage adk-dot-canvas" style={{ padding: 16 }}>
              <div style={{ position: 'relative', width: canvasW, height: canvasH, margin: '0 auto' }}>
                <svg
                  width={canvasW}
                  height={canvasH}
                  style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
                >
                  <defs>
                    <marker id="adk-flow-arrow" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto">
                      <path d="M0,1 L8,4.5 L0,8 Z" fill="var(--adk-accent)" />
                    </marker>
                  </defs>
                  {pageEdges.map((edge, eIdx) => {
                    const fromBox = boxes.get(edge.from);
                    const toBox = boxes.get(edge.to);
                    if (!fromBox || !toBox) return null;
                    const x1 = fromBox.x - minX + fromBox.w;
                    const y1 = fromBox.y - minY + fromBox.h / 2;
                    const x2 = toBox.x - minX;
                    const y2 = toBox.y - minY + toBox.h / 2;
                    const dx = Math.max(40, Math.abs(x2 - x1) * 0.45);
                    const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
                    const midX = (x1 + x2) / 2;
                    const midY = (y1 + y2) / 2;
                    return (
                      <g key={edge.id || eIdx}>
                        <path
                          d={d}
                          fill="none"
                          stroke="var(--adk-accent)"
                          strokeWidth={1.8}
                          markerEnd="url(#adk-flow-arrow)"
                        />
                        {edge.label && (
                          <g transform={`translate(${midX}, ${midY})`}>
                            <rect
                              x={-Math.min(120, edge.label.length * 6 + 12)}
                              y={-11}
                              width={Math.min(240, edge.label.length * 12 + 24)}
                              height={22}
                              rx={11}
                              fill="var(--adk-surface)"
                              stroke="var(--adk-border-strong)"
                            />
                            <text
                              textAnchor="middle"
                              dominantBaseline="central"
                              fontSize={11}
                              fontWeight={500}
                              fill="var(--adk-ink)"
                            >
                              {edge.label}
                            </text>
                          </g>
                        )}
                      </g>
                    );
                  })}
                </svg>

                {allBoxes.map((box) => {
                  if (box.kind === 'condition') {
                    return (
                      <div
                        key={box.id}
                        style={{
                          position: 'absolute',
                          left: box.x - minX,
                          top: box.y - minY,
                          width: box.w,
                          minHeight: box.h,
                          padding: '10px 14px',
                          borderRadius: 999,
                          border: '1.5px solid #d97706',
                          background: '#fef3c7',
                          color: '#78350f',
                          fontSize: 12,
                          fontWeight: 600,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          textAlign: 'center',
                          boxShadow: '0 6px 18px rgba(0,0,0,0.08)',
                        }}
                      >
                        ◆ {box.title}
                      </div>
                    );
                  }
                  const v = box.variant!;
                  const wrappedHtml = injectIframeBridge(v.html, {
                    variantId: v.id,
                    props: v.props,
                    sharedTokensCss: payload.sharedTokensCss,
                  });
                  return (
                    <div
                      key={box.id}
                      className="adk-variant-card"
                      style={{
                        position: 'absolute',
                        left: box.x - minX,
                        top: box.y - minY,
                        width: box.w,
                      }}
                    >
                      <div className="adk-variant-head" style={{ padding: '6px 10px' }}>
                        <strong style={{ fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {v.title}
                        </strong>
                        <button
                          type="button"
                          className="adk-btn adk-btn-ghost adk-btn-icon adk-btn-sm"
                          onClick={() => setExpandedVariantId(v.id)}
                          title="放大查看"
                        >
                          <IconExpand size={11} />
                        </button>
                      </div>
                      <iframe
                        title={v.title}
                        sandbox="allow-scripts"
                        srcDoc={wrappedHtml}
                        style={{
                          width: v.w || NODE_W_DEFAULT * 2,
                          height: v.h || NODE_H_DEFAULT * 2,
                          transform: `scale(${box.w / (v.w || NODE_W_DEFAULT * 2)})`,
                          transformOrigin: 'top left',
                          border: 0,
                          background: '#fff',
                          pointerEvents: 'none',
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()
      ) : (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {activeGroups.map(({ group, variants }) => (
          <section key={group.id} className="adk-artboard-group">
            <div className="adk-artboard-group-head">
              <span className="adk-badge adk-badge-dark">{group.id}</span>
              <strong style={{ fontSize: 14, color: 'var(--adk-ink)' }}>{group.title}</strong>
              {group.mode === 'choose' && group.recommendedVariantId && payload.roundStatus === 'draft' && (
                <button
                  type="button"
                  className="adk-btn adk-btn-ghost adk-btn-sm"
                  onClick={() => {
                    const variantId = group.recommendedVariantId;
                    if (variantId) void onCommitEdit({ kind: 'artboard_select', variantId, groupId: group.id });
                  }}
                >按推荐</button>
              )}
              {group.verdict && (
                <span className={`adk-badge ${group.verdict === 'pass' ? 'adk-badge-ok' : group.verdict === 'reject' ? 'adk-badge-warn' : ''}`}>
                  {group.verdict}
                </span>
              )}
            </div>
            <div
              className="adk-artboard-grid"
              style={expandedVariantId ? { gridTemplateColumns: '1fr' } : undefined}
            >
              {variants.map((variant) => renderVariantItem(variant, group))}
            </div>
          </section>
        ))}

        {ungroupedVariants.length > 0 && (
          <div
            className="adk-artboard-grid"
            style={expandedVariantId ? { gridTemplateColumns: '1fr' } : undefined}
          >
            {ungroupedVariants.map((variant) => renderVariantItem(variant))}
          </div>
        )}
      </div>
      )}

        <div className="adk-floating-dock-wrap">
          <div className="adk-floating-dock adk-tabular">
            <span>{artifact.title}</span>
            {choiceCount > 0 && <span>已选 {chosenCount}/{choiceCount}</span>}
            {payload.roundStatus === 'submitted' ? (
              <span>已提交</span>
            ) : (
              <button
                type="button"
                className="adk-btn adk-btn-primary adk-btn-sm"
                disabled={submitting}
                onClick={() => void onSubmitRound()}
              >
                {submitting ? '提交中…' : '提交'}
              </button>
            )}
          </div>
        </div>
    </div>
  );
};
