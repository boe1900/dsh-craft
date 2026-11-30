import type { SlidesPayload } from '../../shared/schema.js';

/**
 * Print-based PDF exporter using dedicated 1280×720 page breaks and skipping hidden slides.
 */
export function exportSlidesToPdf(title: string, payload: SlidesPayload): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  const visible = payload.slides.filter((s) => !s.hidden);
  const existing = document.getElementById('adk-print-root');
  if (existing) existing.remove();

  const root = document.createElement('div');
  root.id = 'adk-print-root';

  for (const slide of visible) {
    const page = document.createElement('section');
    page.className = 'adk-print-slide adk-slide-canvas';
    page.dataset.theme = payload.theme === 'dark' ? 'dark' : 'light';

    for (const block of slide.blocks) {
      const el = document.createElement('div');
      el.style.whiteSpace = 'pre-wrap';
      if (block.type === 'title') {
        el.style.fontSize = `${block.style?.size ?? 44}px`;
        el.style.fontWeight = String(block.style?.weight ?? 700);
      } else if (block.type === 'subtitle') {
        el.style.fontSize = `${block.style?.size ?? 24}px`;
        el.style.opacity = '0.8';
      } else {
        el.style.fontSize = `${block.style?.size ?? 20}px`;
      }
      if (block.type === 'bullets' && block.items?.length) {
        el.textContent = block.items.map((it) => `• ${it}`).join('\n');
      } else {
        el.textContent = block.content;
      }
      page.appendChild(el);
    }
    root.appendChild(page);
  }

  const prevTitle = document.title;
  document.title = title;
  document.body.appendChild(root);

  const cleanup = () => {
    root.remove();
    document.title = prevTitle;
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
}
