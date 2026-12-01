import React, { useMemo, useState } from 'react';
import {
  decodeXmlEntities,
  parseRefAttrs,
  parseXmlFragment,
  type XmlNode,
} from '../../shared/doc-xml.js';
import type { DocAsk, DocRef } from '../../shared/schema.js';
import { IconArrowUpRight, IconCheck, IconExpand } from './CraftIcons.js';

// ============================================================================
// 1. MathML TeX Renderer (Zero External Font / Bundle Overhead)
// ============================================================================

const TEX_SYMBOLS: Record<string, string> = {
  '\\min': 'min',
  '\\max': 'max',
  '\\log': 'log',
  '\\ln': 'ln',
  '\\exp': 'exp',
  '\\sin': 'sin',
  '\\cos': 'cos',
  '\\lim': 'lim',
  '\\cdot': '·',
  '\\times': '×',
  '\\div': '÷',
  '\\pm': '±',
  '\\le': '≤',
  '\\leq': '≤',
  '\\ge': '≥',
  '\\geq': '≥',
  '\\neq': '≠',
  '\\ne': '≠',
  '\\approx': '≈',
  '\\equiv': '≡',
  '\\to': '→',
  '\\rightarrow': '→',
  '\\leftarrow': '←',
  '\\Rightarrow': '⇒',
  '\\infty': '∞',
  '\\sum': '∑',
  '\\prod': '∏',
  '\\alpha': 'α',
  '\\beta': 'β',
  '\\gamma': 'γ',
  '\\delta': 'δ',
  '\\epsilon': 'ε',
  '\\theta': 'θ',
  '\\lambda': 'λ',
  '\\mu': 'μ',
  '\\pi': 'π',
  '\\sigma': 'σ',
  '\\tau': 'τ',
  '\\phi': 'φ',
  '\\omega': 'ω',
  '\\Delta': 'Δ',
  '\\Sigma': 'Σ',
  '\\Omega': 'Ω',
  '\\ ': ' ',
  '\\,': ' ',
  '\\;': ' ',
};

function formatMathUnicode(tex: string): string {
  let out = tex.trim();
  for (const [cmd, sym] of Object.entries(TEX_SYMBOLS)) {
    out = out.split(cmd).join(sym);
  }
  out = out.replace(/\\text\{([^}]*)\}/g, '$1');
  out = out.replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1)/($2)');
  out = out.replace(/\\sqrt\{([^}]*)\}/g, '√($1)');
  out = out.replace(/\\left\(/g, '(').replace(/\\right\)/g, ')');
  out = out.replace(/\\left\[/g, '[').replace(/\\right\]/g, ']');
  return out;
}

export const MathExpr: React.FC<{ tex: string; display?: boolean }> = ({ tex, display }) => {
  const formatted = useMemo(() => {
    const clean = formatMathUnicode(tex);
    // Split base_{sub} and base^{sup} cleanly into JSX spans for crisp rendering across WebViews
    const tokens: React.ReactNode[] = [];
    const re = /([A-Za-z0-9\u0391-\u03C9)+]+)(?:_\{([^}]+)\}|_([A-Za-z0-9])|\^\{([^}]+)\}|\^([A-Za-z0-9]))/g;
    let last = 0;
    let m: RegExpExecArray | null;
    let k = 0;
    while ((m = re.exec(clean)) !== null) {
      if (m.index > last) tokens.push(clean.slice(last, m.index));
      const base = m[1]!;
      const sub = m[2] ?? m[3];
      const sup = m[4] ?? m[5];
      tokens.push(
        <span key={k++}>
          {base}
          {sub && <sub style={{ fontSize: '0.72em', lineHeight: 0 }}>{sub}</sub>}
          {sup && <sup style={{ fontSize: '0.72em', lineHeight: 0 }}>{sup}</sup>}
        </span>,
      );
      last = re.lastIndex;
    }
    if (last < clean.length) tokens.push(clean.slice(last));
    return tokens;
  }, [tex]);

  if (display) {
    return (
      <div className="adk-math-block">
        <span className="adk-math-expr">{formatted}</span>
      </div>
    );
  }
  return <span className="adk-math-inline">{formatted}</span>;
};

// ============================================================================
// 2. Artideck Chart Renderer (<chart><![CDATA[{...}]]></chart>)
// ============================================================================

interface ChartSeriesDef {
  key: string;
  label?: string;
  color?: string;
}

