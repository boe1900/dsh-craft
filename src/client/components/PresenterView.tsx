import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CRAFT_SLIDES_WEB_PATH } from '../../shared/protocol.js';
import type { SlidesPayload } from '../../shared/schema.js';
import { renderBodyPortal } from '../utils/portal.js';
import { IconChevronLeft, IconChevronRight, IconClose } from './CraftIcons.js';
import { SlideFilmstrip } from './SlideFilmstrip.js';
import { getSlideHeight, getSlideMaxSteps, SLIDE_WIDTH, SlideStaticStage } from './SlideStage.js';

type Point = [number, number];
type Stroke = { color: string; points: Point[] };

export type PresenterSyncMessage =
  | { type: 'AUDIENCE_READY' | 'AUDIENCE_LEFT' | 'PRESENTATION_END' }
  | { type: 'SYNC_STATE'; slideIndex: number; stepIndex: number }
  | { type: 'LASER'; point: { x: number; y: number } | null }
  | { type: 'INK_ADD'; slideId: string; stroke: Stroke }
  | { type: 'INK_RESET'; slideId: string };

export function openAudienceWindow(
  artifact: { id: string; sessionId: string },
  index: number,
  standalone = false,
): Window | null {
  const url = new URL(standalone ? `${CRAFT_SLIDES_WEB_PATH}/${encodeURIComponent(artifact.id)}` : window.location.href, window.location.origin);
  url.searchParams.set('craft-audience', artifact.id);
  url.searchParams.set('sessionId', artifact.sessionId);
  url.searchParams.set('slide', String(index));
  return window.open(url, `adk-audience-${artifact.id}`, 'width=1280,height=760');
}

interface PresenterViewProps {
  artifactId: string;
  title: string;
  payload: SlidesPayload;
  autoWhiteboards?: Record<string, unknown>;
  role: 'presenter' | 'audience';
  inline?: boolean;
  mirror?: boolean;
  initialSlideIndex?: number;
  onOpenAudience?: (index: number) => Window | null;
  onSelectSlide?: (slideId: string) => void;
  onClose?: () => void;
}

