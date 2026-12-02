import React from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { getSlideHeight, getSlideMaxSteps, SLIDE_WIDTH, SlideStaticStage } from '../components/SlideStage.js';
import type { SlidesPayload } from '../../shared/schema.js';

export async function exportSlidePages(
  title: string,
  payload: SlidesPayload,
  format: 'pdf' | 'step-pdf' | 'png',
  autoWhiteboards?: Record<string, unknown>,
): Promise<void> {
  if (document.getElementById('adk-print-root')) return;
  const slides = payload.slides.filter((slide) => !slide.hidden);
  const holder = document.createElement('div');
  holder.id = 'adk-print-root';
  holder.setAttribute('aria-hidden', 'true');
  document.body.append(holder);
  const root = createRoot(holder);
  const previousTitle = document.title;

  const cleanup = () => {
    window.removeEventListener('afterprint', cleanup);
    root.unmount();
    holder.remove();
    document.title = previousTitle;
  };

  try {
    flushSync(() => root.render(
      <>
        <style>{`@page { size: ${SLIDE_WIDTH}px ${getSlideHeight(payload)}px; margin: 0; }`}</style>
        {slides.flatMap((slide) => {
          const max = getSlideMaxSteps(slide);
          const steps = format === 'step-pdf' ? Array.from({ length: max }, (_, i) => i + 1) : [max];
          return steps.map((stepIndex) => (
            <section className="adk-print-slide" key={`${slide.slideId}:${stepIndex}`}>
              <SlideStaticStage slide={slide} payload={payload} stepIndex={stepIndex}
                autoWhiteboards={autoWhiteboards} pageNumber={payload.slides.indexOf(slide) + 1} />
            </section>
          ));
        })}
      </>,
    ));
    await Promise.all([...holder.querySelectorAll('img')].map((image) => image.decode().catch(() => {})));
    await document.fonts.ready;

    if (format === 'png') {
      const [{ toBlob }, { default: JSZip }] = await Promise.all([import('html-to-image'), import('jszip')]);
      const zip = new JSZip();
      const pages = holder.querySelectorAll<HTMLElement>('.adk-slide-canvas');
      for (const [index, page] of pages.entries()) {
        const image = await toBlob(page, { pixelRatio: 1, width: SLIDE_WIDTH, height: getSlideHeight(payload) });
        if (!image) throw new Error('无法生成幻灯片图片');
        zip.file(`slide-${String(index + 1).padStart(2, '0')}.png`, image);
      }
      const url = URL.createObjectURL(await zip.generateAsync({ type: 'blob' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${title || 'slides'}-png.zip`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      cleanup();
      return;
    }

    document.title = title;
    window.addEventListener('afterprint', cleanup, { once: true });
    window.print();
  } catch (error) {
    cleanup();
    throw error;
  }
}
