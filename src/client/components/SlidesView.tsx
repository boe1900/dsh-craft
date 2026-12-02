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
import { exportSlidesToPdf } from '../utils/exportPdf.js';
import { exportSlidesToPptx } from '../utils/exportPptx.js';
import {
  IconChevronLeft,
  IconChevronRight,
  IconDocument,
  IconPin,
  IconSliders,
  IconDownload,
  IconEyeOff,
  IconGrid,
  IconPlay,
  IconSlides,
} from './CraftIcons.js';
import { ExcalidrawRenderer } from './doc/ExcalidrawRenderer.js';
import { PresenterView, SlideStaticStage } from './PresenterView.js';

interface SlidesViewProps {
  artifact: Artifact;
  payload: SlidesPayload;
  pinMode: boolean;
  onTogglePinMode: () => void;
  onToggleAdjustments: () => void;
  autoWhiteboards?: Record<string, unknown>;
  selectedSlideId: string | null;
  selectedBlockId: string | null;
  onSelectSlide: (slideId: string) => void;
  onSelectBlock: (blockId: string | null) => void;
  onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
  onRequestComment: (anchor: CommentAnchor) => void;
  onReportDiagnostics: (issues: DiagnosticItem[]) => Promise<void>;
  onOpenReferencedArtifact?: (artifactId: string) => void;
}