export const PresenterView: React.FC<PresenterViewProps> = ({
  artifactId, title, payload, autoWhiteboards, role, inline, mirror = false,
  initialSlideIndex = 0, onOpenAudience, onSelectSlide, onClose,
}) => {
  const visibleSlides = useMemo(() => payload.slides.filter((slide) => !slide.hidden), [payload.slides]);
  const [slideIndex, setSlideIndex] = useState(Math.min(initialSlideIndex, Math.max(0, visibleSlides.length - 1)));
  const [stepIndex, setStepIndex] = useState(1);
  const [tool, setTool] = useState<'none' | 'laser' | 'pen'>('none');
  const [laser, setLaser] = useState<{ x: number; y: number } | null>(null);
  const [inks, setInks] = useState<Record<string, Stroke[]>>({});
  const [draftInk, setDraftInk] = useState<Point[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [audienceConnected, setAudienceConnected] = useState(false);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [presentationEnded, setPresentationEnded] = useState(false);
  const [scale, setScale] = useState(1);

  const [nextScale, setNextScale] = useState(0.2);
  const nextHostRef = useRef<HTMLDivElement>(null);
  const stageHostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<Window | null>(null);
  const drawingRef = useRef<Point[] | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);
  const positionRef = useRef({ slideIndex, stepIndex });
  positionRef.current = { slideIndex, stepIndex };

  const isPresenter = role === 'presenter';
  const stageHeight = getSlideHeight(payload);
  const currentSlide = visibleSlides[slideIndex] ?? visibleSlides.at(-1);
  const nextSlide = visibleSlides[slideIndex + 1];
  const maxSteps = currentSlide ? getSlideMaxSteps(currentSlide) : 1;

  const send = (message: PresenterSyncMessage) => channelRef.current?.postMessage(message);

  useEffect(() => {
    const host = stageHostRef.current;
    if (!host) return;
    const measure = () => {
      const inset = isPresenter ? 48 : 0;
      setScale(Math.max(0.01, Math.min((host.clientWidth - inset) / SLIDE_WIDTH, (host.clientHeight - inset) / stageHeight)));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    measure();
    return () => observer.disconnect();
  }, [stageHeight, isPresenter]);

  useEffect(() => {
    const host = nextHostRef.current;
    if (!host || !nextSlide) return;
    const observer = new ResizeObserver(() => setNextScale(Math.max(0.01, host.clientWidth / SLIDE_WIDTH)));
    observer.observe(host);
    return () => observer.disconnect();
  }, [nextSlide]);

  useEffect(() => {
    if (!isPresenter) return;
    const timer = setInterval(() => setElapsedSec((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [isPresenter]);

  useEffect(() => {
    if ((!isPresenter && !mirror) || typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(`dsh-craft-presenter:${artifactId}`);
    channelRef.current = channel;
    channel.onmessage = (event) => {
      const msg = event.data as PresenterSyncMessage;
      if (isPresenter) {
        if (msg.type === 'AUDIENCE_READY') {
          setAudienceConnected(true);
          channel.postMessage({ type: 'SYNC_STATE', ...positionRef.current } satisfies PresenterSyncMessage);
        } else if (msg.type === 'AUDIENCE_LEFT') {
          setAudienceConnected(false);
        }
        return;
      }
      if (msg.type === 'SYNC_STATE') {
        setSlideIndex(msg.slideIndex);
        setStepIndex(msg.stepIndex);
      } else if (msg.type === 'LASER') {
        setLaser(msg.point);
      } else if (msg.type === 'INK_ADD') {
        setInks((prev) => ({ ...prev, [msg.slideId]: [...(prev[msg.slideId] ?? []), msg.stroke] }));
      } else if (msg.type === 'INK_RESET') {
        setInks((prev) => ({ ...prev, [msg.slideId]: [] }));
      } else if (msg.type === 'PRESENTATION_END') {
        setPresentationEnded(true);
        window.close();
      }
    };
    const announceExit = () => channel.postMessage({ type: 'AUDIENCE_LEFT' } satisfies PresenterSyncMessage);
    if (mirror) {
      channel.postMessage({ type: 'AUDIENCE_READY' } satisfies PresenterSyncMessage);
      window.addEventListener('pagehide', announceExit);
    }
    return () => {
      window.removeEventListener('pagehide', announceExit);
      if (isPresenter) popupRef.current?.close();
      channel.close();
      channelRef.current = null;
    };
  }, [artifactId, isPresenter, mirror]);

  const navigate = (index: number, step: number) => {
    setSlideIndex(index);
    setStepIndex(step);
    const slide = visibleSlides[index];
    if (slide) onSelectSlide?.(slide.slideId);
    send({ type: 'SYNC_STATE', slideIndex: index, stepIndex: step });
  };

  const next = () => {
    if (stepIndex < maxSteps) navigate(slideIndex, stepIndex + 1);
    else if (nextSlide) navigate(slideIndex + 1, 1);
  };

  const previous = () => {
    if (stepIndex > 1) navigate(slideIndex, stepIndex - 1);
    else if (slideIndex > 0) navigate(slideIndex - 1, getSlideMaxSteps(visibleSlides[slideIndex - 1]!));
  };

  const close = () => {
    if (isPresenter) send({ type: 'PRESENTATION_END' });
    onClose?.();
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.matches('input, textarea, [contenteditable="true"]')) return;
      if (event.key === 'Escape') close();
      if (mirror || (event.key === ' ' && target instanceof HTMLButtonElement)) return;
      if (event.key === 'ArrowRight' || event.key === ' ') {
        event.preventDefault();
        next();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        previous();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const clearInk = () => {
    if (!currentSlide) return;
    setInks((prev) => ({ ...prev, [currentSlide.slideId]: [] }));
    send({ type: 'INK_RESET', slideId: currentSlide.slideId });
  };

  const pointerCoordinates = (event: React.PointerEvent): Point | undefined => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) return;
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    if (x >= 0 && x <= 1 && y >= 0 && y <= 1) return [x * SLIDE_WIDTH, y * stageHeight];
  };

  const stage = (
    <div
      ref={stageHostRef}
      className="adk-present-stage"
      data-tool={tool}
      onPointerDown={(event) => {
        if (mirror || tool !== 'pen' || event.button !== 0) return;
        const point = pointerCoordinates(event);
        if (!point) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drawingRef.current = [point];
        setDraftInk([point]);
      }}
      onPointerMove={(event) => {
        if (mirror || tool === 'none') return;
        const point = pointerCoordinates(event);
        if (tool === 'laser') {
          const position = point ? { x: point[0], y: point[1] } : null;
          setLaser(position);
          send({ type: 'LASER', point: position });
        } else if (point && drawingRef.current) {
          drawingRef.current.push(point);
          setDraftInk([...drawingRef.current]);
        }
      }}
      onPointerUp={() => {
        const points = drawingRef.current;
        if (!currentSlide || !points) return;
        drawingRef.current = null;
        setDraftInk([]);
        if (points.length < 2) return;
        const stroke = { color: '#ef4444', points };
        setInks((prev) => ({ ...prev, [currentSlide.slideId]: [...(prev[currentSlide.slideId] ?? []), stroke] }));
        send({ type: 'INK_ADD', slideId: currentSlide.slideId, stroke });
      }}
      onPointerCancel={() => {
        drawingRef.current = null;
        setDraftInk([]);
      }}
      onPointerLeave={() => {
        if (tool !== 'laser') return;
        setLaser(null);
        send({ type: 'LASER', point: null });
      }}
    >
      {presentationEnded || !currentSlide ? (
        <div className="adk-present-message" role="status">
          {presentationEnded ? '放映已结束' : '没有可放映的幻灯片'}
        </div>
      ) : (
        <SlideStaticStage slide={currentSlide} payload={payload} stepIndex={stepIndex}
          autoWhiteboards={autoWhiteboards} scale={scale} canvasRef={canvasRef}
          pageNumber={payload.slides.indexOf(currentSlide) + 1}>
          <svg viewBox={`0 0 ${SLIDE_WIDTH} ${stageHeight}`} className="adk-slide-ink" aria-hidden="true">
            {[...(inks[currentSlide.slideId] ?? []), { points: draftInk, color: '#ef4444' }].map((stroke, index) =>
              stroke.points.length > 1 && <polyline key={index} points={stroke.points.map((p) => p.join(',')).join(' ')}
                fill="none" stroke={stroke.color} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />)}
            {laser && <circle cx={laser.x} cy={laser.y} r={7} fill="#ef4444" />}
          </svg>
        </SlideStaticStage>
      )}
    </div>
  );

  const previousButton = <button type="button" className="adk-btn adk-btn-ghost adk-btn-icon"
    aria-label="上一页或上一步" disabled={slideIndex === 0 && stepIndex === 1} onClick={previous}>
    <IconChevronLeft size={16} />
  </button>;
  const nextButton = <button type="button" className="adk-btn adk-btn-ghost adk-btn-icon"
    aria-label="下一页或下一步" disabled={!nextSlide && stepIndex >= maxSteps} onClick={next}>
    <IconChevronRight size={16} />
  </button>;
  const penButton = <button type="button" className="adk-btn adk-btn-ghost"
    aria-pressed={tool === 'pen'} onClick={() => setTool(tool === 'pen' ? 'none' : 'pen')}>画笔</button>;
  const clearButton = <button type="button" className="adk-btn adk-btn-ghost"
    disabled={!currentSlide || !(inks[currentSlide.slideId]?.length)} onClick={clearInk}>清空笔迹</button>;
  const elapsed = [Math.floor(elapsedSec / 60), elapsedSec % 60].map((n) => String(n).padStart(2, '0')).join(':');

  if (!isPresenter) {
    return renderBodyPortal(
      <div className="adk-audience-stage" role="region" aria-label="幻灯片放映">
        {stage}
        {!mirror && (
          <div className="adk-audience-controls" role="toolbar" aria-label="放映控制">
            {previousButton}
            <span>{currentSlide ? slideIndex + 1 : 0} / {visibleSlides.length}</span>
            {nextButton}
            {penButton}
            {clearButton}
            <button type="button" className="adk-btn adk-btn-ghost adk-btn-icon" aria-label="结束放映" onClick={close}>
              <IconClose size={16} />
            </button>
          </div>
        )}
      </div>,
    );
  }

  const presenter = (
    <div className={inline ? 'adk-presenter' : 'adk-presenter adk-presenter-overlay'} aria-label="演讲者模式">
      <div className="adk-slides-toolbar">
        <strong className="adk-slide-toolbar-title">{title}</strong>
        <div className="adk-presenter-tools">
          <span role="status" className="adk-presenter-connection" data-connected={audienceConnected}>
            {popupBlocked ? '放映窗口被浏览器拦截' : audienceConnected ? '放映窗口已连接' : '放映窗口未连接'}
          </span>
          <button type="button" className="adk-btn adk-btn-sm" onClick={() => {
            const popup = onOpenAudience?.(slideIndex) ?? null;
            setPopupBlocked(!popup);
            if (popup) {
              popupRef.current = popup;
              popup.focus();
            }
          }}>
            {audienceConnected ? '显示放映窗口' : '打开放映窗口'}
          </button>
        </div>
        <div className="adk-presenter-tools adk-presenter-actions">
          {previousButton}
          <span className="adk-presenter-page">{currentSlide ? slideIndex + 1 : 0} / {visibleSlides.length}</span>
          {nextButton}
          <button type="button" className="adk-btn adk-btn-ghost" aria-pressed={tool === 'laser'}
            onClick={() => {
              setLaser(null);
              send({ type: 'LASER', point: null });
              setTool(tool === 'laser' ? 'none' : 'laser');
            }}>激光笔</button>
          {penButton}
          {clearButton}
          <button type="button" className="adk-btn adk-btn-sm adk-tabular" aria-label="计时归零"
            onClick={() => setElapsedSec(0)}>{elapsed}</button>
          <button type="button" className="adk-btn adk-btn-sm" onClick={close}>结束放映</button>
        </div>
      </div>

      <div className="adk-presenter-body">
        {stage}
        <aside className="adk-presenter-rail">
          <section>
            <h3>下一页</h3>
            {nextSlide ? (
              <div className="adk-presenter-next" ref={nextHostRef} style={{ aspectRatio: `${SLIDE_WIDTH} / ${stageHeight}` }}>
                <SlideStaticStage slide={nextSlide} payload={payload} stepIndex={1}
                  autoWhiteboards={autoWhiteboards} scale={nextScale} pageNumber={payload.slides.indexOf(nextSlide) + 1} />
              </div>
            ) : <p>已到最后一页</p>}
          </section>
          <section className="adk-presenter-notes">
            <h3>备注</h3>
            <p>{currentSlide?.notes.trim() || '本页暂无备注'}</p>
          </section>
        </aside>
      </div>
      {currentSlide && <SlideFilmstrip slides={visibleSlides} payload={payload} currentId={currentSlide.slideId}
        autoWhiteboards={autoWhiteboards}
        onSelect={(id) => navigate(visibleSlides.findIndex((slide) => slide.slideId === id), 1)} />}
    </div>
  );
  return inline ? presenter : renderBodyPortal(presenter);
};
