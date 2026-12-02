import React, { useId, useMemo, useState } from 'react';
import { z } from 'zod';
import { ChartRenderer } from './ChartRenderer.js';

const chartTypes = ['bar', 'line', 'area', 'pie'] as const;
const chartSpecSchema = z.object({
  type: z.enum(chartTypes).optional(),
  title: z.string().optional(),
  subtitle: z.string().optional(),
  x: z.string().optional(),
  series: z.array(z.object({ key: z.string(), label: z.string().optional(), color: z.string().optional() }).passthrough()).default([]),
  data: z.array(z.record(z.unknown())).default([]),
  highlight: z.string().optional(),
  stacked: z.boolean().optional(),
  refs: z.array(z.object({ y: z.number().optional(), label: z.string().optional(), color: z.string().optional() }).passthrough()).optional(),
  format: z.object({ unit: z.string().optional(), decimals: z.number().int().min(0).max(10).optional() }).passthrough().optional(),
}).passthrough();

const legacyChartSchema = z.object({
  type: z.enum(chartTypes).optional(),
  title: z.string().optional(),
  labels: z.array(z.string()),
  series: z.array(z.object({ name: z.string(), data: z.array(z.number()) })),
});

type ChartSpec = z.infer<typeof chartSpecSchema>;
type View = 'chart' | 'data' | 'raw';
type EditorTab = 'setup' | 'data' | 'style';

function parseChart(source: string): ChartSpec | null {
  try {
    const value: unknown = JSON.parse(source);
    const current = chartSpecSchema.safeParse(value);
    if (current.success) return current.data;
    const legacy = legacyChartSchema.safeParse(value);
    if (!legacy.success) return null;
    const { type, title, labels, series } = legacy.data;
    return {
      type, title, x: 'label',
      series: series.map(({ name }) => ({ key: name })),
      data: labels.map((label, index) => ({
        ...Object.fromEntries(series.map(({ name, data }) => [name, data[index] ?? null])),
        label,
      })),
    };
  } catch {
    return null;
  }
}

