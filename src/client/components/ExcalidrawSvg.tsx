import React from 'react';
import { sanitizeSvgMarkup } from '../../shared/doc-xml.js';

export interface ExcalidrawElementLike {
  id: string;
  type: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  strokeColor?: string;
  backgroundColor?: string;
  strokeWidth?: number;
  strokeStyle?: string;
  opacity?: number;
  isDeleted?: boolean;
  frameId?: string | null;
  name?: string;
  text?: string;
  fontSize?: number;
  containerId?: string | null;
  points?: Array<[number, number]>;
  startArrowhead?: string | null;
  endArrowhead?: string | null;
  svg?: string;
  richText?: {
    root?: {
      children?: Array<{
        type?: string;
        children?: Array<{
          type?: string;
          text?: string;
          children?: Array<{ text?: string }>;
        }>;
      }>;
    };
  };
}

export function extractExcalidrawElements(
  scene: Record<string, unknown> | undefined,
  frameId?: string,
): ExcalidrawElementLike[] {
  const raw = (Array.isArray((scene as { elements?: unknown[] } | undefined)?.elements)
    ? (scene as { elements: ExcalidrawElementLike[] }).elements
    : []
  ).filter((e) => !e.isDeleted);

  if (!frameId) return raw;
  const targetFrame = raw.find((e) => e.id === frameId && e.type === 'frame');
  if (!targetFrame) return raw;
  return raw.filter((e) => e.id === targetFrame.id || e.frameId === targetFrame.id);
}

