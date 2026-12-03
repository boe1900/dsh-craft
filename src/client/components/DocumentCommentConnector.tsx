import React, { useLayoutEffect, useRef } from 'react';
import type { DocumentCommentPosition } from './DocumentView.js';

export const DocumentCommentConnector: React.FC<{
  frameRef: { current: HTMLIFrameElement | null };
  position: DocumentCommentPosition;
}> = ({ frameRef, position }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const { commentId, point } = position;

  useLayoutEffect(() => {
    const svg = svgRef.current;
    const body = svg?.parentElement;
    const iframe = frameRef.current;
    if (!svg || !body || !iframe || !point) return;
    const list = body.querySelector('[data-comment-list]');
    const card = list?.querySelector(`[data-comment-card="${CSS.escape(commentId)}"]`);
    if (!list || !card) return;
    const path = svg.querySelector('path')!;
    const [start, end] = svg.querySelectorAll('circle');
    let frame = 0;
    const draw = () => {
      const workspace = body.getBoundingClientRect();
      const frameRect = iframe.getBoundingClientRect();
      const listRect = list.getBoundingClientRect();
      const cardRect = card.getBoundingClientRect();
      const x1 = frameRect.left + point.x - workspace.left;
      const y1 = frameRect.top + point.y - workspace.top;
      const x2 = cardRect.left - workspace.left - 2;
      const cardTop = Math.max(cardRect.top, listRect.top);
      const cardBottom = Math.min(cardRect.bottom, listRect.bottom);
      const y2 = Math.min(Math.max(cardRect.top + 26, cardTop + 3), cardBottom - 3) - workspace.top;
      const visible = body.clientWidth >= 1100 && x2 > x1 + 6 && cardBottom > cardTop + 6
        && y1 >= 0 && y1 < workspace.height;
      svg.style.visibility = visible ? 'visible' : 'hidden';
      if (!visible) return;
      const bend = (x2 - x1) * 0.45;
      path.setAttribute('d', `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`);
      start?.setAttribute('cx', String(x1));
      start?.setAttribute('cy', String(y1));
      end?.setAttribute('cx', String(x2));
      end?.setAttribute('cy', String(y2));
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    const resize = new ResizeObserver(schedule);
    [body, iframe, list, card].forEach((element) => resize.observe(element));
    list.addEventListener('scroll', schedule, { passive: true });
    draw();
    return () => {
      resize.disconnect();
      list.removeEventListener('scroll', schedule);
      cancelAnimationFrame(frame);
      svg.style.visibility = 'hidden';
    };
  }, [frameRef, commentId, point]);

  return (
    <svg ref={svgRef} className="adk-doc-comment-connector" aria-hidden="true">
      <path fill="none" stroke="currentColor" strokeWidth="1.75" strokeDasharray="4 3" />
      <circle r="3" fill="currentColor" />
      <circle r="3" fill="currentColor" />
    </svg>
  );
};
