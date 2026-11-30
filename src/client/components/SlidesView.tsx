import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { UserEditOperation } from '../../shared/protocol.js';
import type {
  Artifact,
  CommentAnchor,
  DiagnosticItem,
  Slide,
  SlideBlock,
  SlideBlockStyle,
  SlidesPayload,
} from '../../shared/schema.js';
import { exportSlidesToPdf } from '../utils/exportPdf.js';
import { exportSlidesToPptx } from '../utils/exportPptx.js';
import { PresenterView, SlideStaticStage } from './PresenterView.js';

interface SlidesViewProps {
  artifact: Artifact;
  payload: SlidesPayload;
  pinMode: boolean;
  selectedSlideId: string | null;
  selectedBlockId: string | null;
  onSelectSlide: (slideId: string) => void;
  onSelectBlock: (blockId: string | null) => void;
  onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
  onRequestComment: (anchor: CommentAnchor) => void;
  onReportDiagnostics: (issues: DiagnosticItem[]) => Promise<void>;
}

export const SlidesView: React.FC<SlidesViewProps> = ({
  artifact,
  payload,
  pinMode,
  selectedSlideId,
  selectedBlockId,
  onSelectSlide,
  onSelectBlock,
  onCommitEdit,
  onRequestComment,
  onReportDiagnostics,
}) => {
  const [viewMode, setViewMode] = useState<'editor' | 'grid'>('editor');
  const [presenterMode, setPresenterMode] = useState<'off' | 'presenter' | 'audience'>('off');
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [scale, setScale] = useState(0.65);
  const [overflowSlides, setOverflowSlides] = useState<Set<string>>(new Set());

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    blockId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const activeSlide: Slide = useMemo(
    () =>
      payload.slides.find((s) => s.slideId === selectedSlideId) ??
      payload.slides[0]!,
    [payload.slides, selectedSlideId],
  );

  useEffect(() => {
    setNotesDraft(activeSlide.notes);
    setEditingBlockId(null);
  }, [activeSlide.slideId, activeSlide.notes]);

  // Measure available stage space and scale 1280x720 canvas cleanly.
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      const nextScale = Math.min(
        Math.max((rect.width - 36) / 1280, 0.2),
        Math.max((rect.height - 36) / 720, 0.2),
        1.1,
      );
      setScale(Number.isFinite(nextScale) ? nextScale : 0.65);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewMode]);

  // Real-time 1280x720 overflow measurement reported back to host diagnostics.
  useEffect(() => {
    const el = canvasRef.current;
    if (!el || activeSlide.hidden) return;
    const overflow =
      el.scrollHeight > el.clientHeight + 4 || el.scrollWidth > el.clientWidth + 4;
    setOverflowSlides((prev) => {
      const next = new Set(prev);
      if (overflow) next.add(activeSlide.slideId);
      else next.delete(activeSlide.slideId);
      return next;
    });

    const issues: DiagnosticItem[] = [];
    if (overflow) {
      issues.push({
        code: 'W_SLIDE_OVERFLOW',
        severity: 'warning',
        source: 'browser',
        location: activeSlide.slideId,
        message: `Slide "${activeSlide.slideId}" overflows 1280×720 canvas (${el.scrollWidth}×${el.scrollHeight}).`,
      });
    }
    if (artifact.diagnostics.browserCheckedRev < artifact.rev) {
      void onReportDiagnostics(issues);
    }
  }, [activeSlide, artifact.rev, artifact.diagnostics.browserCheckedRev, onReportDiagnostics]);

  const isDark =
    payload.theme === 'dark' ||
    (payload.theme === 'auto' &&
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches);

  const openDualPresenter = () => {
    setPresenterMode('presenter');
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('artideck-audience', artifact.id);
      url.searchParams.set('sessionId', artifact.sessionId);
      window.open(url.toString(), `adk-audience-${artifact.id}`, 'width=1280,height=760');
    }
  };

  const commitBlockText = async (block: SlideBlock, text: string) => {
    setEditingBlockId(null);
    if (block.type === 'bullets') {
      const nextItems = text
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      await onCommitEdit({
        kind: 'slides_block_edit',
        slideId: activeSlide.slideId,
        blockId: block.blockId,
        patch: { items: nextItems, content: nextItems.join('\n') },
      });
    } else {
      await onCommitEdit({
        kind: 'slides_block_edit',
        slideId: activeSlide.slideId,
        blockId: block.blockId,
        patch: { content: text },
      });
    }
  };

  const moveSlideOrder = async (fromIdx: number, delta: -1 | 1) => {
    const targetIdx = fromIdx + delta;
    if (targetIdx < 0 || targetIdx >= payload.slides.length) return;
    const ids = payload.slides.map((s) => s.slideId);
    const [item] = ids.splice(fromIdx, 1);
    ids.splice(targetIdx, 0, item!);
    await onCommitEdit({ kind: 'slides_reorder', slideIds: ids });
  };

  const renderBlockContent = (block: SlideBlock) => {
    if (editingBlockId === block.blockId) {
      return (
        <textarea
          value={draftText}
          autoFocus
          onChange={(e) => setDraftText(e.target.value)}
          onBlur={() => void commitBlockText(block, draftText)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setEditingBlockId(null);
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              void commitBlockText(block, draftText);
            }
          }}
          style={{
            width: '100%',
            minHeight: 80,
            font: 'inherit',
            color: 'inherit',
            background: 'rgba(49,134,255,0.12)',
            border: '1px solid #3186ff',
            borderRadius: 6,
            padding: 8,
          }}
        />
      );
    }

    if (block.type === 'title') {
      return <h1 style={{ margin: 0, fontSize: block.style?.size ?? 44 }}>{block.content}</h1>;
    }
    if (block.type === 'subtitle') {
      return (
        <p style={{ margin: 0, fontSize: block.style?.size ?? 24, opacity: 0.8 }}>
          {block.content}
        </p>
      );
    }
    if (block.type === 'label') {
      return (
        <div style={{ fontSize: 14, textTransform: 'uppercase', letterSpacing: 1.5, opacity: 0.7 }}>
          {block.content}
        </div>
      );
    }
    if (block.type === 'bullets' && block.items) {
      return (
        <ul style={{ margin: 0, paddingLeft: 26, fontSize: block.style?.size ?? 22, lineHeight: 1.55 }}>
          {block.items.map((it, i) => (
            <li key={i}>{it}</li>
          ))}
        </ul>
      );
    }
    if (block.type === 'code' || block.type === 'magic_move') {
      const code =
        block.type === 'magic_move' && block.magicSteps?.length
          ? block.magicSteps[block.magicSteps.length - 1]
          : block.content;
      return (
        <pre
          style={{
            margin: 0,
            padding: 18,
            borderRadius: 10,
            background: isDark ? '#0b0e14' : '#eef2f6',
            fontSize: 16,
            overflow: 'auto',
          }}
        >
          <code>{code}</code>
        </pre>
      );
    }
    if (block.type === 'metric' || block.type === 'callout') {
      return (
        <div
          style={{
            padding: 18,
            borderRadius: 10,
            borderLeft: `4px solid ${payload.accentColor}`,
            background: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
            fontSize: block.style?.size ?? 22,
          }}
        >
          {block.content}
        </div>
      );
    }
    return (
      <div style={{ fontSize: block.style?.size ?? 21, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
        {block.content}
      </div>
    );
  };

  return (
    <div className="adk-slides-shell">
      <div className="adk-slides-toolbar">
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <button
            type="button"
            className={`adk-btn ${viewMode === 'editor' ? 'adk-btn-primary' : ''}`}
            onClick={() => setViewMode('editor')}
          >
            单页编辑
          </button>
          <button
            type="button"
            className={`adk-btn ${viewMode === 'grid' ? 'adk-btn-primary' : ''}`}
            onClick={() => setViewMode('grid')}
          >
            分组大纲 ({payload.slides.length})
          </button>
          {overflowSlides.has(activeSlide.slideId) && (
            <span className="adk-badge adk-badge-warn">当前页内容溢出 1280×720</span>
          )}
          {activeSlide.free && <span className="adk-badge">自由坐标模式 (free)</span>}
        </div>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="adk-btn"
            onClick={() =>
              void onCommitEdit({
                kind: 'slides_edit',
                slideId: activeSlide.slideId,
                patch: { hidden: !activeSlide.hidden },
              })
            }
          >
            {activeSlide.hidden ? '取消隐藏页' : '隐藏此页'}
          </button>
          <button
            type="button"
            className="adk-btn"
            onClick={() => setPresenterMode('audience')}
          >
            全屏放映
          </button>
          <button type="button" className="adk-btn" onClick={openDualPresenter}>
            双屏演讲者模式
          </button>
          <button
            type="button"
            className="adk-btn adk-btn-primary"
            onClick={() => void exportSlidesToPptx(artifact.title, payload)}
          >
            导出 .pptx
          </button>
          <button
            type="button"
            className="adk-btn"
            onClick={() => exportSlidesToPdf(artifact.title, payload)}
          >
            导出 PDF
          </button>
        </div>
      </div>

      {viewMode === 'grid' ? (
        <div className="adk-scroll-area">
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
              gap: 14,
            }}
          >
            {payload.slides.map((s, idx) => (
              <div
                key={s.slideId}
                className="adk-slide-thumb"
                data-active={s.slideId === activeSlide.slideId}
                data-hidden={s.hidden}
                onClick={() => {
                  onSelectSlide(s.slideId);
                  setViewMode('editor');
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                  <strong>
                    #{idx + 1} · {s.title || s.slideId}
                  </strong>
                  <span>{s.layout}</span>
                </div>
                <div style={{ height: 145, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <div style={{ transform: 'scale(0.19)' }}>
                    <SlideStaticStage slide={s} payload={payload} stepIndex={99} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="adk-slides-workspace">
          <div className="adk-slides-rail">
            {payload.slides.map((s, idx) => (
              <div
                key={s.slideId}
                className="adk-slide-thumb"
                data-active={s.slideId === activeSlide.slideId}
                data-hidden={s.hidden}
                onClick={() => onSelectSlide(s.slideId)}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11 }}>
                  <span>
                    {idx + 1}. {s.slideId}
                  </span>
                  <div style={{ display: 'flex', gap: 2 }}>
                    <button
                      type="button"
                      className="adk-btn"
                      style={{ padding: '1px 4px', fontSize: 10 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        void moveSlideOrder(idx, -1);
                      }}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="adk-btn"
                      style={{ padding: '1px 4px', fontSize: 10 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        void moveSlideOrder(idx, 1);
                      }}
                    >
                      ↓
                    </button>
                  </div>
                </div>
                <div style={{ fontSize: 11, opacity: 0.78, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {s.blocks[0]?.content ?? s.layout}
                </div>
                {overflowSlides.has(s.slideId) && (
                  <span className="adk-badge adk-badge-warn" style={{ fontSize: 10 }}>
                    溢出
                  </span>
                )}
              </div>
            ))}
          </div>

          <div className="adk-stage-wrap">
            <div
              ref={viewportRef}
              className="adk-stage-viewport"
              onMouseMove={(e) => {
                if (!dragRef.current) return;
                const dx = (e.clientX - dragRef.current.startX) / scale;
                const dy = (e.clientY - dragRef.current.startY) / scale;
                const el = document.getElementById(`adk-blk-${dragRef.current.blockId}`);
                if (el) {
                  el.style.left = `${Math.max(0, Math.round(dragRef.current.origX + dx))}px`;
                  el.style.top = `${Math.max(0, Math.round(dragRef.current.origY + dy))}px`;
                }
              }}
              onMouseUp={(e) => {
                if (!dragRef.current) return;
                const d = dragRef.current;
                dragRef.current = null;
                const dx = (e.clientX - d.startX) / scale;
                const dy = (e.clientY - d.startY) / scale;
                if (Math.abs(dx) < 3 && Math.abs(dy) < 3) return;
                const nextX = Math.max(0, Math.min(1200, Math.round(d.origX + dx)));
                const nextY = Math.max(0, Math.min(680, Math.round(d.origY + dy)));
                void onCommitEdit({
                  kind: 'slides_edit',
                  slideId: activeSlide.slideId,
                  patch: { free: true },
                }).then(() =>
                  onCommitEdit({
                    kind: 'slides_block_edit',
                    slideId: activeSlide.slideId,
                    blockId: d.blockId,
                    patch: { style: { x: nextX, y: nextY, w: 560 } satisfies Partial<SlideBlockStyle> },
                  }),
                );
              }}
            >
              <div
                ref={canvasRef}
                className="adk-slide-canvas"
                data-theme={isDark ? 'dark' : 'light'}
                style={{
                  transform: `scale(${scale * (activeSlide.zoom ?? 1)})`,
                  cursor: pinMode ? 'crosshair' : 'default',
                }}
                onClick={(e) => {
                  if (!pinMode) {
                    onSelectBlock(null);
                    return;
                  }
                  const rect = e.currentTarget.getBoundingClientRect();
                  onRequestComment({
                    kind: 'slide_block',
                    slideId: activeSlide.slideId,
                    blockIds: selectedBlockId ? [selectedBlockId] : [],
                    xRatio: Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1),
                    yRatio: Math.min(Math.max((e.clientY - rect.top) / rect.height, 0), 1),
                  });
                }}
              >
                {activeSlide.blocks.map((block, bIdx) => {
                  const selected = selectedBlockId === block.blockId;
                  const blockPins = artifact.comments.filter(
                    (c) =>
                      c.status === 'open' &&
                      c.anchor.kind === 'slide_block' &&
                      c.anchor.slideId === activeSlide.slideId &&
                      c.anchor.blockIds.includes(block.blockId),
                  );
                  const st = block.style ?? {};
                  return (
                    <div
                      key={block.blockId}
                      id={`adk-blk-${block.blockId}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectBlock(block.blockId);
                        if (pinMode) {
                          onRequestComment({
                            kind: 'slide_block',
                            slideId: activeSlide.slideId,
                            blockIds: [block.blockId],
                            quote: block.content.slice(0, 120),
                          });
                        }
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        if (pinMode) return;
                        setEditingBlockId(block.blockId);
                        setDraftText(
                          block.type === 'bullets' && block.items
                            ? block.items.join('\n')
                            : block.content,
                        );
                      }}
                      onMouseDown={(e) => {
                        if (pinMode || editingBlockId === block.blockId) return;
                        dragRef.current = {
                          blockId: block.blockId,
                          startX: e.clientX,
                          startY: e.clientY,
                          origX: st.x ?? 72,
                          origY: st.y ?? 64 + bIdx * 96,
                        };
                      }}
                      style={{
                        position: activeSlide.free && st.x !== undefined ? 'absolute' : 'relative',
                        left: activeSlide.free ? st.x : undefined,
                        top: activeSlide.free ? st.y : undefined,
                        width:
                          activeSlide.free && st.w
                            ? st.w === 'fill'
                              ? 1208 - (st.x ?? 72)
                              : st.w
                            : undefined,
                        outline: selected ? '2px solid #3186ff' : '1px dashed transparent',
                        borderRadius: st.radius ?? 6,
                        padding: st.pad ?? 4,
                        opacity: st.opacity !== undefined ? st.opacity / 100 : undefined,
                        textAlign: st.align,
                        fontWeight: st.weight,
                        lineHeight: st.leading,
                        letterSpacing: st.tracking ? `${st.tracking}px` : undefined,
                        border: st.border ? `1px ${st.border} currentColor` : undefined,
                      }}
                    >
                      {renderBlockContent(block)}
                      {blockPins.length > 0 && (
                        <span
                          className="adk-badge"
                          style={{ position: 'absolute', top: -10, right: -6 }}
                        >
                          {blockPins.length} 条批注
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="adk-slide-notes">
              <div style={{ fontSize: 11, opacity: 0.7 }}>演讲者备注 (Speaker Notes · 失焦自动保存)</div>
              <textarea
                className="adk-notes-textarea"
                value={notesDraft}
                placeholder="输入演讲者提词备注..."
                onChange={(e) => setNotesDraft(e.target.value)}
                onBlur={() => {
                  if (notesDraft !== activeSlide.notes) {
                    void onCommitEdit({
                      kind: 'slides_edit',
                      slideId: activeSlide.slideId,
                      patch: { notes: notesDraft },
                    });
                  }
                }}
              />
            </div>
          </div>
        </div>
      )}

      {presenterMode !== 'off' && (
        <PresenterView
          artifactId={artifact.id}
          title={artifact.title}
          payload={payload}
          role={presenterMode}
          initialSlideIndex={Math.max(
            0,
            payload.slides
              .filter((s) => !s.hidden)
              .findIndex((s) => s.slideId === activeSlide.slideId),
          )}
          onClose={() => setPresenterMode('off')}
        />
      )}
    </div>
  );
};