export function computeExcalidrawBounds(elements: ExcalidrawElementLike[]): {
  vbX: number;
  vbY: number;
  vbW: number;
  vbH: number;
} {
  if (elements.length === 0) {
    return { vbX: 0, vbY: 0, vbW: 800, vbH: 480 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of elements) {
    const w = el.width ?? 0;
    const h = el.height ?? 0;
    minX = Math.min(minX, el.x);
    minY = Math.min(minY, el.y);
    maxX = Math.max(maxX, el.x + Math.max(w, 0));
    maxY = Math.max(maxY, el.y + Math.max(h, 0));
    if (el.points) {
      for (const [px, py] of el.points) {
        minX = Math.min(minX, el.x + px);
        minY = Math.min(minY, el.y + py);
        maxX = Math.max(maxX, el.x + px);
        maxY = Math.max(maxY, el.y + py);
      }
    }
  }
  const pad = 28;
  const vbX = (Number.isFinite(minX) ? minX : 0) - pad;
  const vbY = (Number.isFinite(minY) ? minY : 0) - pad;
  const vbW = Math.max(240, (Number.isFinite(maxX) ? maxX - minX : 600) + pad * 2);
  const vbH = Math.max(160, (Number.isFinite(maxY) ? maxY - minY : 320) + pad * 2);
  return { vbX, vbY, vbW, vbH };
}

function extractRichTextLines(rt: ExcalidrawElementLike['richText']): string[] {
  const out: string[] = [];
  const blocks = rt?.root?.children ?? [];
  for (const blk of blocks) {
    if (blk.type === 'list' && blk.children) {
      blk.children.forEach((li, idx) => {
        const text = (li.children ?? []).map((t) => t.text ?? '').join('');
        if (text) out.push(`${idx + 1}. ${text}`);
      });
    } else if (blk.children) {
      const text = blk.children.map((t) => t.text ?? '').join('');
      if (text) out.push(text);
    }
  }
  return out;
}

export const ExcalidrawSvgLayers: React.FC<{
  elements: ExcalidrawElementLike[];
  selectedId?: string | null;
  markerId?: string;
  onElementMouseDown?: (e: React.MouseEvent, el: ExcalidrawElementLike) => void;
  onElementDoubleClick?: (e: React.MouseEvent, el: ExcalidrawElementLike) => void;
}> = ({
  elements,
  selectedId,
  markerId = 'adk-ex-arrow',
  onElementMouseDown,
  onElementDoubleClick,
}) => (
  <>
    <defs>
      <marker
        id={markerId}
        viewBox="0 0 10 10"
        refX="8"
        refY="5"
        markerWidth="6"
        markerHeight="6"
        orient="auto-start-reverse"
      >
        <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#334155" />
      </marker>
    </defs>

    {elements.map((el) => {
      const w = el.width ?? 0;
      const h = el.height ?? 0;
      const stroke =
        el.strokeColor && el.strokeColor !== 'transparent' ? el.strokeColor : '#1e1e1e';
      const fill =
        el.backgroundColor && el.backgroundColor !== 'transparent' ? el.backgroundColor : 'none';
      const sw = el.strokeWidth ?? 1.8;
      const dash =
        el.strokeStyle === 'dashed' ? '6 4' : el.strokeStyle === 'dotted' ? '2 4' : undefined;
      const isSelected = selectedId === el.id;

      const wrapHandlers = (node: React.ReactNode) => (
        <g
          key={el.id}
          opacity={el.opacity !== undefined ? el.opacity / 100 : 1}
          style={onElementMouseDown ? { cursor: 'grab' } : undefined}
          onMouseDown={onElementMouseDown ? (e) => onElementMouseDown(e, el) : undefined}
          onDoubleClick={onElementDoubleClick ? (e) => onElementDoubleClick(e, el) : undefined}
        >
          {node}
          {isSelected && (
            <rect
              x={el.x - 4}
              y={el.y - 4}
              width={Math.max(w, 16) + 8}
              height={Math.max(h, 16) + 8}
              rx={6}
              fill="none"
              stroke="var(--adk-accent)"
              strokeWidth={1.6}
              strokeDasharray="4 3"
              pointerEvents="none"
            />
          )}
        </g>
      );

      if (el.type === 'frame') {
        return wrapHandlers(
          <>
            <rect
              x={el.x}
              y={el.y}
              width={w}
              height={h}
              rx={10}
              fill="none"
              stroke="var(--adk-border-strong)"
              strokeWidth={1.5}
            />
            {el.name && (
              <text x={el.x + 8} y={el.y - 8} fontSize={14} fontWeight={600} fill="var(--adk-ink-2)">
                {el.name}
              </text>
            )}
          </>,
        );
      }

      if (el.type === 'rectangle') {
        return wrapHandlers(
          <rect
            x={el.x}
            y={el.y}
            width={w}
            height={h}
            rx={10}
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dash}
          />,
        );
      }

      if (el.type === 'diamond') {
        const cx = el.x + w / 2;
        const cy = el.y + h / 2;
        return wrapHandlers(
          <polygon
            points={`${cx},${el.y} ${el.x + w},${cy} ${cx},${el.y + h} ${el.x},${cy}`}
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />,
        );
      }

      if (el.type === 'ellipse') {
        return wrapHandlers(
          <ellipse
            cx={el.x + w / 2}
            cy={el.y + h / 2}
            rx={w / 2}
            ry={h / 2}
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />,
        );
      }

      if ((el.type === 'arrow' || el.type === 'line') && el.points && el.points.length >= 2) {
        const pts = el.points.map(([px, py]) => `${el.x + px},${el.y + py}`).join(' ');
        return wrapHandlers(
          <polyline
            points={pts}
            fill="none"
            stroke={stroke}
            strokeWidth={sw}
            strokeDasharray={dash}
            markerEnd={
              el.type === 'arrow' && el.endArrowhead !== null ? `url(#${markerId})` : undefined
            }
          />,
        );
      }

      if (el.type === 'text' && el.text) {
        const lines = el.text.split('\n');
        const fs = el.fontSize ?? 16;
        const lh = fs * 1.25;
        const totalH = lines.length * lh;
        const startY = el.y + (h > totalH ? (h - totalH) / 2 : 0) + fs;
        return wrapHandlers(
          <text
            x={el.x + w / 2}
            textAnchor="middle"
            fontSize={fs}
            fontWeight={el.containerId ? 600 : 500}
            fill={stroke}
          >
            {lines.map((line, i) => (
              <tspan key={i} x={el.x + w / 2} y={startY + i * lh}>
                {line}
              </tspan>
            ))}
          </text>,
        );
      }

      if (el.type === 'richtext' && el.richText) {
        const rtLines = extractRichTextLines(el.richText);
        return wrapHandlers(
          <>
            <rect
              x={el.x}
              y={el.y}
              width={w}
              height={h}
              rx={10}
              fill={el.backgroundColor ?? '#ffffff'}
              stroke="var(--adk-border-strong)"
              strokeWidth={1.5}
            />
            {rtLines.map((ln, idx) => (
              <text key={idx} x={el.x + 14} y={el.y + 24 + idx * 20} fontSize={13.5} fill="#18181b">
                {ln}
              </text>
            ))}
          </>,
        );
      }

      if (el.type === 'svg' && el.svg) {
        return wrapHandlers(
          <foreignObject x={el.x} y={el.y} width={w} height={h}>
            <div dangerouslySetInnerHTML={{ __html: sanitizeSvgMarkup(el.svg) }} />
          </foreignObject>,
        );
      }

      return null;
    })}
  </>
);