function cellText(value: unknown): string {
  if (value == null) return '';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

export const DocumentChart: React.FC<{
  source: string;
  onSave: (source: string) => void;
}> = ({ source, onSave }) => {
  const rawId = useId();
  const [view, setView] = useState<View>('chart');
  const [draft, setDraft] = useState<ChartSpec | null>(null);
  const [editorTab, setEditorTab] = useState<EditorTab>('setup');
  const [copied, setCopied] = useState(false);
  const spec = useMemo(() => parseChart(source), [source]);
  const chart = draft ?? spec;
  const keys = chart ? [...new Set([
    chart.x ?? 'x',
    ...chart.series.map((series) => series.key),
    ...chart.data.flatMap((row) => Object.keys(row)),
  ])] : [];
  const raw = spec ? JSON.stringify(spec, null, 2) : source;

  const changeCell = (index: number, key: string, value: string) => {
    if (!draft) return;
    const isMeasure = key !== draft.x && draft.series.some((series) => series.key === key);
    const data = draft.data.map((row, rowIndex) => rowIndex === index
      ? { ...row, [key]: isMeasure ? (value === '' ? null : Number(value)) : value }
      : row);
    setDraft({ ...draft, data });
  };

  const table = chart && (
    <div className="adk-doc-table-wrap">
      <table className="adk-doc-table" aria-label="图表数据">
        <thead>
          <tr>
            {keys.map((key) => <th key={key} scope="col">{chart.series.find((series) => series.key === key)?.label || key}</th>)}
            {draft && <th scope="col">操作</th>}
          </tr>
        </thead>
        <tbody>
          {chart.data.map((row, index) => (
            <tr key={index}>
              {keys.map((key) => (
                <td key={key}>
                  {draft ? (
                    <input className="adk-input" aria-label={`${key} 第 ${index + 1} 行`}
                      type={draft.series.some((series) => series.key === key) && key !== draft.x ? 'number' : 'text'}
                      step="any" value={cellText(row[key])} onChange={(event) => changeCell(index, key, event.target.value)} />
                  ) : cellText(row[key])}
                </td>
              ))}
              {draft && <td><button type="button" className="adk-btn adk-btn-sm"
                aria-label={`删除数据第 ${index + 1} 行`}
                onClick={() => setDraft({ ...draft, data: draft.data.filter((_, rowIndex) => rowIndex !== index) })}>删除</button></td>}
            </tr>
          ))}
        </tbody>
      </table>
      {draft && <button type="button" className="adk-btn adk-btn-sm"
        onClick={() => setDraft({ ...draft, data: [...draft.data, {}] })}>添加数据行</button>}
    </div>
  );

  return (
    <section className="adk-doc-chart-workbench" aria-label={chart?.title || '图表'}>
      <div className="adk-doc-chart-toolbar" role="toolbar" aria-label="图表">
        {spec && (
          <button type="button" className="adk-btn adk-btn-ghost adk-btn-sm" aria-expanded={draft !== null}
            onClick={() => {
              setDraft(draft ? null : spec);
              setEditorTab('setup');
              setView('chart');
            }}>编辑图表</button>
        )}
        <button type="button" className="adk-btn adk-btn-ghost adk-btn-sm" aria-pressed={view === 'data'}
          onClick={() => {
            if (draft) setEditorTab('data');
            else setView(view === 'data' ? 'chart' : 'data');
          }}>{view === 'data' ? '查看图表' : '查看数据'}</button>
        <button type="button" className="adk-btn adk-btn-ghost adk-btn-sm" aria-expanded={view === 'raw'}
          onClick={() => {
            setDraft(null);
            setCopied(false);
            setView(view === 'raw' ? 'chart' : 'raw');
          }}>原始数据</button>
      </div>

      {draft && (
        <form className="adk-doc-chart-edit" aria-label="编辑图表" onSubmit={(event) => {
          event.preventDefault();
          onSave(JSON.stringify(draft, null, 2));
          setDraft(null);
        }}>
          <div className="adk-seg" role="group" aria-label="图表设置">
            {([['setup', '设置'], ['data', '数据'], ['style', '样式']] as const).map(([tab, label]) => (
              <button key={tab} type="button" className="adk-seg-btn" aria-pressed={editorTab === tab}
                data-active={editorTab === tab} onClick={() => setEditorTab(tab)}>{label}</button>
            ))}
          </div>
          {editorTab === 'setup' && (
            <div className="adk-doc-chart-form">
              <label>图表标题<input className="adk-input" value={draft.title ?? ''} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
              <label>副标题<input className="adk-input" value={draft.subtitle ?? ''} onChange={(event) => setDraft({ ...draft, subtitle: event.target.value })} /></label>
              <label>图表类型
                <select className="adk-input" value={draft.type ?? 'bar'} onChange={(event) => {
                  const type = chartTypes.find((option) => option === event.target.value);
                  if (type) setDraft({ ...draft, type });
                }}>
                  <option value="bar">柱状图</option>
                  <option value="line">折线图</option>
                  <option value="area">面积图</option>
                  <option value="pie">饼图</option>
                </select>
              </label>
              <label>分类列
                <select className="adk-input" value={draft.x ?? 'x'} onChange={(event) => setDraft({ ...draft, x: event.target.value })}>
                  {keys.map((key) => <option key={key} value={key}>{key}</option>)}
                </select>
              </label>
              {draft.series.map((series, index) => (
                <div className="adk-doc-chart-series" key={index}>
                  <label>系列 {index + 1} 字段
                    <select className="adk-input" value={series.key} onChange={(event) => setDraft({
                      ...draft,
                      series: draft.series.map((item, itemIndex) => itemIndex === index ? { ...item, key: event.target.value } : item),
                    })}>
                      {keys.filter((key) => key === series.key || !draft.series.some((item) => item.key === key))
                        .map((key) => <option key={key} value={key}>{key}</option>)}
                    </select>
                  </label>
                  <label>系列 {index + 1} 名称
                    <input className="adk-input" value={series.label ?? series.key} onChange={(event) => setDraft({
                      ...draft,
                      series: draft.series.map((item, itemIndex) => itemIndex === index ? { ...item, label: event.target.value } : item),
                    })} />
                  </label>
                  <button type="button" className="adk-btn adk-btn-sm" aria-label={`移除系列 ${index + 1}`}
                    onClick={() => setDraft({ ...draft, series: draft.series.filter((_, itemIndex) => itemIndex !== index) })}>移除</button>
                </div>
              ))}
              {keys.some((key) => key !== (draft.x ?? 'x') && !draft.series.some((item) => item.key === key)) && (
                <button type="button" className="adk-btn adk-btn-sm" onClick={() => {
                  const key = keys.find((column) => column !== (draft.x ?? 'x') && !draft.series.some((item) => item.key === column));
                  if (key) setDraft({ ...draft, series: [...draft.series, { key }] });
                }}>添加系列</button>
              )}
            </div>
          )}
          {editorTab === 'data' && table}
          {editorTab === 'style' && (
            <div className="adk-doc-chart-form">
              {(draft.type ?? 'bar') === 'bar' && (
                <label>堆叠柱状图<input type="checkbox" checked={Boolean(draft.stacked)} onChange={(event) =>
                  setDraft({ ...draft, stacked: event.target.checked })} /></label>
              )}
              <label>单位<input className="adk-input" value={draft.format?.unit ?? ''} onChange={(event) =>
                setDraft({ ...draft, format: { ...draft.format, unit: event.target.value } })} /></label>
              <label>小数位<input className="adk-input" type="number" min={0} max={10} value={draft.format?.decimals ?? 0} onChange={(event) =>
                setDraft({ ...draft, format: { ...draft.format, decimals: Math.min(10, Math.max(0, Math.floor(Number(event.target.value)))) } })} /></label>
              {draft.series.map((series, index) => (
                <label key={series.key}>{series.label || series.key} 颜色
                  <input type="color" value={/^#[0-9a-f]{6}$/i.test(series.color ?? '') ? series.color : '#c9643b'}
                    onChange={(event) => setDraft({
                      ...draft,
                      series: draft.series.map((item, itemIndex) => itemIndex === index ? { ...item, color: event.target.value } : item),
                    })} />
                </label>
              ))}
            </div>
          )}
          <div className="adk-doc-chart-form-actions">
            <button type="button" className="adk-btn adk-btn-sm" onClick={() => setDraft(null)}>取消</button>
            <button type="submit" className="adk-btn adk-btn-primary adk-btn-sm">保存图表</button>
          </div>
        </form>
      )}

      {view === 'raw' ? (
        <div>
          <div className="adk-doc-chart-toolbar">
            <span>图表配置 JSON</span>
            <button type="button" className="adk-btn adk-btn-sm" onClick={async () => {
              try {
                await navigator.clipboard.writeText(raw);
                setCopied(true);
              } catch {
                const selection = window.getSelection();
                const code = document.getElementById(rawId);
                if (!selection || !code) return;
                const range = document.createRange();
                range.selectNodeContents(code);
                selection.removeAllRanges();
                selection.addRange(range);
              }
            }}>{copied ? '已复制' : '复制'}</button>
          </div>
          <pre id={rawId} className="adk-doc-codeblock" aria-label="原始数据 JSON">{raw}</pre>
        </div>
      ) : view === 'data' ? table : chart ? <ChartRenderer spec={chart} /> : (
        <div className="adk-doc-status" role="status">图表配置无法读取。可查看原始数据。</div>
      )}
    </section>
  );
};