interface ChartRefLine {
  y?: number;
  label?: string;
  color?: string;
}

export interface ArtideckChartSpec {
  version?: number;
  type?: 'bar' | 'line' | 'area' | 'pie';
  title?: string;
  subtitle?: string;
  x?: string;
  series?: ChartSeriesDef[];
  highlight?: string;
  stacked?: boolean;
  format?: { unit?: string; decimals?: number };
  refs?: ChartRefLine[];
  data?: Array<Record<string, unknown>>;
}

const CHART_PALETTE = ['#94a3b8', '#c9643b', '#0f766e', '#3b82f6', '#8b5cf6'];

export const ChartRenderer: React.FC<{ spec?: Record<string, unknown> }> = ({ spec }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const s = (spec ?? {}) as ArtideckChartSpec;
  const rows = Array.isArray(s.data) ? s.data : [];
  const xKey = s.x ?? 'x';
  const series = Array.isArray(s.series) ? s.series : [];
  const refs = Array.isArray(s.refs) ? s.refs : [];
  const unit = s.format?.unit ?? '';
  const decimals = s.format?.decimals ?? 0;

  if (rows.length === 0 || series.length === 0) {
    return (
      <div className="adk-doc-card" style={{ padding: 14, color: 'var(--adk-muted)', fontSize: 12 }}>
        空图表数据 ({s.title ?? 'Chart'})
      </div>
    );
  }

  let maxVal = 0;
  for (const r of rows) {
    for (const ser of series) {
      const v = Number(r[ser.key] ?? 0);
      if (Number.isFinite(v)) maxVal = Math.max(maxVal, v);
    }
  }
  for (const rf of refs) {
    if (typeof rf.y === 'number') maxVal = Math.max(maxVal, rf.y);
  }
  const niceMax = maxVal > 0 ? Math.ceil((maxVal * 1.15) / 10) * 10 : 100;

  const width = 620;
  const height = 250;
  const pad = { top: 22, right: 20, bottom: 38, left: 48 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const seriesColor = (ser: ChartSeriesDef, idx: number): string => {
    if (ser.color) return ser.color;
    if (s.highlight && ser.key === s.highlight) return 'var(--adk-accent)';
    return CHART_PALETTE[idx % CHART_PALETTE.length]!;
  };

  const chartType = s.type ?? 'bar';
  const yToPx = (val: number) => pad.top + plotH - (val / niceMax) * plotH;

  return (
    <div className="adk-doc-card" style={{ padding: '14px 16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
        <div>
          {s.title && <div style={{ fontSize: 13.5, fontWeight: 600 }}>{s.title}</div>}
          {s.subtitle && (
            <div style={{ fontSize: 11.5, color: 'var(--adk-muted)', marginTop: 2 }}>{s.subtitle}</div>
          )}
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 11.5 }}>
          {series.map((ser, idx) => (
            <span key={ser.key} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--adk-ink-2)' }}>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 2,
                  background: seriesColor(ser, idx),
                }}
              />
              {ser.label ?? ser.key}
            </span>
          ))}
        </div>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const val = Math.round(niceMax * t);
          const y = yToPx(val);
          return (
            <g key={t}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="var(--adk-border)"
                strokeDasharray={t === 0 ? undefined : '3 3'}
              />
              <text
                x={pad.left - 8}
                y={y + 3.5}
                textAnchor="end"
                fontSize={10.5}
                fill="var(--adk-muted)"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {val}
              </text>
            </g>
          );
        })}

        {chartType === 'line' || chartType === 'area' ? (
          series.map((ser, sIdx) => {
            const pts = rows.map((r, rIdx) => {
              const x = pad.left + ((rIdx + 0.5) / rows.length) * plotW;
              const y = yToPx(Number(r[ser.key] ?? 0));
              return { x, y, val: Number(r[ser.key] ?? 0) };
            });
            const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');
            const color = seriesColor(ser, sIdx);
            return (
              <g key={ser.key}>
                {chartType === 'area' && (
                  <path
                    d={`${d} L${pts[pts.length - 1]!.x},${pad.top + plotH} L${pts[0]!.x},${pad.top + plotH} Z`}
                    fill={color}
                    opacity={0.14}
                  />
                )}
                <path d={d} fill="none" stroke={color} strokeWidth={2.2} strokeLinejoin="round" />
                {pts.map((p, rIdx) => (
                  <circle
                    key={rIdx}
                    cx={p.x}
                    cy={p.y}
                    r={hoverIdx === rIdx ? 5 : 3.2}
                    fill={color}
                    stroke="var(--adk-surface)"
                    strokeWidth={1.5}
                    onMouseEnter={() => setHoverIdx(rIdx)}
                    onMouseLeave={() => setHoverIdx(null)}
                  />
                ))}
              </g>
            );
          })
        ) : (
          rows.map((r, rIdx) => {
            const catW = plotW / rows.length;
            const groupW = Math.min(catW * 0.68, series.length * 36);
            const barW = Math.max(10, (groupW - (series.length - 1) * 6) / series.length);
            const groupStart = pad.left + rIdx * catW + (catW - groupW) / 2;
            const label = String(r[xKey] ?? '');
            return (
              <g
                key={rIdx}
                onMouseEnter={() => setHoverIdx(rIdx)}
                onMouseLeave={() => setHoverIdx(null)}
              >
                {hoverIdx === rIdx && (
                  <rect
                    x={pad.left + rIdx * catW + 4}
                    y={pad.top}
                    width={catW - 8}
                    height={plotH}
                    rx={6}
                    fill="var(--adk-surface-subtle)"
                  />
                )}
                {series.map((ser, sIdx) => {
                  const val = Number(r[ser.key] ?? 0);
                  const barH = Math.max(2, (val / niceMax) * plotH);
                  const bx = groupStart + sIdx * (barW + 6);
                  const by = pad.top + plotH - barH;
                  const fill = seriesColor(ser, sIdx);
                  return (
                    <g key={ser.key}>
                      <rect
                        x={bx}
                        y={by}
                        width={barW}
                        height={barH}
                        rx={4}
                        fill={fill}
                        opacity={s.highlight && ser.key !== s.highlight ? 0.55 : 0.94}
                      />
                      <text
                        x={bx + barW / 2}
                        y={by - 5}
                        textAnchor="middle"
                        fontSize={10}
                        fontWeight={s.highlight === ser.key ? 600 : 500}
                        fill={s.highlight === ser.key ? 'var(--adk-accent)' : 'var(--adk-muted)'}
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {val.toFixed(decimals)}
                      </text>
                    </g>
                  );
                })}
                <text
                  x={pad.left + rIdx * catW + catW / 2}
                  y={height - 14}
                  textAnchor="middle"
                  fontSize={11.5}
                  fontWeight={hoverIdx === rIdx ? 600 : 500}
                  fill="var(--adk-ink-2)"
                >
                  {label}
                </text>
              </g>
            );
          })
        )}

        {refs.map((rf, idx) => {
          if (typeof rf.y !== 'number') return null;
          const ry = yToPx(rf.y);
          return (
            <g key={idx}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={ry}
                y2={ry}
                stroke={rf.color ?? '#dc2626'}
                strokeWidth={1.4}
                strokeDasharray="5 4"
              />
              {rf.label && (
                <text
                  x={width - pad.right - 4}
                  y={ry - 5}
                  textAnchor="end"
                  fontSize={10.5}
                  fontWeight={600}
                  fill={rf.color ?? '#dc2626'}
                >
                  {rf.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {hoverIdx !== null && rows[hoverIdx] && (
        <div
          style={{
            marginTop: 6,
            paddingTop: 6,
            borderTop: '1px solid var(--adk-border)',
            display: 'flex',
            gap: 14,
            flexWrap: 'wrap',
            fontSize: 11.5,
          }}
          className="adk-tabular"
        >
          <strong>{String(rows[hoverIdx]![xKey] ?? '')}</strong>
          {series.map((ser, sIdx) => (
            <span key={ser.key} style={{ color: 'var(--adk-ink-2)' }}>
              <span style={{ color: seriesColor(ser, sIdx), fontWeight: 600 }}>●</span>{' '}
              {ser.label ?? ser.key}: <strong>{Number(rows[hoverIdx]![ser.key] ?? 0).toFixed(decimals)}{unit}</strong>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 3. Pure TS Mermaid SVG Renderer (sequenceDiagram + flowchart)
// ============================================================================

interface SeqParticipant {
  id: string;
  label: string;
}

interface SeqMessage {
  from: string;
  to: string;
  label: string;
  dashed: boolean;
}

function parseSequenceDiagram(code: string): {
  participants: SeqParticipant[];
  messages: SeqMessage[];
} | null {
  const lines = code
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('%%'));
  if (!lines[0]?.toLowerCase().startsWith('sequencediagram')) return null;

  const participants: SeqParticipant[] = [];
  const seen = new Set<string>();
  const ensure = (id: string, label?: string) => {
    if (!seen.has(id)) {
      seen.add(id);
      participants.push({ id, label: label ?? id });
    } else if (label) {
      const p = participants.find((x) => x.id === id);
      if (p) p.label = label;
    }
  };

  const messages: SeqMessage[] = [];
  for (const line of lines.slice(1)) {
    const pMatch = line.match(/^participant\s+(\S+)(?:\s+as\s+(.+))?$/i);
    if (pMatch) {
      ensure(pMatch[1]!, pMatch[2]?.trim());
      continue;
    }
    const mMatch = line.match(/^([A-Za-z0-9_-]+)\s*(--?>>?)\s*([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (mMatch) {
      const from = mMatch[1]!;
      const arrow = mMatch[2]!;
      const to = mMatch[3]!;
      const label = decodeXmlEntities(mMatch[4]!.trim());
      ensure(from);
      ensure(to);
      messages.push({ from, to, label, dashed: arrow.startsWith('--') });
    }
  }
  return participants.length > 0 ? { participants, messages } : null;
}

function parseFlowchart(code: string): {
  direction: 'LR' | 'TD';
  nodes: Map<string, string>;
  edges: Array<{ from: string; to: string; label?: string; dashed?: boolean }>;
} | null {
  const lines = code
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('%%'));
  const head = lines[0]?.match(/^(?:flowchart|graph)\s+(LR|RL|TD|TB)/i);
  if (!head) return null;

  const direction = head[1]!.toUpperCase().startsWith('L') || head[1]!.toUpperCase().startsWith('R') ? 'LR' : 'TD';
  const nodes = new Map<string, string>();
  const edges: Array<{ from: string; to: string; label?: string; dashed?: boolean }> = [];

  const parseEndpoint = (raw: string): string => {
    const m = raw.trim().match(/^([A-Za-z0-9_-]+)\s*(?:[\[\(\{]+([^\]\)\}]+)[\]\)\}]+)?/);
    if (!m) return raw.trim();
    const id = m[1]!;
    if (m[2]) nodes.set(id, m[2].replace(/^["']|["']$/g, ''));
    else if (!nodes.has(id)) nodes.set(id, id);
    return id;
  };

  for (const line of lines.slice(1)) {
    const edgeMatch = line.match(/^(.+?)\s*(--?>|-.->|==>)(?:\|([^|]+)\|)?\s*(.+)$/);
    if (edgeMatch) {
      const from = parseEndpoint(edgeMatch[1]!);
      const to = parseEndpoint(edgeMatch[4]!);
      edges.push({
        from,
        to,
        label: edgeMatch[3]?.trim(),
        dashed: edgeMatch[2]!.includes('.'),
      });
    } else if (/^[A-Za-z0-9_-]+[\[\(\{]/.test(line)) {
      parseEndpoint(line);
    }
  }
  return nodes.size > 0 ? { direction, nodes, edges } : null;
}

export const MermaidRenderer: React.FC<{ code: string }> = ({ code }) => {
  const [showSource, setShowSource] = useState(false);
  const seq = useMemo(() => parseSequenceDiagram(code), [code]);
  const flow = useMemo(() => (!seq ? parseFlowchart(code) : null), [code, seq]);

  return (
    <div className="adk-doc-card" style={{ padding: '12px 14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.05em', color: 'var(--adk-muted)', textTransform: 'uppercase' }}>
          Mermaid · {seq ? 'Sequence' : flow ? 'Flowchart' : 'Diagram'}
        </span>
        {(seq || flow) && (
          <div className="adk-seg">
            <button
              type="button"
              className="adk-seg-btn"
              style={{ height: 20, fontSize: 11, padding: '0 7px' }}
              data-active={!showSource}
              onClick={() => setShowSource(false)}
            >
              图表
            </button>
            <button
              type="button"
              className="adk-seg-btn"
              style={{ height: 20, fontSize: 11, padding: '0 7px' }}
              data-active={showSource}
              onClick={() => setShowSource(true)}
            >
              源码
            </button>
          </div>
        )}
      </div>

      {!showSource && seq ? (
        (() => {
          const colW = Math.max(125, Math.min(165, 640 / Math.max(seq.participants.length, 1)));
          const svgW = Math.max(540, seq.participants.length * colW + 40);
          const topBoxY = 12;
          const rowStartY = 76;
          const rowH = 44;
          const bottomBoxY = rowStartY + seq.messages.length * rowH + 14;
          const svgH = bottomBoxY + 46;

          const xFor = (id: string) => {
            const idx = seq.participants.findIndex((p) => p.id === id);
            return 20 + (idx + 0.5) * colW;
          };

          return (
            <div style={{ overflowX: 'auto' }}>
              <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', minWidth: Math.min(svgW, 460), height: 'auto', display: 'block' }}>
                <defs>
                  <marker id="adk-seq-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--adk-ink-2)" />
                  </marker>
                </defs>

                {seq.participants.map((p) => {
                  const cx = xFor(p.id);
                  const bw = Math.min(126, colW - 18);
                  return (
                    <g key={p.id}>
                      <line
                        x1={cx}
                        x2={cx}
                        y1={topBoxY + 34}
                        y2={bottomBoxY}
                        stroke="var(--adk-border-strong)"
                        strokeDasharray="4 4"
                      />
                      <rect
                        x={cx - bw / 2}
                        y={topBoxY}
                        width={bw}
                        height={34}
                        rx={7}
                        fill="var(--adk-surface-2)"
                        stroke="var(--adk-border-strong)"
                      />
                      <text
                        x={cx}
                        y={topBoxY + 21}
                        textAnchor="middle"
                        fontSize={12}
                        fontWeight={600}
                        fill="var(--adk-ink)"
                      >
                        {p.label}
                      </text>
                      <rect
                        x={cx - bw / 2}
                        y={bottomBoxY}
                        width={bw}
                        height={30}
                        rx={7}
                        fill="var(--adk-surface-2)"
                        stroke="var(--adk-border)"
                      />
                      <text
                        x={cx}
                        y={bottomBoxY + 19}
                        textAnchor="middle"
                        fontSize={11.5}
                        fontWeight={500}
                        fill="var(--adk-ink-2)"
                      >
                        {p.label}
                      </text>
                    </g>
                  );
                })}

                {seq.messages.map((m, idx) => {
                  const y = rowStartY + idx * rowH;
                  const x1 = xFor(m.from);
                  const x2 = xFor(m.to);
                  const isSelf = m.from === m.to;
                  if (isSelf) {
                    return (
                      <g key={idx}>
                        <path
                          d={`M ${x1} ${y} L ${x1 + 36} ${y} L ${x1 + 36} ${y + 20} L ${x1 + 4} ${y + 20}`}
                          fill="none"
                          stroke="var(--adk-accent)"
                          strokeWidth={1.6}
                          strokeDasharray={m.dashed ? '4 3' : undefined}
                          markerEnd="url(#adk-seq-arrow)"
                        />
                        <text
                          x={x1 + 42}
                          y={y + 14}
                          fontSize={11}
                          fontWeight={500}
                          fill="var(--adk-ink)"
                        >
                          {m.label}
                        </text>
                      </g>
                    );
                  }
                  const midX = (x1 + x2) / 2;
                  return (
                    <g key={idx}>
                      <line
                        x1={x1}
                        x2={x2 + (x2 > x1 ? -4 : 4)}
                        y1={y + 12}
                        y2={y + 12}
                        stroke="var(--adk-ink-2)"
                        strokeWidth={1.5}
                        strokeDasharray={m.dashed ? '4 3' : undefined}
                        markerEnd="url(#adk-seq-arrow)"
                      />
                      {m.label && (
                        <text
                          x={midX}
                          y={y + 5}
                          textAnchor="middle"
                          fontSize={11}
                          fontWeight={500}
                          fill="var(--adk-ink)"
                        >
                          {m.label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          );
        })()
      ) : !showSource && flow ? (
        (() => {
          const ids = Array.from(flow.nodes.keys());
          const stepX = flow.direction === 'LR' ? 170 : 0;
          const stepY = flow.direction === 'TD' ? 88 : 0;
          const svgW = flow.direction === 'LR' ? Math.max(520, ids.length * stepX + 40) : 520;
          const svgH = flow.direction === 'TD' ? Math.max(200, ids.length * stepY + 40) : 160;
          const pos = new Map<string, { x: number; y: number }>();
          ids.forEach((id, i) => {
            pos.set(
              id,
              flow.direction === 'LR'
                ? { x: 24 + i * stepX, y: 52 }
                : { x: 185, y: 20 + i * stepY },
            );
          });
          return (
            <div style={{ overflowX: 'auto' }}>
              <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
                <defs>
                  <marker id="adk-flow-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                    <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--adk-ink-2)" />
                  </marker>
                </defs>
                {flow.edges.map((e, i) => {
                  const p1 = pos.get(e.from);
                  const p2 = pos.get(e.to);
                  if (!p1 || !p2) return null;
                  const x1 = flow.direction === 'LR' ? p1.x + 128 : p1.x + 75;
                  const y1 = flow.direction === 'LR' ? p1.y + 22 : p1.y + 42;
                  const x2 = flow.direction === 'LR' ? p2.x - 4 : p2.x + 75;
                  const y2 = flow.direction === 'LR' ? p2.y + 22 : p2.y - 4;
                  return (
                    <g key={i}>
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="var(--adk-ink-2)"
                        strokeWidth={1.5}
                        strokeDasharray={e.dashed ? '4 3' : undefined}
                        markerEnd="url(#adk-flow-arrow)"
                      />
                      {e.label && (
                        <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 5} textAnchor="middle" fontSize={10.5} fill="var(--adk-muted)">
                          {e.label}
                        </text>
                      )}
                    </g>
                  );
                })}
                {ids.map((id) => {
                  const p = pos.get(id)!;
                  const w = flow.direction === 'LR' ? 128 : 150;
                  return (
                    <g key={id}>
                      <rect x={p.x} y={p.y} width={w} height={42} rx={8} fill="var(--adk-surface-2)" stroke="var(--adk-border-strong)" />
                      <text x={p.x + w / 2} y={p.y + 25} textAnchor="middle" fontSize={12} fontWeight={500} fill="var(--adk-ink)">
                        {flow.nodes.get(id)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          );
        })()
      ) : (
        <pre
          style={{
            margin: 0,
            padding: 12,
            borderRadius: 8,
            background: 'var(--adk-code-bg)',
            fontSize: 12,
            overflowX: 'auto',
          }}
        >
          <code>{code}</code>
        </pre>
      )}
    </div>
  );
};

// ============================================================================
// 4. Excalidraw Whiteboard SVG Renderer (supports frames, shapes, arrows, text, richtext, svg)
// ============================================================================

interface ExcalidrawElementLike {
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
          format?: number;
          children?: Array<{ text?: string; format?: number }>;
        }>;
      }>;
    };
  };
}

function renderLexicalRichTextPlainLines(rt: ExcalidrawElementLike['richText']): string[] {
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

export const ExcalidrawRenderer: React.FC<{
  scene: Record<string, unknown>;
  frameId?: string;
  title?: string;
}> = ({ scene, frameId, title }) => {
  const [expanded, setExpanded] = useState(false);

  const elements = (Array.isArray((scene as { elements?: unknown[] }).elements)
    ? (scene as { elements: ExcalidrawElementLike[] }).elements
    : []
  ).filter((e) => !e.isDeleted);

  const targetFrame = frameId ? elements.find((e) => e.id === frameId && e.type === 'frame') : undefined;
  const visible = targetFrame
    ? elements.filter((e) => e.id === targetFrame.id || e.frameId === targetFrame.id)
    : elements;

  if (visible.length === 0) {
    return (
      <div className="adk-doc-card" style={{ padding: 14, color: 'var(--adk-muted)', fontSize: 12 }}>
        白板内容为空
      </div>
    );
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of visible) {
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
  const pad = 20;
  const vbX = (Number.isFinite(minX) ? minX : 0) - pad;
  const vbY = (Number.isFinite(minY) ? minY : 0) - pad;
  const vbW = Math.max(200, (Number.isFinite(maxX) ? maxX - minX : 600) + pad * 2);
  const vbH = Math.max(120, (Number.isFinite(maxY) ? maxY - minY : 300) + pad * 2);

  const renderSvgContent = (maxH: number) => (
    <svg
      viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
      style={{ width: '100%', maxHeight: maxH, height: 'auto', display: 'block' }}
    >
      <defs>
        <marker id="adk-ex-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#334155" />
        </marker>
      </defs>

      {visible.map((el) => {
        const w = el.width ?? 0;
        const h = el.height ?? 0;
        const stroke = el.strokeColor && el.strokeColor !== 'transparent' ? el.strokeColor : '#1e1e1e';
        const fill = el.backgroundColor && el.backgroundColor !== 'transparent' ? el.backgroundColor : 'none';
        const sw = el.strokeWidth ?? 1.8;
        const dash = el.strokeStyle === 'dashed' ? '6 4' : el.strokeStyle === 'dotted' ? '2 4' : undefined;

        if (el.type === 'frame') {
          return (
            <g key={el.id}>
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
            </g>
          );
        }

        if (el.type === 'rectangle') {
          return (
            <rect
              key={el.id}
              x={el.x}
              y={el.y}
              width={w}
              height={h}
              rx={10}
              fill={fill}
              stroke={stroke}
              strokeWidth={sw}
              strokeDasharray={dash}
            />
          );
        }

        if (el.type === 'diamond') {
          const cx = el.x + w / 2;
          const cy = el.y + h / 2;
          return (
            <polygon
              key={el.id}
              points={`${cx},${el.y} ${el.x + w},${cy} ${cx},${el.y + h} ${el.x},${cy}`}
              fill={fill}
              stroke={stroke}
              strokeWidth={sw}
            />
          );
        }

        if (el.type === 'ellipse') {
          return (
            <ellipse
              key={el.id}
              cx={el.x + w / 2}
              cy={el.y + h / 2}
              rx={w / 2}
              ry={h / 2}
              fill={fill}
              stroke={stroke}
              strokeWidth={sw}
            />
          );
        }

        if ((el.type === 'arrow' || el.type === 'line') && el.points && el.points.length >= 2) {
          const pts = el.points.map(([px, py]) => `${el.x + px},${el.y + py}`).join(' ');
          return (
            <polyline
              key={el.id}
              points={pts}
              fill="none"
              stroke={stroke}
              strokeWidth={sw}
              strokeDasharray={dash}
              markerEnd={el.type === 'arrow' && el.endArrowhead !== null ? 'url(#adk-ex-arrow)' : undefined}
            />
          );
        }

        if (el.type === 'text' && el.text) {
          const lines = el.text.split('\n');
          const fs = el.fontSize ?? 16;
          const lh = fs * 1.25;
          const totalH = lines.length * lh;
          const startY = el.y + (h > totalH ? (h - totalH) / 2 : 0) + fs;
          return (
            <text
              key={el.id}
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
            </text>
          );
        }

        if (el.type === 'richtext' && el.richText) {
          const rtLines = renderLexicalRichTextPlainLines(el.richText);
          return (
            <g key={el.id}>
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
            </g>
          );
        }

        if (el.type === 'svg' && el.svg) {
          return (
            <foreignObject key={el.id} x={el.x} y={el.y} width={w} height={h}>
              <div dangerouslySetInnerHTML={{ __html: el.svg }} />
            </foreignObject>
          );
        }

        return null;
      })}
    </svg>
  );

  return (
    <div className="adk-doc-card" style={{ padding: '12px 14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--adk-ink-2)' }}>
          {title ?? targetFrame?.name ?? 'Whiteboard'}
          {frameId && <span className="adk-badge" style={{ marginLeft: 8 }}>{frameId}</span>}
        </span>
        <button
          type="button"
          className="adk-btn adk-btn-ghost adk-btn-sm"
          onClick={() => setExpanded((v) => !v)}
        >
          <IconExpand size={12} />
          {expanded ? '收起高度' : '放大查看'}
        </button>
      </div>
      <div
        style={{
          borderRadius: 8,
          background: '#fafaf9',
          border: '1px solid var(--adk-border)',
          padding: 8,
          overflowX: 'auto',
        }}
      >
        {renderSvgContent(expanded ? 640 : 320)}
      </div>
    </div>
  );
};

// ============================================================================
// 5. Rich Inline LiteXML Renderer (<b>, <code>, <mark>, <math>, <ref>, <ask>, <footnote>)
// ============================================================================

export interface RichInlineContext {
  asks?: DocAsk[];
  embeddedWhiteboards?: Record<string, unknown>;
  onSelectAsk?: (askId: string, chosenValue: string) => void;
  onOpenRef?: (ref: DocRef) => void;
  onJumpFootnote?: (refNum: string) => void;
}

export const RichInlineXml: React.FC<{
  xml: string;
  ctx: RichInlineContext;
}> = ({ xml, ctx }) => {
  const nodes = useMemo(() => parseXmlFragment(xml), [xml]);

  const renderNodes = (list: Array<XmlNode | string>, keyPrefix: string): React.ReactNode[] =>
    list.map((node, idx) => {
      const k = `${keyPrefix}-${idx}`;
      if (typeof node === 'string') return <React.Fragment key={k}>{node}</React.Fragment>;

      switch (node.tag) {
        case 'p':
          return <React.Fragment key={k}>{renderNodes(node.children, k)}</React.Fragment>;
        case 'b':
        case 'strong':
          return <strong key={k}>{renderNodes(node.children, k)}</strong>;
        case 'i':
        case 'em':
          return <em key={k}>{renderNodes(node.children, k)}</em>;
        case 'u':
          return <u key={k}>{renderNodes(node.children, k)}</u>;
        case 's':
        case 'del':
          return <del key={k}>{renderNodes(node.children, k)}</del>;
        case 'code':
          return (
            <code key={k} className="adk-inline-code">
              {renderNodes(node.children, k)}
            </code>
          );
        case 'mark':
          return (
            <mark key={k} className="adk-inline-mark">
              {renderNodes(node.children, k)}
            </mark>
          );
        case 'a':
          return (
            <a
              key={k}
              href={node.attrs.href ?? '#'}
              target="_blank"
              rel="noreferrer"
              style={{ color: 'var(--adk-accent)', textDecoration: 'underline' }}
            >
              {renderNodes(node.children, k)}
            </a>
          );
        case 'math':
          return (
            <MathExpr
              key={k}
              tex={decodeXmlEntities(node.rawInner)}
              display={node.attrs.display === 'block'}
            />
          );
        case 'footnote': {
          const r = node.attrs.ref ?? '1';
          return (
            <sup key={k}>
              <button
                type="button"
                className="adk-footnote-sup"
                onClick={() => ctx.onJumpFootnote?.(r)}
              >
                [{r}]
              </button>
            </sup>
          );
        }
        case 'ref': {
          const ref = parseRefAttrs(node);
          if (!ref) return null;
          if (ref.embed && ref.targetKind === 'whiteboard') {
            const scene = ctx.embeddedWhiteboards?.[ref.artifactId] as
              | Record<string, unknown>
              | undefined;
            if (scene) {
              return (
                <div key={k} style={{ margin: '10px 0' }}>
                  <ExcalidrawRenderer
                    scene={scene}
                    frameId={ref.frame}
                    title={ref.label ?? `Whiteboard · ${ref.artifactId}`}
                  />
                </div>
              );
            }
          }
          const displayLabel =
            ref.label ??
            `${ref.targetKind}/${ref.artifactId}${ref.subId ? `#${ref.subId}` : ''}`;
          return (
            <button
              key={k}
              type="button"
              className="adk-ref-chip"
              onClick={() => ctx.onOpenRef?.(ref)}
            >
              <IconArrowUpRight size={11} />
              <span>{displayLabel}</span>
            </button>
          );
        }
        case 'ask': {
          const askId = node.attrs.id ?? k;
          const stored = ctx.asks?.find((a) => a.askId === askId);
          const recommend = node.attrs.recommend ?? stored?.recommend;
          const chosen = stored?.chosenValue ?? node.attrs.chosen;
          const options = node.children
            .filter((c): c is XmlNode => typeof c !== 'string' && c.tag === 'option')
            .map((opt) => ({
              value: opt.attrs.value ?? '',
              label: opt.rawInner.trim() || opt.attrs.value || '',
            }));

          return (
            <span key={k} className="adk-inline-ask">
              {options.map((opt) => {
                const isChosen = chosen === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className="adk-ask-pill"
                    data-chosen={isChosen ? 'true' : undefined}
                    onClick={() => ctx.onSelectAsk?.(askId, opt.value)}
                  >
                    <span className="adk-radio-dot" data-checked={isChosen} style={{ width: 12, height: 12 }} />
                    <span>{opt.label}</span>
                    {recommend === opt.value && (
                      <span className="adk-ask-rec">推荐</span>
                    )}
                    {isChosen && stored?.submitted && <IconCheck size={11} />}
                  </button>
                );
              })}
            </span>
          );
        }
        case 'br':
          return <br key={k} />;
        default:
          return <React.Fragment key={k}>{renderNodes(node.children, k)}</React.Fragment>;
      }
    });

  return <>{renderNodes(nodes, 'root')}</>;
};