export const SlidesView: React.FC<SlidesViewProps> = ({
  artifact,
  payload,
  pinMode,
  onTogglePinMode,
  onToggleAdjustments,
  autoWhiteboards,
  selectedSlideId,
  selectedBlockId,
  onSelectSlide,
  onSelectBlock,
  onCommitEdit,
  onRequestComment,
  onReportDiagnostics,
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
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [scale, setScale] = useState(0.65);
  const [overflowSlides, setOverflowSlides] = useState<Set<string>>(new Set());

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const filmstripRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    blockId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const activeIndex = useMemo(() => {
    const idx = payload.slides.findIndex((s) => s.slideId === selectedSlideId);
    return idx >= 0 ? idx : 0;
  }, [payload.slides, selectedSlideId]);

  const activeSlide: Slide = payload.slides[activeIndex] ?? payload.slides[0]!;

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
        Math.max((rect.width - 40) / 1280, 0.05),
        Math.max((rect.height - 48) / 720, 0.05),
        1.08,
      );
      setScale(Number.isFinite(nextScale) ? nextScale : 0.65);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewMode, showNotes]);

  useEffect(() => {
    filmstripRef.current?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activeIndex, viewMode]);

  // Keyboard slide navigation when not actively typing.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (presenterMode !== 'off' || editingBlockId) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement | null)?.isContentEditable) {
        return;
      }
      if (e.key === 'ArrowLeft' && activeIndex > 0) {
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
      typeof document !== 'undefined' &&
      document.documentElement.dataset.craftTheme === 'dark');

  const openDualPresenter = () => {
    setPresenterMode('presenter');
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('craft-audience', artifact.id);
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
            minHeight: 84,
            font: 'inherit',
            color: 'inherit',
            background: 'var(--adk-accent-soft)',
            border: '1.5px solid var(--adk-accent)',
            borderRadius: 8,
            padding: 10,
            outline: 'none',
          }}
        />
      );
    }

    if (block.type === 'title') {
      return (
        <h1
          style={{
            margin: 0,
            fontSize: block.style?.size ?? (activeSlide.layout === 'cover' ? 84 : 48),
            fontWeight: block.style?.weight ?? 700,
            letterSpacing: '-0.025em',
            lineHeight: 1.12,
          }}
        >
          {block.content}
        </h1>
      );
    }
    if (block.type === 'subtitle') {
      return (
        <p style={{ margin: 0, fontSize: block.style?.size ?? (activeSlide.layout === 'cover' ? 30 : 23), opacity: 0.72, lineHeight: 1.45 }}>
          {block.content}
        </p>
      );
    }
    if (block.type === 'label') {
      return (
        <div
          style={{
            fontSize: 13,
            fontWeight: 600,
            textTransform: 'uppercase',
            letterSpacing: '0.12em',
            color: payload.accentColor || 'var(--adk-accent)',
          }}
        >
          {block.content}
        </div>
      );
    }
    if (block.type === 'bullets' && block.items) {
      return (
        <ul style={{ margin: 0, paddingLeft: 26, fontSize: block.style?.size ?? 22, lineHeight: 1.6 }}>
          {block.items.map((it, i) => (
            <li key={i} style={{ marginBottom: 4 }}>
              {it}
            </li>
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
            padding: 20,
            borderRadius: 10,
            background: isDark ? '#0c0e13' : '#f1f1ef',
            border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid rgba(24,24,27,0.08)',
            fontSize: 16,
            lineHeight: 1.55,
            overflow: 'auto',
          }}
        >
          <code>{code}</code>
        </pre>
      );
    }
    if (block.type === 'artifact_embed' && block.embedTarget) {
      const wbScene = autoWhiteboards?.[block.embedTarget.artifactId] as
        | Record<string, unknown>
        | undefined;
      if (wbScene) {
        return (
          <ExcalidrawRenderer
            scene={wbScene}
            frameId={block.embedTarget.frame}
            title={`Whiteboard · ${block.embedTarget.artifactId}`}
            onOpenFull={
              onOpenReferencedArtifact
                ? () => onOpenReferencedArtifact(block.embedTarget!.artifactId)
                : undefined
            }
          />
        );
      }
    }
    if (block.type === 'metric') {
      const [val = '', ...rest] = block.content.split('\n');
      const isHero = (block.style?.size ?? 0) >= 50;
      return (
        <div
          style={{
            padding: isHero ? '6px 0 14px' : '16px 20px',
            borderRadius: 10,
            borderLeft: isHero ? undefined : `3px solid ${payload.accentColor || 'var(--adk-accent)'}`,
            background: isHero ? undefined : isDark ? 'rgba(255,255,255,0.05)' : 'rgba(24,24,27,0.035)',
          }}
        >
          <div style={{ fontSize: isHero ? 56 : 34, fontWeight: 700, color: payload.accentColor || 'var(--adk-accent)' }}>
            {val}
          </div>
          {rest.length > 0 && (
            <div style={{ fontSize: isHero ? 20 : 16, opacity: 0.78, marginTop: 4 }}>{rest.join(' ')}</div>
          )}
        </div>
      );
    }
    if (block.type === 'callout') {
      return (
        <div
          style={{
            padding: '16px 20px',
            borderRadius: 10,
            borderLeft: `3px solid ${payload.accentColor || 'var(--adk-accent)'}`,
            background: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(24,24,27,0.035)',
            fontSize: block.style?.size ?? 22,
            lineHeight: 1.45,
          }}
        >
          {block.content}
        </div>
      );
    }
    return (
      <div style={{ fontSize: block.style?.size ?? 21, lineHeight: 1.58, whiteSpace: 'pre-wrap' }}>
        <span>{block.content}</span>
        {block.embedTarget && (
          <button
            type="button"
            className="adk-ref-chip"
            style={{ marginLeft: 8 }}
            onClick={(e) => {
              e.stopPropagation();
              onOpenReferencedArtifact?.(block.embedTarget!.artifactId);
            }}
          >
            {block.embedTarget.artifactId}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="adk-slides-shell">
      <div className="adk-slides-toolbar">
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'nowrap', flexShrink: 0 }}>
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

          <button type="button" className="adk-tool-btn" title="评论" aria-pressed={pinMode} data-active={pinMode} onClick={onTogglePinMode}>
            <IconPin size={15} />
          </button>
          <button type="button" className="adk-tool-btn" title="调整面板" onClick={onToggleAdjustments}>
            <IconSliders size={15} />
          </button>
          <button type="button" className="adk-tool-btn" title="演讲者备注" aria-pressed={showNotes} data-active={showNotes} onClick={() => setShowNotes((visible) => !visible)}>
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
          >
            <IconDownload size={12} />
            导出 ▾
          </button>

          {showExportMenu && (
            <div className="adk-doc-card adk-doc-menu">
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
              <button
                type="button"
                className="adk-btn adk-btn-ghost adk-btn-sm"
                style={{ justifyContent: 'flex-start' }}
                onClick={() => {
                  setShowExportMenu(false);
                  void exportSlidesToPptx(artifact.title, payload);
                }}
              >
                <IconDownload size={12} />
                导出 PowerPoint (.pptx)
              </button>
              <button
                type="button"
                className="adk-btn adk-btn-ghost adk-btn-sm"
                style={{ justifyContent: 'flex-start' }}
                onClick={() => {
                  setShowExportMenu(false);
                  exportSlidesToPdf(artifact.title, payload);
                }}
              >
                <IconDownload size={12} />
                导出 PDF (打印)
              </button>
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
            </div>
          )}

          <button
            type="button"
            className="adk-btn adk-btn-sm"
            onClick={openDualPresenter}
            title="双屏演讲者模式"
          >
            演讲者模式
          </button>
          <button
            type="button"
            className="adk-btn adk-btn-primary adk-btn-sm"
            onClick={() => setPresenterMode('audience')}
          >
            <IconPlay size={11} />
            放映
          </button>
        </div>
      </div>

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
                    <SlideStaticStage slide={s} payload={payload} stepIndex={99} autoWhiteboards={autoWhiteboards} />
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
                data-theme-preset={payload.themePreset}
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
                {(() => {
                  const renderEditableBlock = (block: SlideBlock, bIdx: number) => {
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
                          outline: selected
                            ? '2px solid var(--adk-accent)'
                            : '1px dashed transparent',
                          outlineOffset: 4,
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
                            className="adk-badge adk-badge-warn"
                            style={{ position: 'absolute', top: -12, right: -6 }}
                          >
                            {blockPins.length} 批注
                          </span>
                        )}
                      </div>
                    );
                  };

                  if (!activeSlide.free && activeSlide.layout === 'two_column') {
                    const headers = activeSlide.blocks.filter((b) => b.slot === 'header');
                    const lefts = activeSlide.blocks.filter((b) => b.slot === 'left' || b.slot === 'main');
                    const rights = activeSlide.blocks.filter((b) => b.slot === 'right');
                    return (
                      <>
                        {headers.map((b, i) => renderEditableBlock(b, i))}
                        <div className="adk-slide-two-col">
                          <div className="adk-slide-col">{lefts.map((b, i) => renderEditableBlock(b, i))}</div>
                          <div className="adk-slide-col">{rights.map((b, i) => renderEditableBlock(b, i))}</div>
                        </div>
                      </>
                    );
                  }
                  if (!activeSlide.free && activeSlide.layout === 'fact') {
                    const hero = activeSlide.blocks.filter((b) => b.type !== 'metric' || (b.style?.size ?? 0) >= 50);
                    const subs = activeSlide.blocks.filter((b) => b.type === 'metric' && (b.style?.size ?? 0) < 50);
                    return (
                      <>
                        {hero.map((b, i) => renderEditableBlock(b, i))}
                        {subs.length > 0 && (
                          <div className="adk-slide-fact-grid">
                            {subs.map((b, i) => renderEditableBlock(b, i))}
                          </div>
                        )}
                      </>
                    );
                  }
                  return activeSlide.blocks.map((b, i) => renderEditableBlock(b, i));
                })()}
                <span className="adk-slide-page-number" aria-hidden="true">
                  <strong style={{ color: payload.accentColor }}>{activeIndex + 1}</strong> / {payload.slides.length}
                </span>
              </div>
            </div>

            {showNotes && (
              <div className="adk-slide-notes">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--adk-muted)' }}>
                    Speaker Notes · 失焦自动保存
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

            <div className="adk-filmstrip" ref={filmstripRef} role="group" aria-label="幻灯片胶片带">
              {payload.slides.map((s, idx) => {
                const prevGroupId = idx > 0 ? payload.slides[idx - 1]?.groupId : undefined;
                const showGroupDivider =
                  Boolean(s.groupId) && s.groupId !== prevGroupId;
                const grpTitle =
                  showGroupDivider
                    ? payload.groups.find((g) => g.id === s.groupId)?.title ?? s.groupId
                    : null;

                return (
                  <React.Fragment key={s.slideId}>
                    {grpTitle && (
                      <div className="adk-film-group-divider" title={grpTitle}>
                        <span>{grpTitle}</span>
                      </div>
                    )}
                    <button
                      type="button"
                      className="adk-film-item"
                      aria-label={`第 ${idx + 1} 页${s.title ? `：${s.title}` : ''}`}
                      aria-current={s.slideId === activeSlide.slideId ? 'page' : undefined}
                      data-active={s.slideId === activeSlide.slideId}
                      data-hidden={s.hidden}
                      onClick={() => onSelectSlide(s.slideId)}
                    >
                      <div className="adk-film-frame">
                        <div
                          style={{
                            transform: 'scale(0.098)',
                            transformOrigin: 'center center',
                            pointerEvents: 'none',
                          }}
                        >
                          <SlideStaticStage slide={s} payload={payload} stepIndex={99} autoWhiteboards={autoWhiteboards} />
                        </div>
                      </div>
                      <div className="adk-film-label adk-tabular">
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {idx + 1}
                        </span>
                        {overflowSlides.has(s.slideId) && (
                          <span
                            title="内容溢出 1280×720"
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: '50%',
                              background: 'var(--adk-warn)',
                              flexShrink: 0,
                            }}
                          />
                        )}
                      </div>
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {presenterMode !== 'off' && (
        <PresenterView
          artifactId={artifact.id}
          title={artifact.title}
          payload={payload}
          autoWhiteboards={autoWhiteboards}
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
