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
  content?: ExcalidrawElementLike['richText'];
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

interface LexicalTextRun {
  type?: string;
  text?: string;
  format?: number;
}

interface LexicalBlockNode {
  type?: string;
  listType?: string;
  children?: Array<
    LexicalTextRun & {
      type?: string;
      children?: LexicalTextRun[];
    }
  >;
}

function renderLexicalRunsHtml(runs: LexicalTextRun[] = []): React.ReactNode {
  return runs.map((r, i) => {
    const txt = r.text ?? '';
    const fmt = r.format ?? 0;
    let node: React.ReactNode = txt;
    if (fmt & 16) {
      node = (
        <code
          style={{
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: '0.88em',
            padding: '1px 4px',
            borderRadius: 4,
            background: 'rgba(15, 23, 42, 0.06)',
          }}
        >
          {node}
        </code>
      );
    }
    if (fmt & 1) node = <strong>{node}</strong>;
    if (fmt & 2) node = <em>{node}</em>;
    return <React.Fragment key={i}>{node}</React.Fragment>;
  });
}

export const ExcalidrawSvgLayers: React.FC<{
  elements: ExcalidrawElementLike[];
  selectedId?: string | null;
  markerId?: string;
  onElementMouseDown?: (e: React.MouseEvent, el: ExcalidrawElementLike) => void;
  onCommentElement?: (elementId: string, label: string) => void;
  commentedElementIds?: ReadonlySet<string>;
  onElementDoubleClick?: (e: React.MouseEvent, el: ExcalidrawElementLike) => void;
}> = ({
  elements,
  selectedId,
  markerId = 'adk-ex-arrow',
  onElementMouseDown,
  onElementDoubleClick,
  onCommentElement,
  commentedElementIds,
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

      const commented = commentedElementIds?.has(el.id);
      const boundLabel = onCommentElement && elements.find((item) => item.containerId === el.id)?.text;
      const label = el.text ?? boundLabel ?? el.name ?? el.id;
      const wrapHandlers = (node: React.ReactNode) => (
        <g
          key={el.id}
          role={onCommentElement ? 'button' : undefined}
          tabIndex={onCommentElement ? 0 : undefined}
          aria-label={onCommentElement ? `批注 ${label}` : undefined}
          className={commented ? 'adk-diagram-target adk-diagram-commented' : onCommentElement ? 'adk-diagram-target' : undefined}
          onClick={onCommentElement ? () => onCommentElement(el.containerId ?? el.id, label) : undefined}
          onKeyDown={onCommentElement ? (event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            onCommentElement(el.containerId ?? el.id, label);
          } : undefined}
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

      const richText = el.richText ?? el.content;
      if (el.type === 'richtext' && Array.isArray(richText?.root?.children)) {
        const blocks: LexicalBlockNode[] = richText.root.children;
        return wrapHandlers(
          <>
            <rect
              x={el.x}
              y={el.y}
              width={w}
              height={h}
              rx={10}
              fill={el.backgroundColor && el.backgroundColor !== 'transparent' ? el.backgroundColor : '#ffffff'}
              stroke="rgba(15, 23, 42, 0.14)"
              strokeWidth={1.3}
            />
            <foreignObject x={el.x} y={el.y} width={w} height={h}>
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  padding: '10px 14px',
                  boxSizing: 'border-box',
                  fontSize: 13,
                  lineHeight: 1.55,
                  color: '#18181b',
                  overflow: 'hidden',
                  fontFamily: 'inherit',
                }}
              >
                {blocks.map((blk, bIdx) => {
                  if (blk.type === 'list' && blk.children) {
                    return (
                      <ul key={bIdx} style={{ margin: '4px 0 0', paddingLeft: 16 }}>
                        {blk.children.map((li, lIdx) => (
                          <li key={lIdx} style={{ marginBottom: 2 }}>
                            {renderLexicalRunsHtml(li.children ?? [])}
                          </li>
                        ))}
                      </ul>
                    );
                  }
                  return (
                    <div key={bIdx} style={{ fontWeight: bIdx === 0 ? 600 : 400 }}>
                      {renderLexicalRunsHtml((blk.children ?? []) as LexicalTextRun[])}
                    </div>
                  );
                })}
              </div>
            </foreignObject>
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
