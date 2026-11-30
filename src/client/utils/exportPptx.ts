import PptxGenJS from 'pptxgenjs';
import type { Slide, SlideBlock, SlidesPayload } from '../../shared/schema.js';

const SLIDE_W_IN = 10;
const SLIDE_H_IN_16_9 = 5.625;
const SLIDE_H_IN_4_3 = 7.5;

function pxToInX(px: number): number {
  return (px / 1280) * SLIDE_W_IN;
}

function pxToInY(px: number, slideHIn: number): number {
  return (px / 720) * slideHIn;
}

function resolveColorHex(
  ref: string | undefined,
  isDark: boolean,
  accent: string,
  fallback: string,
): string {
  const clean = (hex: string) => hex.replace(/^#/, '').slice(0, 6);
  if (!ref) return clean(fallback);
  switch (ref) {
    case 'paper':
      return isDark ? '14171F' : 'FAF8F5';
    case 'surface':
      return isDark ? '1E222D' : 'FFFFFF';
    case 'ink':
      return isDark ? 'F4F4F5' : '18181B';
    case 'muted':
      return isDark ? 'A1A1AA' : '52525B';
    case 'faint':
      return isDark ? '71717A' : 'A1A1AA';
    case 'accent':
      return clean(accent);
    case 'info':
      return '0EA5E9';
    default:
      return clean(ref);
  }
}

function defaultSlotBox(
  slide: Slide,
  block: SlideBlock,
  indexInSlot: number,
  slideHIn: number,
): { x: number; y: number; w: number; h: number } {
  if (slide.free && block.style?.x !== undefined && block.style?.y !== undefined) {
    const x = pxToInX(block.style.x);
    const y = pxToInY(block.style.y, slideHIn);
    const rawW =
      block.style.w === 'fill'
        ? 1280 - 72 - block.style.x
        : (block.style.w ?? 520);
    const rawH = block.style.h ?? 120;
    return {
      x,
      y,
      w: Math.max(0.6, pxToInX(rawW)),
      h: Math.max(0.4, pxToInY(rawH, slideHIn)),
    };
  }

  if (slide.layout === 'cover') {
    if (block.type === 'label') return { x: 0.8, y: 1.3, w: 8.4, h: 0.4 };
    if (block.type === 'title') return { x: 0.8, y: 1.9, w: 8.4, h: 1.4 };
    return { x: 0.8, y: 3.4 + indexInSlot * 0.6, w: 8.4, h: 0.9 };
  }

  if (block.type === 'title' || block.slot === 'header') {
    return { x: 0.65, y: 0.45, w: 8.7, h: 0.8 };
  }
  if (block.slot === 'left') {
    return { x: 0.65, y: 1.4 + indexInSlot * 1.1, w: 4.15, h: 1.0 };
  }
  if (block.slot === 'right') {
    return { x: 5.2, y: 1.4 + indexInSlot * 1.1, w: 4.15, h: 1.0 };
  }
  return { x: 0.65, y: 1.4 + indexInSlot * 1.05, w: 8.7, h: 1.0 };
}

/**
 * Pure TypeScript client-side exporter producing an editable `.pptx` file
 * via `pptxgenjs`, skipping hidden slides and attaching speaker notes.
 */
export async function exportSlidesToPptx(
  title: string,
  payload: SlidesPayload,
): Promise<void> {
  const pptx = new PptxGenJS();
  pptx.title = title;
  const is43 = payload.aspectRatio === '4:3';
  pptx.layout = is43 ? 'LAYOUT_4x3' : 'LAYOUT_16x9';
  const slideHIn = is43 ? SLIDE_H_IN_4_3 : SLIDE_H_IN_16_9;

  const isDark =
    payload.theme === 'dark' ||
    (payload.theme === 'auto' &&
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches);

  const bgHex = isDark ? '14171F' : 'FAF8F5';
  const fgHex = isDark ? 'F4F4F5' : '18181B';
  const surfaceHex = isDark ? '1E222D' : 'FFFFFF';

  const visibleSlides = payload.slides.filter((s) => !s.hidden);

  for (const s of visibleSlides) {
    const slide = pptx.addSlide();
    slide.background = { color: bgHex };

    const slotCounters = new Map<string, number>();
    for (const block of s.blocks) {
      const slotKey = block.slot;
      const idx = slotCounters.get(slotKey) ?? 0;
      slotCounters.set(slotKey, idx + 1);
      const box = defaultSlotBox(s, block, idx, slideHIn);

      const fontSizePt = block.style?.size
        ? Math.max(8, Math.round(block.style.size * 0.72))
        : block.type === 'title'
          ? 28
          : block.type === 'subtitle'
            ? 18
            : block.type === 'label'
              ? 11
              : 14;

      const textColor = resolveColorHex(block.style?.color, isDark, payload.accentColor, `#${fgHex}`);
      const align = block.style?.align === 'justify' ? 'left' : (block.style?.align ?? 'left');

      if (block.type === 'bullets' && block.items?.length) {
        slide.addText(
          block.items.map((item) => ({ text: item, options: { bullet: true } })),
          {
            x: box.x,
            y: box.y,
            w: box.w,
            h: Math.max(box.h, block.items.length * 0.36),
            fontSize: fontSizePt,
            color: textColor,
            align,
            valign: 'top',
          },
        );
      } else if (block.type === 'code' || block.type === 'magic_move') {
        const codeText =
          block.type === 'magic_move' && block.magicSteps?.length
            ? block.magicSteps[block.magicSteps.length - 1]!
            : block.content;
        slide.addShape(pptx.ShapeType.roundRect, {
          x: box.x,
          y: box.y,
          w: box.w,
          h: Math.max(box.h, 1.8),
          fill: { color: surfaceHex },
          line: { color: '4B5563', width: 1 },
        });
        slide.addText(codeText, {
          x: box.x + 0.15,
          y: box.y + 0.12,
          w: box.w - 0.3,
          h: Math.max(box.h - 0.24, 1.5),
          fontFace: 'Courier New',
          fontSize: 11,
          color: textColor,
          valign: 'top',
        });
      } else if (block.type === 'metric' || block.type === 'callout') {
        slide.addShape(pptx.ShapeType.roundRect, {
          x: box.x,
          y: box.y,
          w: box.w,
          h: box.h,
          fill: { color: resolveColorHex(block.style?.fill, isDark, payload.accentColor, `#${surfaceHex}`) },
          line: { color: resolveColorHex('accent', isDark, payload.accentColor, '#3186ff'), width: 1 },
        });
        slide.addText(block.content, {
          x: box.x + 0.15,
          y: box.y + 0.1,
          w: box.w - 0.3,
          h: box.h - 0.2,
          fontSize: fontSizePt,
          bold: block.type === 'metric',
          color: textColor,
          align,
          valign: 'middle',
        });
      } else {
        slide.addText(block.content, {
          x: box.x,
          y: box.y,
          w: box.w,
          h: box.h,
          fontSize: fontSizePt,
          bold: block.type === 'title' || (block.style?.weight ?? 400) >= 600,
          color: textColor,
          align,
          valign: 'top',
        });
      }
    }

    if (s.notes.trim().length > 0) {
      slide.addNotes(s.notes);
    }
  }

  const safeName = title.replace(/[^a-zA-Z0-9\u4e00-\u9fa5_-]+/g, '_') || 'slides';
  await pptx.writeFile({ fileName: `${safeName}.pptx` });
}
