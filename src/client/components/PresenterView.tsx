import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Slide, SlidesPayload } from '../../shared/schema.js';
import { renderBodyPortal } from '../utils/portal.js';
import { ExcalidrawRenderer } from './doc/ExcalidrawRenderer.js';

export type PresenterSyncMessage =
  | { type: 'SYNC_STATE'; slideIndex: number; stepIndex: number }
  | { type: 'LASER'; point: { x: number; y: number } | null }
  | { type: 'INK_ADD'; slideId: string; stroke: { color: string; points: Array<[number, number]> } }
  | { type: 'INK_RESET'; slideId: string };

interface PresenterViewProps {
  artifactId: string;
  title: string;
  payload: SlidesPayload;
  autoWhiteboards?: Record<string, unknown>;
  role: 'presenter' | 'audience';
  initialSlideIndex?: number;
  onClose?: () => void;
}

export function getSlideMaxSteps(slide: Slide): number {
  let max = 1;
  for (const b of slide.blocks) {
    if (b.type === 'bullets' && b.steps && b.items?.length) {
      max = Math.max(max, b.items.length);
    }
    if (b.type === 'magic_move' && b.magicSteps?.length) {
      max = Math.max(max, b.magicSteps.length);
    }
    if (typeof b.step === 'number') {
      max = Math.max(max, b.step);
    }
  }
  return max;
}

