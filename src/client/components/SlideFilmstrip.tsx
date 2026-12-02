import React, { useEffect, useRef } from 'react';
import type { Slide, SlidesPayload } from '../../shared/schema.js';
import { getSlideHeight, getSlideMaxSteps, SlideStaticStage } from './SlideStage.js';

interface SlideFilmstripProps {
  slides: Slide[];
  payload: SlidesPayload;
  currentId: string;
  onSelect: (id: string) => void;
  autoWhiteboards?: Record<string, unknown>;
  overflowSlides?: ReadonlySet<string>;
}

export const SlideFilmstrip: React.FC<SlideFilmstripProps> = ({
  slides, payload, currentId, onSelect, autoWhiteboards, overflowSlides,
}) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector('[aria-current="page"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [currentId]);

  return (
    <div className="adk-filmstrip" ref={ref} role="group" aria-label="幻灯片胶片带">
      {slides.map((slide, i) => {
        const page = payload.slides.indexOf(slide) + 1;
        const group = slide.groupId && slide.groupId !== slides[i - 1]?.groupId
          ? payload.groups.find((item) => item.id === slide.groupId)?.title ?? slide.groupId
          : undefined;
        return (
          <button
            key={slide.slideId}
            type="button"
            className="adk-film-item"
            aria-label={`第 ${page} 页${slide.title ? `：${slide.title}` : ''}`}
            aria-current={slide.slideId === currentId ? 'page' : undefined}
            data-active={slide.slideId === currentId}
            data-hidden={slide.hidden}
            onClick={() => onSelect(slide.slideId)}
          >
            <span className="adk-film-group-divider" title={group}>{group}</span>
            <div className="adk-film-frame" style={{ height: getSlideHeight(payload) * 0.1 }}>
              <SlideStaticStage slide={slide} payload={payload} stepIndex={getSlideMaxSteps(slide)}
                autoWhiteboards={autoWhiteboards} scale={0.098} />
            </div>
            <span className="adk-film-label adk-tabular">
              {page}
              {overflowSlides?.has(slide.slideId) && <span className="adk-film-overflow" title="内容溢出" />}
            </span>
          </button>
        );
      })}
    </div>
  );
};
