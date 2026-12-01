import React from 'react';
import type { SlideBlock, SlideBlockStyle, TweakControlDef } from '../../shared/schema.js';

interface SlideLookPanelProps {
  block: SlideBlock | null;
  onChangeStyle: (patch: Partial<SlideBlockStyle>) => void;
}

const fieldRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  fontSize: 12,
  color: 'var(--adk-ink-2)',
};

export const SlideLookPanel: React.FC<SlideLookPanelProps> = ({ block, onChangeStyle }) => {
  if (!block) {
    return (
      <div style={{ padding: 16, fontSize: 12, color: 'var(--adk-muted)', lineHeight: 1.6 }}>
        在画布中单击任意元素块，即可精细调节字号、字重、行高、对齐、内边距、圆角与透明度。
      </div>
    );
  }

  const st = block.style ?? {};

  return (
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 11, overflowY: 'auto' }}>
      <div
        style={{
          fontSize: 11.5,
          fontWeight: 600,
          color: 'var(--adk-ink)',
          paddingBottom: 8,
          borderBottom: '1px solid var(--adk-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <span>{block.blockId}</span>
        <span className="adk-badge">{block.type}</span>
      </div>

      <label style={fieldRowStyle}>
        <span>字号 (px)</span>
        <input
          type="number"
          min={8}
          max={400}
          value={st.size ?? ''}
          placeholder="默认"
          className="adk-input adk-tabular"
          style={{ width: 118 }}
          onChange={(e) =>
            onChangeStyle({ size: e.target.value ? Number(e.target.value) : undefined })
          }
        />
      </label>

      <label style={fieldRowStyle}>
        <span>字重</span>
        <select
          value={st.weight ?? ''}
          className="adk-input"
          style={{ width: 118 }}
          onChange={(e) =>
            onChangeStyle({ weight: e.target.value ? Number(e.target.value) : undefined })
          }
        >
          <option value="">默认</option>
          {[300, 400, 500, 600, 700, 800].map((w) => (
            <option key={w} value={w}>
              {w}
            </option>
          ))}
        </select>
      </label>

      <label style={fieldRowStyle}>
        <span>行高</span>
        <input
          type="number"
          step={0.1}
          min={0.8}
          max={3}
          value={st.leading ?? ''}
          placeholder="默认"
          className="adk-input adk-tabular"
          style={{ width: 118 }}
          onChange={(e) =>
            onChangeStyle({ leading: e.target.value ? Number(e.target.value) : undefined })
          }
        />
      </label>

      <label style={fieldRowStyle}>
        <span>字距 (px)</span>
        <input
          type="number"
          step={0.5}
          min={-20}
          max={100}
          value={st.tracking ?? ''}
          placeholder="0"
          className="adk-input adk-tabular"
          style={{ width: 118 }}
          onChange={(e) =>
            onChangeStyle({ tracking: e.target.value ? Number(e.target.value) : undefined })
          }
        />
      </label>

      <div style={fieldRowStyle}>
        <span>对齐</span>
        <div className="adk-seg">
          {(
            [
              ['left', '左'],
              ['center', '中'],
              ['right', '右'],
            ] as const
          ).map(([val, lbl]) => (
            <button
              key={val}
              type="button"
              className="adk-seg-btn"
              style={{ height: 22, padding: '0 8px' }}
              data-active={(st.align ?? 'left') === val}
              onClick={() => onChangeStyle({ align: val })}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      <label style={fieldRowStyle}>
        <span>前景色</span>
        <select
          value={st.color ?? 'ink'}
          className="adk-input"
          style={{ width: 118 }}
          onChange={(e) => onChangeStyle({ color: e.target.value as SlideBlockStyle['color'] })}
        >
          <option value="ink">主题主色</option>
          <option value="muted">次级灰</option>
          <option value="accent">强调色</option>
          <option value="info">信息蓝</option>
        </select>
      </label>

      <label style={fieldRowStyle}>
        <span>背景填充</span>
        <select
          value={st.fill ?? ''}
          className="adk-input"
          style={{ width: 118 }}
          onChange={(e) =>
            onChangeStyle({
              fill: e.target.value ? (e.target.value as SlideBlockStyle['fill']) : undefined,
            })
          }
        >
          <option value="">无填充</option>
          <option value="surface">表面色</option>
          <option value="paper">底纸色</option>
          <option value="accent">强调色</option>
        </select>
      </label>

      <label style={fieldRowStyle}>
        <span>内边距 (px)</span>
        <input
          type="number"
          min={0}
          max={200}
          value={st.pad ?? 0}
          className="adk-input adk-tabular"
          style={{ width: 118 }}
          onChange={(e) => onChangeStyle({ pad: Number(e.target.value) })}
        />
      </label>

      <label style={fieldRowStyle}>
        <span>圆角 (px)</span>
        <input
          type="number"
          min={0}
          max={360}
          value={st.radius ?? 0}
          className="adk-input adk-tabular"
          style={{ width: 118 }}
          onChange={(e) => onChangeStyle({ radius: Number(e.target.value) })}
        />
      </label>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: 'var(--adk-ink-2)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>不透明度</span>
          <span className="adk-tabular" style={{ fontWeight: 600, color: 'var(--adk-ink)' }}>
            {st.opacity ?? 100}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={st.opacity ?? 100}
          className="adk-slider"
          onChange={(e) => onChangeStyle({ opacity: Number(e.target.value) })}
        />
      </div>

      <label style={fieldRowStyle}>
        <span>边框</span>
        <select
          value={st.border ?? ''}
          className="adk-input"
          style={{ width: 118 }}
          onChange={(e) =>
            onChangeStyle({
              border: e.target.value ? (e.target.value as SlideBlockStyle['border']) : undefined,
            })
          }
        >
          <option value="">无</option>
          <option value="solid">实线</option>
          <option value="dashed">虚线</option>
          <option value="dotted">点线</option>
        </select>
      </label>

      <label style={fieldRowStyle}>
        <span>溢出自动缩字</span>
        <input
          type="checkbox"
          checked={st.fit === 'shrink'}
          onChange={(e) => onChangeStyle({ fit: e.target.checked ? 'shrink' : 'clip' })}
        />
      </label>
    </div>
  );
};

interface HtmlTweaksPanelProps {
  schema: Record<string, TweakControlDef>;
  values: Record<string, string | number | boolean>;
  onChange: (nextValues: Record<string, string | number | boolean>) => void;
  onReset: () => void;
}

export const HtmlTweaksPanel: React.FC<HtmlTweaksPanelProps> = ({
  schema,
  values,
  onChange,
  onReset,
}) => {
  const entries = Object.entries(schema);
  if (entries.length === 0) {
    return (
      <div style={{ padding: 16, fontSize: 12, color: 'var(--adk-muted)', lineHeight: 1.6 }}>
        当前 HTML 未声明 `data-craft-tweaks` 参数清单；页面内的交互表单状态仍会自动保留。
      </div>
    );
  }

  return (
    <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 14, overflowY: 'auto' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingBottom: 8,
          borderBottom: '1px solid var(--adk-border)',
        }}
      >
        <span style={{ fontSize: 12, fontWeight: 600 }}>Parameters ({entries.length})</span>
        <button type="button" className="adk-btn adk-btn-ghost adk-btn-sm" onClick={onReset}>
          重置默认
        </button>
      </div>

      {entries.map(([key, def]) => {
        const val = values[key] ?? def.default;
        const label = def.label ?? key;

        return (
          <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span style={{ color: 'var(--adk-ink-2)', fontWeight: 500 }}>{label}</span>
              <span
                className="adk-tabular"
                style={{
                  fontSize: 11.5,
                  fontWeight: 600,
                  padding: '2px 7px',
                  borderRadius: 6,
                  border: '1px solid var(--adk-border)',
                  background: 'var(--adk-surface-2)',
                  color: 'var(--adk-ink)',
                }}
              >
                {String(val)}
              </span>
            </div>

            {def.type === 'range' && (
              <input
                type="range"
                className="adk-slider"
                min={def.min}
                max={def.max}
                step={def.step}
                value={Number(val)}
                onChange={(e) => onChange({ ...values, [key]: Number(e.target.value) })}
              />
            )}

            {def.type === 'number' && (
              <input
                type="number"
                min={def.min}
                max={def.max}
                step={def.step ?? 1}
                value={Number(val)}
                onChange={(e) => onChange({ ...values, [key]: Number(e.target.value) })}
                className="adk-input adk-tabular"
              />
            )}

            {def.type === 'color' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="color"
                  value={String(val)}
                  onChange={(e) => onChange({ ...values, [key]: e.target.value })}
                  style={{
                    width: 34,
                    height: 26,
                    padding: 2,
                    borderRadius: 6,
                    border: '1px solid var(--adk-border)',
                    background: 'var(--adk-surface)',
                    cursor: 'pointer',
                  }}
                />
                <input
                  type="text"
                  value={String(val)}
                  onChange={(e) => onChange({ ...values, [key]: e.target.value })}
                  className="adk-input adk-tabular"
                  style={{ flex: 1 }}
                />
              </div>
            )}

            {def.type === 'boolean' && (
              <div className="adk-seg" style={{ alignSelf: 'flex-start' }}>
                <button
                  type="button"
                  className="adk-seg-btn"
                  data-active={Boolean(val)}
                  onClick={() => onChange({ ...values, [key]: true })}
                >
                  开启
                </button>
                <button
                  type="button"
                  className="adk-seg-btn"
                  data-active={!Boolean(val)}
                  onClick={() => onChange({ ...values, [key]: false })}
                >
                  关闭
                </button>
              </div>
            )}

            {def.type === 'enum' && (
              def.options.length <= 4 ? (
                <div className="adk-seg" style={{ flexWrap: 'wrap' }}>
                  {def.options.map((opt) => {
                    const ov = typeof opt === 'string' ? opt : opt.value;
                    const ol = typeof opt === 'string' ? opt : opt.label;
                    return (
                      <button
                        key={ov}
                        type="button"
                        className="adk-seg-btn"
                        data-active={String(val) === ov}
                        onClick={() => onChange({ ...values, [key]: ov })}
                      >
                        {ol}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <select
                  value={String(val)}
                  onChange={(e) => onChange({ ...values, [key]: e.target.value })}
                  className="adk-input"
                >
                  {def.options.map((opt) => {
                    const ov = typeof opt === 'string' ? opt : opt.value;
                    const ol = typeof opt === 'string' ? opt : opt.label;
                    return (
                      <option key={ov} value={ov}>
                        {ol}
                      </option>
                    );
                  })}
                </select>
              )
            )}

            {def.type === 'text' && (
              <input
                type="text"
                maxLength={512}
                value={String(val)}
                onChange={(e) => onChange({ ...values, [key]: e.target.value })}
                className="adk-input"
              />
            )}
          </div>
        );
      })}
    </div>
  );
};
