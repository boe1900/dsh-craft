import React, { useEffect, useMemo, useRef, useState } from 'react';
import { serializeSlidesToXml } from '../../shared/deck-xml.js';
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
import { exportSlidePages } from '../utils/exportPdf.js';
import { exportSlidesToPptx } from '../utils/exportPptx.js';
import {
  IconChevronLeft,
  IconChevronRight,
  IconDocument,
  IconComment,
  IconPointer,
  IconTextBox,
  IconSliders,
  IconDownload,
  IconEyeOff,
  IconGrid,
  IconPlay,
  IconSlides,
} from './CraftIcons.js';
import { openAudienceWindow, PresenterView } from './PresenterView.js';
import { SlideFilmstrip } from './SlideFilmstrip.js';
import { getSlideHeight, getSlideMaxSteps, SLIDE_WIDTH, SlideStaticStage } from './SlideStage.js';

interface SlidesViewProps {
  artifact: Artifact;
  payload: SlidesPayload;
  onEnterPlayback: () => void;
  onToggleAdjustments: () => void;
  autoWhiteboards?: Record<string, unknown>;
  standalone?: boolean;
  selectedSlideId: string | null;
  selectedBlockId: string | null;
  onSelectSlide: (slideId: string) => void;
  onSelectBlock: (blockId: string | null) => void;
  onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
  onRequestComment: (anchor: CommentAnchor) => void;
  onOpenComments: () => void;
  onReportDiagnostics: (issues: DiagnosticItem[]) => Promise<void>;
  onExportPptMaster: (artifactId: string, snapshot: string) => Promise<string>;
  onOpenReferencedArtifact?: (artifactId: string) => void;
}

