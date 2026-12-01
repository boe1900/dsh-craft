import React, { useMemo, useState } from 'react';
import { decodeXmlEntities } from '../../../shared/doc-xml.js';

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

  const direction =
    head[1]!.toUpperCase().startsWith('L') || head[1]!.toUpperCase().startsWith('R')
      ? 'LR'
      : 'TD';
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
        <span
          style={{
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.05em',
            color: 'var(--adk-muted)',
            textTransform: 'uppercase',
          }}
        >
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
              <svg
                viewBox={`0 0 ${svgW} ${svgH}`}
                style={{ width: '100%', minWidth: Math.min(svgW, 460), height: 'auto', display: 'block' }}
              >
                <defs>
                  <marker
                    id="adk-seq-arrow"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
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
                      <text x={cx} y={topBoxY + 21} textAnchor="middle" fontSize={12} fontWeight={600} fill="var(--adk-ink)">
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
                      <text x={cx} y={bottomBoxY + 19} textAnchor="middle" fontSize={11.5} fontWeight={500} fill="var(--adk-ink-2)">
                        {p.label}
                      </text>
                    </g>
                  );
                })}

                {seq.messages.map((m, idx) => {
                  const y = rowStartY + idx * rowH;
                  const x1 = xFor(m.from);
                  const x2 = xFor(m.to);
                  if (m.from === m.to) {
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
                        <text x={x1 + 42} y={y + 14} fontSize={11} fontWeight={500} fill="var(--adk-ink)">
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
                        <text x={midX} y={y + 5} textAnchor="middle" fontSize={11} fontWeight={500} fill="var(--adk-ink)">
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
              flow.direction === 'LR' ? { x: 24 + i * stepX, y: 52 } : { x: 185, y: 20 + i * stepY },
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