export const SlideStaticStage: React.FC<{
  slide: Slide;
  payload: SlidesPayload;
  stepIndex: number;
  autoWhiteboards?: Record<string, unknown>;
  laser?: { x: number; y: number } | null;
  inkStrokes?: Array<{ color: string; points: Array<[number, number]> }>;
}> = ({ slide, payload, stepIndex, autoWhiteboards, laser, inkStrokes }) => {
  const isDark =
    payload.theme === 'dark' ||
    (payload.theme === 'auto' &&
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches);

  const renderStaticBlock = (block: Slide['blocks'][number]) => {
    const visible = typeof block.step === 'number' ? stepIndex >= block.step : true;
    if (!visible) return null;

    const baseStyle: React.CSSProperties = {
      fontSize: block.style?.size ? `${block.style.size}px` : undefined,
      fontWeight: block.style?.weight,
      lineHeight: block.style?.leading,
      letterSpacing: block.style?.tracking ? `${block.style.tracking}px` : undefined,
      textAlign: block.style?.align,
      padding: block.style?.pad ? `${block.style.pad}px` : undefined,
      borderRadius: block.style?.radius ? `${block.style.radius}px` : undefined,
      opacity: block.style?.opacity !== undefined ? block.style.opacity / 100 : undefined,
      ...(slide.free && block.style?.x !== undefined
        ? {
            position: 'absolute',
            left: block.style.x,
            top: block.style.y ?? 0,
            width: block.style.w === 'fill' ? 1208 - block.style.x : block.style.w,
            height: block.style.h,
          }
        : {}),
    };

    if (block.type === 'label') {
      return (
        <div
          key={block.blockId}
          style={{
            fontSize: 16,
            fontWeight: 600,
            letterSpacing: '0.12em',
            color: payload.accentColor || '#0f766e',
            ...baseStyle,
          }}
        >
          {block.content}
        </div>
      );
    }
    if (block.type === 'title') {
      return (
        <h1 key={block.blockId} style={{ margin: 0, fontSize: 48, ...baseStyle }}>
          {block.content}
        </h1>
      );
    }
    if (block.type === 'subtitle') {
      return (
        <p key={block.blockId} style={{ margin: 0, fontSize: 24, opacity: 0.8, ...baseStyle }}>
          {block.content}
        </p>
      );
    }
    if (block.type === 'bullets' && block.items) {
      const shown = block.steps ? block.items.slice(0, stepIndex) : block.items;
      return (
        <ul key={block.blockId} style={{ margin: 0, paddingLeft: 28, fontSize: 24, lineHeight: 1.55, ...baseStyle }}>
          {shown.map((it, i) => (
            <li key={i}>{it}</li>
          ))}
        </ul>
      );
    }
    if (block.type === 'code' || block.type === 'magic_move') {
      const code =
        block.type === 'magic_move' && block.magicSteps?.length
          ? block.magicSteps[Math.min(stepIndex - 1, block.magicSteps.length - 1)]
          : block.content;
      return (
        <pre
          key={block.blockId}
          style={{
            margin: 0,
            padding: 20,
            borderRadius: 10,
            background: isDark ? '#0d1017' : '#f1f5f9',
            fontSize: 18,
            overflow: 'hidden',
            ...baseStyle,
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
          <div key={block.blockId} style={{ borderRadius: 12, overflow: 'hidden', ...baseStyle }}>
            <ExcalidrawRenderer
              scene={wbScene}
              frameId={block.embedTarget.frame}
              title={block.content}
            />
          </div>
        );
      }
    }
    if (block.type === 'metric') {
      const [val = '', ...rest] = block.content.split('\n');
      const isHero = (block.style?.size ?? 0) >= 50;
      return (
        <div
          key={block.blockId}
          style={{
            padding: isHero ? '8px 0 18px' : '16px 20px',
            borderRadius: 12,
            borderLeft: isHero ? undefined : `3px solid ${payload.accentColor || '#0f766e'}`,
            background: isHero
              ? undefined
              : isDark
                ? 'rgba(255,255,255,0.05)'
                : 'rgba(15,118,110,0.06)',
            ...baseStyle,
          }}
        >
          <div style={{ fontSize: isHero ? 64 : 36, fontWeight: 700, color: payload.accentColor || '#0f766e' }}>
            {val}
          </div>
          {rest.length > 0 && (
            <div style={{ fontSize: isHero ? 22 : 17, opacity: 0.78, marginTop: 4 }}>{rest.join(' ')}</div>
          )}
        </div>
      );
    }
    return (
      <div key={block.blockId} style={{ fontSize: 22, lineHeight: 1.5, whiteSpace: 'pre-wrap', ...baseStyle }}>
        {block.content}
      </div>
    );
  };

  const renderArrangedBlocks = () => {
    if (!slide.free && slide.layout === 'two_column') {
      const headers = slide.blocks.filter((b) => b.slot === 'header');
      const lefts = slide.blocks.filter((b) => b.slot === 'left' || b.slot === 'main');
      const rights = slide.blocks.filter((b) => b.slot === 'right');
      return (
        <>
          {headers.map(renderStaticBlock)}
          <div className="adk-slide-two-col">
            <div className="adk-slide-col">{lefts.map(renderStaticBlock)}</div>
            <div className="adk-slide-col">{rights.map(renderStaticBlock)}</div>
          </div>
        </>
      );
    }
    if (!slide.free && slide.layout === 'fact') {
      const hero = slide.blocks.filter((b) => b.type !== 'metric' || (b.style?.size ?? 0) >= 50);
      const subs = slide.blocks.filter((b) => b.type === 'metric' && (b.style?.size ?? 0) < 50);
      return (
        <>
          {hero.map(renderStaticBlock)}
          {subs.length > 0 && <div className="adk-slide-fact-grid">{subs.map(renderStaticBlock)}</div>}
        </>
      );
    }
    return slide.blocks.map(renderStaticBlock);
  };

  return (
    <div
      className="adk-slide-canvas"
      data-theme={isDark ? 'dark' : 'light'}
      data-theme-preset={payload.themePreset}
      style={{
        position: 'relative',
        transform: slide.zoom ? `scale(${slide.zoom})` : undefined,
      }}
    >
      {renderArrangedBlocks()}

      {inkStrokes && inkStrokes.length > 0 && (
        <svg
          viewBox="0 0 1280 720"
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
        >
          {inkStrokes.map((st, idx) => (
            <polyline
              key={idx}
              fill="none"
              stroke={st.color}
              strokeWidth={4}
              strokeLinecap="round"
              strokeLinejoin="round"
              points={st.points.map(([x, y]) => `${x},${y}`).join(' ')}
            />
          ))}
        </svg>
      )}

      {laser && (
        <div
          style={{
            position: 'absolute',
            left: laser.x - 10,
            top: laser.y - 10,
            width: 20,
            height: 20,
            borderRadius: '50%',
            background: 'radial-gradient(circle, #ef4444 0%, rgba(239,68,68,0.2) 70%, transparent 100%)',
            boxShadow: '0 0 18px #ef4444',
            pointerEvents: 'none',
          }}
        />
      )}
    </div>
  );
};

export const PresenterView: React.FC<PresenterViewProps> = ({
  artifactId,
  title,
  payload,
  autoWhiteboards,
  role,
  initialSlideIndex = 0,
  onClose,
}) => {
  const visibleSlides = useMemo(() => payload.slides.filter((s) => !s.hidden), [payload.slides]);
  const [slideIndex, setSlideIndex] = useState(
    Math.min(initialSlideIndex, Math.max(visibleSlides.length - 1, 0)),
  );
  const [stepIndex, setStepIndex] = useState(1);
  const [tool, setTool] = useState<'none' | 'laser' | 'pen'>('none');
  const [laser, setLaser] = useState<{ x: number; y: number } | null>(null);
  const [inks, setInks] = useState<Record<string, Array<{ color: string; points: Array<[number, number]> }>>>({});
  const [elapsedSec, setElapsedSec] = useState(0);
  const drawingRef = useRef<Array<[number, number]> | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(`dsh-craft-presenter:${artifactId}`);
    channelRef.current = ch;
    ch.onmessage = (e) => {
      const msg = e.data as PresenterSyncMessage;
      if (msg.type === 'SYNC_STATE') {
        setSlideIndex(msg.slideIndex);
        setStepIndex(msg.stepIndex);
      } else if (msg.type === 'LASER') {
        setLaser(msg.point);
      } else if (msg.type === 'INK_ADD') {
        setInks((prev) => ({
          ...prev,
          [msg.slideId]: [...(prev[msg.slideId] ?? []), msg.stroke],
        }));
      } else if (msg.type === 'INK_RESET') {
        setInks((prev) => ({ ...prev, [msg.slideId]: [] }));
      }
    };
    return () => {
      ch.close();
      channelRef.current = null;
    };
  }, [artifactId]);

  const currentSlide = visibleSlides[slideIndex] ?? visibleSlides[0];
  const nextSlide = visibleSlides[slideIndex + 1];

  const broadcastState = (nextIdx: number, nextStep: number) => {
    setSlideIndex(nextIdx);
    setStepIndex(nextStep);
    channelRef.current?.postMessage({
      type: 'SYNC_STATE',
      slideIndex: nextIdx,
      stepIndex: nextStep,
    } satisfies PresenterSyncMessage);
  };

  const stepForward = () => {
    if (!currentSlide) return;
    const maxSteps = getSlideMaxSteps(currentSlide);
    if (stepIndex < maxSteps) {
      broadcastState(slideIndex, stepIndex + 1);
    } else if (slideIndex < visibleSlides.length - 1) {
      broadcastState(slideIndex + 1, 1);
    }
  };

  const stepBackward = () => {
    if (stepIndex > 1) {
      broadcastState(slideIndex, stepIndex - 1);
    } else if (slideIndex > 0) {
      const prevSlide = visibleSlides[slideIndex - 1]!;
      broadcastState(slideIndex - 1, getSlideMaxSteps(prevSlide));
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        stepForward();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepBackward();
      } else if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!currentSlide) return null;

  const mins = String(Math.floor(elapsedSec / 60)).padStart(2, '0');
  const secs = String(elapsedSec % 60).padStart(2, '0');

  if (role === 'audience') {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          background: '#000',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div style={{ transform: 'scale(0.85)' }}>
          <SlideStaticStage
            slide={currentSlide}
            payload={payload}
            stepIndex={stepIndex}
            autoWhiteboards={autoWhiteboards}
            laser={laser}
            inkStrokes={inks[currentSlide.slideId]}
          />
        </div>
      </div>
    );
  }

  return renderBodyPortal(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        background: '#0b0d12',
        color: '#f4f4f5',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 18px',
          borderBottom: '1px solid rgba(255,255,255,0.12)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <strong>演讲者控制台 · {title}</strong>
          <span className="adk-badge">
            第 {slideIndex + 1} / {visibleSlides.length} 页 · 步序 {stepIndex}/{getSlideMaxSteps(currentSlide)}
          </span>
          <span style={{ fontFamily: 'monospace', fontSize: 13 }}>
            {mins}:{secs}
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className={`adk-btn ${tool === 'laser' ? 'adk-btn-primary' : ''}`}
            onClick={() => setTool((t) => (t === 'laser' ? 'none' : 'laser'))}
          >
            激光笔
          </button>
          <button
            type="button"
            className={`adk-btn ${tool === 'pen' ? 'adk-btn-primary' : ''}`}
            onClick={() => setTool((t) => (t === 'pen' ? 'none' : 'pen'))}
          >
            画笔
          </button>
          <button
            type="button"
            className="adk-btn"
            onClick={() => {
              setInks((prev) => ({ ...prev, [currentSlide.slideId]: [] }));
              channelRef.current?.postMessage({
                type: 'INK_RESET',
                slideId: currentSlide.slideId,
              } satisfies PresenterSyncMessage);
            }}
          >
            清屏墨迹
          </button>
          <button type="button" className="adk-btn" onClick={stepBackward}>
            ← 上一步
          </button>
          <button type="button" className="adk-btn adk-btn-primary" onClick={stepForward}>
            下一步 →
          </button>
          {onClose && (
            <button type="button" className="adk-btn" onClick={onClose}>
              退出 (Esc)
            </button>
          )}
        </div>
      </div>

      <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 16, padding: 16 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#050608',
            borderRadius: 12,
            overflow: 'hidden',
            position: 'relative',
          }}
          onMouseMove={(e) => {
            if (tool === 'none') return;
            const rect = e.currentTarget.getBoundingClientRect();
            const x = ((e.clientX - rect.left) / rect.width) * 1280;
            const y = ((e.clientY - rect.top) / rect.height) * 720;
            if (tool === 'laser') {
              setLaser({ x, y });
              channelRef.current?.postMessage({
                type: 'LASER',
                point: { x, y },
              } satisfies PresenterSyncMessage);
            } else if (tool === 'pen' && drawingRef.current) {
              drawingRef.current.push([x, y]);
            }
          }}
          onMouseDown={(e) => {
            if (tool !== 'pen') return;
            const rect = e.currentTarget.getBoundingClientRect();
            const x = ((e.clientX - rect.left) / rect.width) * 1280;
            const y = ((e.clientY - rect.top) / rect.height) * 720;
            drawingRef.current = [[x, y]];
          }}
          onMouseUp={() => {
            if (tool === 'pen' && drawingRef.current) {
              const stroke = { color: '#ef4444', points: drawingRef.current };
              drawingRef.current = null;
              setInks((prev) => ({
                ...prev,
                [currentSlide.slideId]: [...(prev[currentSlide.slideId] ?? []), stroke],
              }));
              channelRef.current?.postMessage({
                type: 'INK_ADD',
                slideId: currentSlide.slideId,
                stroke,
              } satisfies PresenterSyncMessage);
            }
          }}
          onMouseLeave={() => {
            if (tool === 'laser') {
              setLaser(null);
              channelRef.current?.postMessage({ type: 'LASER', point: null } satisfies PresenterSyncMessage);
            }
          }}
        >
          <div style={{ transform: 'scale(0.56)' }}>
            <SlideStaticStage
              slide={currentSlide}
              payload={payload}
              stepIndex={stepIndex}
              autoWhiteboards={autoWhiteboards}
              laser={laser}
              inkStrokes={inks[currentSlide.slideId]}
            />
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
          <div style={{ border: '1px solid rgba(255,255,255,0.14)', borderRadius: 10, padding: 10 }}>
            <div style={{ fontSize: 11, opacity: 0.65, marginBottom: 6 }}>下一页预览</div>
            {nextSlide ? (
              <div style={{ height: 170, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                <div style={{ transform: 'scale(0.22)' }}>
                  <SlideStaticStage
                    slide={nextSlide}
                    payload={payload}
                    stepIndex={1}
                    autoWhiteboards={autoWhiteboards}
                  />
                </div>
              </div>
            ) : (
              <div style={{ fontSize: 12, opacity: 0.6, padding: 20 }}>已到最后一页</div>
            )}
          </div>

          <div
            style={{
              flex: 1,
              border: '1px solid rgba(255,255,255,0.14)',
              borderRadius: 10,
              padding: 14,
              overflowY: 'auto',
              background: 'rgba(255,255,255,0.03)',
            }}
          >
            <div style={{ fontSize: 11, opacity: 0.65, marginBottom: 8 }}>演讲者提词备注 (Notes)</div>
            <div style={{ fontSize: 16, lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>
              {currentSlide.notes.trim() || '（本页暂无演讲者备注）'}
            </div>
          </div>
        </div>
      </div>
    </div>,
  );
};