export const SlidesView: React.FC<SlidesViewProps> = ({
  artifact,
  payload,
  onEnterPlayback,
  onToggleAdjustments,
  autoWhiteboards,
  standalone,
  selectedSlideId,
  selectedBlockId,
  onSelectSlide,
  onSelectBlock,
  onCommitEdit,
  onRequestComment,
  onOpenComments,
  onReportDiagnostics,
  onExportPptMaster,
  onOpenReferencedArtifact,
}) => {
  const [viewMode, setViewMode] = useState<'editor' | 'grid' | 'xml'>('editor');
  const currentXml = useMemo(
    () => payload.xml ?? serializeSlidesToXml(payload, artifact.title),
    [payload, artifact.title],
  );
  const [xmlDraft, setXmlDraft] = useState(currentXml);
  useEffect(() => setXmlDraft(currentXml), [currentXml]);
  const xmlInputRef = useRef<HTMLInputElement | null>(null);
  const [presenterMode, setPresenterMode] = useState<'off' | 'presenter' | 'audience'>('off');
  const [showNotes, setShowNotes] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [placePin, setPlacePin] = useState(false);
  const pptMaster = payload.pptMaster;
  const [exportingPptMaster, setExportingPptMaster] = useState(false);
  const [exportError, setExportError] = useState<string>();
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [scale, setScale] = useState(0.65);
  const [overflowSlides, setOverflowSlides] = useState<Set<string>>(new Set());

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    element: HTMLDivElement;
    blockId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    width: number;
    zoom: number;
  } | null>(null);

  const activeIndex = useMemo(() => {
    const idx = payload.slides.findIndex((s) => s.slideId === selectedSlideId);
    return idx >= 0 ? idx : 0;
  }, [payload.slides, selectedSlideId]);

  const activeSlide: Slide = payload.slides[activeIndex] ?? payload.slides[0]!;
  const stageHeight = getSlideHeight(payload);
  const openPageComments = artifact.comments.filter((comment) =>
    comment.status === 'open' && comment.anchor.kind === 'slide_block' && comment.anchor.slideId === activeSlide?.slideId,
  ).length;
  const visibleSlides = payload.slides.filter((slide) => !slide.hidden);
  const initialVisibleIndex = Math.max(0, visibleSlides.findIndex((slide) => slide.slideId === activeSlide.slideId));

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
        Math.max((rect.width - 40) / SLIDE_WIDTH, 0.05),
        Math.max((rect.height - 48) / stageHeight, 0.05),
        1.08,
      );
      setScale(Number.isFinite(nextScale) ? nextScale : 0.65);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewMode, showNotes, stageHeight, presenterMode]);

  // Keyboard slide navigation when not actively typing.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (presenterMode !== 'off' || editingBlockId) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement | null)?.isContentEditable) {
        return;
      }
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.toLowerCase() === 'g') {
        e.preventDefault();
        setViewMode((mode) => mode === 'grid' ? 'editor' : 'grid');
      } else if (e.key === 'ArrowLeft' && activeIndex > 0) {
        e.preventDefault();
        onSelectSlide(payload.slides[activeIndex - 1]!.slideId);
      } else if (e.key === 'ArrowRight' && activeIndex < payload.slides.length - 1) {
        e.preventDefault();
        onSelectSlide(payload.slides[activeIndex + 1]!.slideId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, editingBlockId, onSelectSlide, payload.slides, presenterMode]);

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
        message: `Slide "${activeSlide.slideId}" overflows ${SLIDE_WIDTH}×${stageHeight} canvas (${el.scrollWidth}×${el.scrollHeight}).`,
      });
    }
    if (artifact.diagnostics.browserCheckedRev < artifact.rev) {
      void onReportDiagnostics(issues);
    }
  }, [activeSlide, artifact.rev, artifact.diagnostics.browserCheckedRev, onReportDiagnostics, stageHeight, viewMode]);

  const runExport = async (format: 'pdf' | 'step-pdf' | 'png' | 'pptx') => {
    setShowExportMenu(false);
    setExportError(undefined);
    try {
      if (format === 'pptx' && pptMaster) {
        setExportingPptMaster(true);
        const downloadPath = await onExportPptMaster(artifact.id, pptMaster.snapshot);
        const link = document.createElement('a');
        link.href = downloadPath;
        link.download = (artifact.title || 'slides') + '.pptx';
        link.click();
      } else if (format === 'pptx') await exportSlidesToPptx(artifact.title, payload);
      else await exportSlidePages(artifact.title, payload, format, autoWhiteboards);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : String(err));
    } finally {
      if (format === 'pptx' && pptMaster) setExportingPptMaster(false);
    }
  };

  const addTextBox = async () => {
    const blockId = `text-${crypto.randomUUID().slice(0, 8)}`;
    const content = '新文本框';
    const result = await onCommitEdit({
      kind: 'slides_block_add',
      slideId: activeSlide.slideId,
      block: { blockId, type: 'text', content, slot: 'main', style: { x: 460, y: 290, w: 360 } },
    });
    if (!result) return;
    setViewMode('editor');
    onSelectBlock(blockId);
    setDraftText(content);
    setEditingBlockId(blockId);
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

  const blockProps = (block: SlideBlock): React.HTMLAttributes<HTMLDivElement> => ({
    className: 'adk-slide-editable',
    style: {
      outline: selectedBlockId === block.blockId ? '2px solid var(--adk-accent)' : undefined,
      outlineOffset: 3,
    },
    onClick: (event) => {
      event.stopPropagation();
      onSelectBlock(block.blockId);
    },
    onDoubleClick: (event) => {
      event.stopPropagation();
      if ((event.target as HTMLElement).closest('button, input, textarea, a')) return;
      setEditingBlockId(block.blockId);
      setDraftText(block.type === 'bullets' && block.items ? block.items.join('\n') : block.content);
    },
    onMouseDown: (event) => {
      if (event.button !== 0 || editingBlockId || (event.target as HTMLElement).closest('button, input, textarea, a')) return;
      const canvas = canvasRef.current?.getBoundingClientRect();
      if (!canvas) return;
      const box = event.currentTarget.getBoundingClientRect();
      const zoom = activeSlide.zoom ?? 1;
      dragRef.current = {
        element: event.currentTarget,
        blockId: block.blockId,
        startX: event.clientX,
        startY: event.clientY,
        origX: (box.left - canvas.left) / (scale * zoom),
        origY: (box.top - canvas.top) / (scale * zoom),
        width: box.width / (scale * zoom),
        zoom,
      };
    },
  });

  const renderEditableContent = (block: SlideBlock, content: React.ReactNode) => {
    if (editingBlockId === block.blockId) {
      return <textarea
        autoFocus
        aria-label="编辑文本"
        className="adk-slide-text-edit"
        value={draftText}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => setDraftText(event.target.value)}
        onBlur={() => void commitBlockText(block, draftText)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            setEditingBlockId(null);
          } else if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
      />;
    }
    const count = artifact.comments.filter((comment) =>
      comment.status === 'open' && comment.anchor.kind === 'slide_block'
      && comment.anchor.slideId === activeSlide.slideId && comment.anchor.blockIds.includes(block.blockId)).length;
    return <>{content}{count > 0 && <span className="adk-slide-block-comments adk-badge">{count} 批注</span>}</>;
  };

  useEffect(() => {
    const move = (event: MouseEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const dx = (event.clientX - drag.startX) / (scale * drag.zoom);
      const dy = (event.clientY - drag.startY) / (scale * drag.zoom);
      if (Math.hypot(dx, dy) < 4) return;
      drag.element.style.translate = `${dx}px ${dy}px`;
    };
    const end = (event: MouseEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      dragRef.current = null;
      drag.element.style.translate = '';
      const dx = (event.clientX - drag.startX) / (scale * drag.zoom);
      const dy = (event.clientY - drag.startY) / (scale * drag.zoom);
      if (Math.hypot(dx, dy) < 4) return;
      const style: SlideBlockStyle = {
        x: Math.max(0, Math.min(1200, Math.round(drag.origX + dx))),
        y: Math.max(0, Math.min(680, Math.round(drag.origY + dy))),
        w: Math.max(20, Math.min(SLIDE_WIDTH, Math.round(drag.width))),
      };
      onSelectBlock(drag.blockId);
      void onCommitEdit({ kind: 'slides_block_edit', slideId: activeSlide.slideId,
        blockId: drag.blockId, free: true, patch: { style } });
    };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);
    return () => {
      window.removeEventListener('mousemove', move);
      window.removeEventListener('mouseup', end);
    };
  }, [activeSlide.slideId, onCommitEdit, onSelectBlock, scale]);

  if (presenterMode !== 'off') {
    return (
      <PresenterView
        artifactId={artifact.id}
        title={artifact.title}
        payload={payload}
        autoWhiteboards={autoWhiteboards}
        role={presenterMode}
        inline
        initialSlideIndex={initialVisibleIndex}
        onOpenAudience={(index) => openAudienceWindow(artifact, index, standalone)}
        onSelectSlide={onSelectSlide}
        onClose={() => setPresenterMode('off')}
      />
    );
  }

  return (
    <div className="adk-slides-shell">
      <div className="adk-slides-toolbar">
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'nowrap', flexShrink: 0 }}>
          <span className="adk-slide-toolbar-title" title={artifact.title}>{artifact.title}</span>
          <div className="adk-seg">
            <button
              type="button"
              className="adk-seg-btn"
              data-active={viewMode === 'editor'}
              onClick={() => setViewMode('editor')}
            >
              <IconSlides size={13} />
              单页
            </button>
            <button
              type="button"
              className="adk-seg-btn"
              data-active={viewMode === 'grid'}
              onClick={() => setViewMode('grid')}
            >
              <IconGrid size={13} />
              网格
            </button>
          </div>

          <button type="button" className="adk-tool-btn" aria-label="选择" title="选择"
            aria-pressed={selectedBlockId === null} data-active={selectedBlockId === null} onClick={() => onSelectBlock(null)}>
            <IconPointer size={15} />
          </button>
          <button type="button" className="adk-tool-btn" aria-label="评论" title="评论"
            aria-pressed={pptMaster ? placePin : undefined}
            onClick={() => {
              if (pptMaster) setPlacePin((value) => !value);
              else onRequestComment({ kind: 'slide_block', slideId: activeSlide.slideId, blockIds: [] });
            }}>
            <IconComment size={15} />
          </button>
          {!pptMaster && <button type="button" className="adk-tool-btn" aria-label="加文本框" title="加文本框" onClick={() => void addTextBox()}>
            <IconTextBox size={15} />
          </button>}
          {!pptMaster && <button type="button" className="adk-tool-btn" title="调整面板" onClick={onToggleAdjustments}>
            <IconSliders size={15} />
          </button>}
          <button type="button" className="adk-tool-btn" title="备注" aria-label="备注" aria-pressed={showNotes} data-active={showNotes} onClick={() => setShowNotes((visible) => !visible)}>
            <IconDocument size={15} />
          </button>

          {overflowSlides.has(activeSlide.slideId) && (
            <span className="adk-badge adk-badge-warn">内容溢出 1280×720</span>
          )}
          {activeSlide.free && <span className="adk-badge">Free layout</span>}
        </div>

        <div className="adk-slides-actions">
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              fontSize: 12,
              color: 'var(--adk-muted)',
            }}
            className="adk-tabular"
          >
            <button
              type="button"
              className="adk-btn adk-btn-ghost adk-btn-icon adk-btn-sm"
              disabled={activeIndex <= 0}
              onClick={() => onSelectSlide(payload.slides[activeIndex - 1]!.slideId)}
              title="上一页 (←)"
            >
              <IconChevronLeft size={13} />
            </button>
            <span style={{ padding: '0 4px' }}>
              <strong style={{ color: 'var(--adk-accent)', fontWeight: 600 }}>{activeIndex + 1}</strong>
              {' / '}
              {payload.slides.length}
            </span>
            <button
              type="button"
              className="adk-btn adk-btn-ghost adk-btn-icon adk-btn-sm"
              disabled={activeIndex >= payload.slides.length - 1}
              onClick={() => onSelectSlide(payload.slides[activeIndex + 1]!.slideId)}
              title="下一页 (→)"
            >
              <IconChevronRight size={13} />
            </button>
          </div>

          <input
            ref={xmlInputRef}
            type="file"
            accept=".xml,text/xml"
            style={{ display: 'none' }}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              const xml = await file.text();
              await onCommitEdit({ kind: 'slides_xml_replace', xml });
            }}
          />
          <button
            type="button"
            className={`adk-btn adk-btn-sm ${showExportMenu ? 'adk-btn-accent' : ''}`}
            onClick={() => setShowExportMenu((v) => !v)}
            title="导出与导入"
            aria-expanded={showExportMenu}
            disabled={exportingPptMaster}
          >
            <IconDownload size={12} />
            {exportingPptMaster ? '正在导出…' : '导出 ▾'}
          </button>

          {showExportMenu && (
            <div className="adk-doc-card adk-doc-menu">
              {!pptMaster && <>
              <button
                type="button"
                className="adk-btn adk-btn-ghost adk-btn-sm"
                onClick={() => {
                  setShowExportMenu(false);
                  setViewMode(viewMode === 'xml' ? 'editor' : 'xml');
                }}
              >
                {viewMode === 'xml' ? '返回单页' : '查看 deck.xml'}
              </button>
          <button
            type="button"
            className="adk-btn adk-btn-ghost adk-btn-sm"
            onClick={() =>
              void onCommitEdit({
                kind: 'slides_edit',
                slideId: activeSlide.slideId,
                patch: { hidden: !activeSlide.hidden },
              })
            }
            title={activeSlide.hidden ? '取消隐藏此页' : '隐藏此页'}
          >
            <IconEyeOff size={12} />
            {activeSlide.hidden ? '显示' : '隐藏'}
          </button>

              <hr />
              </>}
              <button type="button" className="adk-btn adk-btn-ghost adk-btn-sm" onClick={() => void runExport('pdf')}>
                PDF 文档
              </button>
              {!pptMaster && <button type="button" className="adk-btn adk-btn-ghost adk-btn-sm" onClick={() => void runExport('step-pdf')}>
                PDF（每步一页）
              </button>}
              <button type="button" className="adk-btn adk-btn-ghost adk-btn-sm" onClick={() => void runExport('png')}>
                PNG（每页一张）
              </button>
              <button type="button" className="adk-btn adk-btn-ghost adk-btn-sm" onClick={() => void runExport('pptx')}>
                PowerPoint (.pptx)
              </button>
              {!pptMaster && <>
              <button
                type="button"
                className="adk-btn adk-btn-ghost adk-btn-sm"
                style={{ justifyContent: 'flex-start' }}
                onClick={() => {
                  setShowExportMenu(false);
                  const blob = new Blob([currentXml], { type: 'application/xml' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${artifact.title || 'deck'}.xml`;
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(url), 500);
                }}
              >
                <IconDownload size={12} />
                导出 deck.xml
              </button>
              <div style={{ height: 1, background: 'var(--adk-line-soft)', margin: '2px 4px' }} />
              <button
                type="button"
                className="adk-btn adk-btn-ghost adk-btn-sm"
                style={{ justifyContent: 'flex-start' }}
                onClick={() => {
                  setShowExportMenu(false);
                  xmlInputRef.current?.click();
                }}
              >
                导入 deck.xml
              </button>
              </>}
            </div>
          )}

          <button
            type="button"
            className="adk-btn adk-btn-sm"
            disabled={!visibleSlides.length}
            onClick={() => { onEnterPlayback(); setPresenterMode('presenter'); }}
            title="双屏演讲者模式"
          >
            <IconSlides size={13} /> 演讲者模式
          </button>
          <button
            type="button"
            className="adk-btn adk-btn-primary adk-btn-sm"
            disabled={!visibleSlides.length}
            onClick={() => { onEnterPlayback(); setPresenterMode('audience'); }}
          >
            <IconPlay size={11} />
            放映
          </button>
        </div>
      </div>

      {exportError && <div className="adk-slides-export-error" role="alert">{exportError}</div>}

      {viewMode === 'xml' ? (
        <div className="adk-scroll-area">
          <div style={{ maxWidth: 880, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, color: 'var(--adk-muted)' }}>
                Artideck deck.xml（可直接导入/编辑，保存后同步更新幻灯片与讲稿备注）
              </span>
              <button
                type="button"
                className="adk-btn adk-btn-primary adk-btn-sm"
                onClick={async () => {
                  await onCommitEdit({ kind: 'slides_xml_replace', xml: xmlDraft });
                  setViewMode('editor');
                }}
              >
                应用 deck.xml
              </button>
            </div>
            <textarea
              className="adk-notes-textarea"
              value={xmlDraft}
              onChange={(e) => setXmlDraft(e.target.value)}
              style={{
                minHeight: 480,
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                fontSize: 12.5,
                lineHeight: 1.55,
              }}
            />
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="adk-scroll-area">
          {(() => {
            const renderGridCard = (s: Slide, idx: number) => (
              <div
                key={s.slideId}
                className="adk-slide-grid-card"
                data-active={s.slideId === activeSlide.slideId}
                data-hidden={s.hidden}
                onClick={() => {
                  onSelectSlide(s.slideId);
                  setViewMode('editor');
                }}
              >
                <div
                  style={{
                    height: 128,
                    borderRadius: 8,
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: 'var(--adk-canvas)',
                  }}
                >
                  <div style={{ transform: 'scale(0.165)', transformOrigin: 'center center' }}>
                    <SlideStaticStage slide={s} payload={payload} stepIndex={getSlideMaxSteps(s)} autoWhiteboards={autoWhiteboards} />
                  </div>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 11.5,
                  }}
                >
                  <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    <span className="adk-tabular" style={{ color: 'var(--adk-accent)', marginRight: 5 }}>
                      {idx + 1}
                    </span>
                    {s.title || s.slideId}
                  </span>
                  <div style={{ display: 'flex', gap: 2 }}>
                    <button
                      type="button"
                      className="adk-btn adk-btn-ghost adk-btn-sm"
                      style={{ padding: '0 5px', height: 20 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        void moveSlideOrder(idx, -1);
                      }}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="adk-btn adk-btn-ghost adk-btn-sm"
                      style={{ padding: '0 5px', height: 20 }}
                      onClick={(e) => {
                        e.stopPropagation();
                        void moveSlideOrder(idx, 1);
                      }}
                    >
                      ↓
                    </button>
                  </div>
                </div>
              </div>
            );

            if (payload.groups.length === 0) {
              return <div className="adk-slide-grid">{payload.slides.map(renderGridCard)}</div>;
            }

            const rendered = new Set<string>();
            const sections: React.ReactNode[] = [];
            payload.slides.forEach((s, idx) => {
              if (rendered.has(s.slideId)) return;
              if (s.groupId) {
                const grp = payload.groups.find((g) => g.id === s.groupId);
                const grpSlides = payload.slides
                  .map((gs, gIdx) => ({ gs, gIdx }))
                  .filter(({ gs }) => gs.groupId === s.groupId);
                grpSlides.forEach(({ gs }) => rendered.add(gs.slideId));
                sections.push(
                  <div key={`grp-${s.groupId}`}>
                    <div className="adk-slide-group-header">
                      <span>{grp?.title ?? s.groupId}</span>
                      <span className="adk-badge adk-tabular">{grpSlides.length}</span>
                    </div>
                    <div className="adk-slide-grid">
                      {grpSlides.map(({ gs, gIdx }) => renderGridCard(gs, gIdx))}
                    </div>
                  </div>,
                );
              } else {
                rendered.add(s.slideId);
                sections.push(
                  <div key={`single-${s.slideId}`} className="adk-slide-grid" style={{ marginBottom: 12 }}>
                    {renderGridCard(s, idx)}
                  </div>,
                );
              }
            });
            return <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>{sections}</div>;
          })()}
        </div>
      ) : (
        <div className="adk-slides-workspace">
          <div className="adk-stage-wrap">
            <div ref={viewportRef} className="adk-stage-viewport">
              {openPageComments > 0 && (
                <button type="button" className="adk-btn adk-btn-sm adk-slide-page-comment"
                  onClick={onOpenComments} aria-label={`本页评论 ${openPageComments}`}>
                  <IconComment size={14} />{openPageComments}
                </button>
              )}
              <SlideStaticStage slide={activeSlide} payload={payload}
                stepIndex={getSlideMaxSteps(activeSlide)} pageNumber={activeIndex + 1}
                autoWhiteboards={autoWhiteboards} canvasRef={canvasRef} scale={scale}
                onOpenReferencedArtifact={onOpenReferencedArtifact}
                blockProps={blockProps} renderBlock={renderEditableContent}
                cursor={placePin ? 'crosshair' : undefined}
                onClick={(event) => {
                  if (!pptMaster || !placePin) return onSelectBlock(null);
                  const bounds = event.currentTarget.getBoundingClientRect();
                  const ratio = (value: number) => Math.max(0, Math.min(1, value));
                  onRequestComment({
                    kind: 'slide_block', slideId: activeSlide.slideId, blockIds: [],
                    xRatio: ratio((event.clientX - bounds.left) / bounds.width),
                    yRatio: ratio((event.clientY - bounds.top) / bounds.height),
                  });
                  setPlacePin(false);
                }}
              >
                {pptMaster && artifact.comments.map((comment) => {
                  const anchor = comment.anchor;
                  if (comment.status !== 'open' || anchor.kind !== 'slide_block' ||
                      anchor.slideId !== activeSlide.slideId || anchor.xRatio === undefined || anchor.yRatio === undefined) return null;
                  return <button key={comment.id} type="button" className="adk-btn adk-btn-sm"
                    style={{ position: 'absolute', left: anchor.xRatio * 100 + '%', top: anchor.yRatio * 100 + '%',
                      transform: 'translate(-50%, -50%)' }}
                    aria-label={'批注 ' + comment.body} onClick={(event) => { event.stopPropagation(); onOpenComments(); }}>
                    <IconComment size={16} />
                  </button>;
                })}
              </SlideStaticStage>
            </div>

            {showNotes && (
              <div className="adk-slide-notes">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--adk-muted)' }}>
                    {pptMaster ? '演讲者备注' : 'Speaker Notes · 失焦自动保存'}
                  </span>
                  <button
                    type="button"
                    className="adk-btn adk-btn-ghost adk-btn-sm"
                    onClick={() => setShowNotes(false)}
                  >
                    收起
                  </button>
                </div>
                <textarea
                  className="adk-notes-textarea"
                  value={notesDraft}
                  readOnly={Boolean(pptMaster)}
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
            )}

            <SlideFilmstrip slides={payload.slides} payload={payload} currentId={activeSlide.slideId}
              onSelect={onSelectSlide} autoWhiteboards={autoWhiteboards} overflowSlides={overflowSlides} />
          </div>
        </div>
      )}


    </div>
  );
};
