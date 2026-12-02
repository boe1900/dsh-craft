import React, { useState } from 'react';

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

function chartValue(value: unknown): number {
  const numeric = typeof value === 'string' || typeof value === 'number' ? Number(value) : 0;
  return Number.isFinite(numeric) ? numeric : 0;
}

export const ChartRenderer: React.FC<{ spec: ArtideckChartSpec }> = ({ spec: s }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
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

  const chartType = s.type ?? 'bar';
  const stacked = chartType === 'bar' && Boolean(s.stacked);
  let maxVal = 0;
  for (const r of rows) {
    const values = series.map((series) => chartValue(r[series.key]));
    const max = stacked ? values.reduce((sum, value) => sum + Math.max(0, value), 0) : Math.max(...values);
    maxVal = Math.max(maxVal, max);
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

  const yToPx = (val: number) => pad.top + plotH - (val / niceMax) * plotH;

  if (chartType === 'pie') {
    const measurement = series[0]!;
    const slices = rows.map((row, index) => ({
      label: String(row[xKey] ?? ''),
      value: Math.max(0, chartValue(row[measurement.key])),
      color: CHART_PALETTE[index % CHART_PALETTE.length]!,
    }));
    const total = slices.reduce((sum, slice) => sum + slice.value, 0);
    let offset = 0;
    const stops = slices.map((slice) => {
      const start = offset;
      offset += total ? (slice.value / total) * 100 : 0;
      return `${slice.color} ${start}% ${offset}%`;
    });

    return (
      <figure className="adk-doc-card adk-doc-pie">
        <figcaption>
          {s.title && <strong>{s.title}</strong>}
          {s.subtitle && <div>{s.subtitle}</div>}
        </figcaption>
        <div role="img" aria-label={s.title || '饼图'} className="adk-doc-pie-plot"
          style={{ background: total ? `conic-gradient(${stops.join(', ')})` : 'var(--adk-surface-subtle)' }} />
        <ul>
          {slices.map((slice, index) => (
            <li key={index}><i style={{ background: slice.color }} />{slice.label} · {slice.value.toFixed(decimals)} {unit}</li>
          ))}
        </ul>
      </figure>
    );
  }

  return (
    <div className="adk-doc-card" style={{ padding: '14px 16px' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 12,
          flexWrap: 'wrap',
          marginBottom: 10,
        }}
      >
        <div>
          {s.title && <div style={{ fontSize: 13.5, fontWeight: 600 }}>{s.title}</div>}
          {s.subtitle && (
            <div style={{ fontSize: 11.5, color: 'var(--adk-muted)', marginTop: 2 }}>{s.subtitle}</div>
          )}
        </div>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 11.5 }}>
          {series.map((ser, idx) => (
            <span
              key={ser.key}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--adk-ink-2)' }}
            >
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

      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
      >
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

        {chartType === 'line' || chartType === 'area'
          ? series.map((ser, sIdx) => {
              const pts = rows.map((r, rIdx) => {
                const x = pad.left + ((rIdx + 0.5) / rows.length) * plotW;
                const y = yToPx(chartValue(r[ser.key]));
                return { x, y, val: chartValue(r[ser.key]) };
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
          : rows.map((r, rIdx) => {
              const catW = plotW / rows.length;
              const groupW = Math.min(catW * 0.68, series.length * 36);
              const barW = stacked ? groupW : Math.max(2, (groupW - (series.length - 1) * 6) / series.length);
              const groupStart = pad.left + rIdx * catW + (catW - groupW) / 2;
              const label = String(r[xKey] ?? '');
              let stackBase = 0;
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
                    const val = chartValue(r[ser.key]);
                    const positive = Math.max(0, val);
                    const barH = (positive / niceMax) * plotH;
                    const bx = stacked ? groupStart : groupStart + sIdx * (barW + 6);
                    const by = yToPx(stackBase + positive);
                    if (stacked) stackBase += positive;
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
                          y={stacked ? by + barH / 2 + 3 : by - 5}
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
            })}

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
              {ser.label ?? ser.key}:{' '}
              <strong>
                {chartValue(rows[hoverIdx]?.[ser.key]).toFixed(decimals)}
                {unit}
              </strong>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};
