import React from 'react';
import type { SlideBlock, SlideBlockStyle, TweakControlDef } from '../../shared/schema.js';

interface SlideLookPanelProps {
  block: SlideBlock | null;
  onChangeStyle: (patch: Partial<SlideBlockStyle>) => void;
}

export const SlideLookPanel: React.FC<SlideLookPanelProps> = ({ block, onChangeStyle }) => {
  if (!block) {
    return (
      <div style={{ padding: 14, fontSize: 12, opacity: 0.7 }}>
        在左侧画布中单击选中任意元素块，即可在此调节字号、字重、对齐、内边距、填充色、圆角与阴影等 11 项受控样式属性。
      </div>
    );
  }

  const st = block.style ?? {};
  const rowStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    fontSize: 12,
  };
  const inputStyle: React.CSSProperties = {
    width: 120,
    padding: '3px 6px',
    borderRadius: 6,
    border: '1px solid rgba(128,128,128,0.3)',
    background: 'rgba(0,0,0,0.2)',
    color: 'inherit',
    fontSize: 12,
  };

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto' }}>
      <div style={{ fontSize: 12, fontWeight: 600 }}>
        块样式调参 · {block.blockId} ({block.type})
      </div>

      <label style={rowStyle}>
        <span>字号 (px)</span>
        <input
          type="number"
          min={8}
          max={400}
          value={st.size ?? ''}
          placeholder="默认"
          style={inputStyle}
          onChange={(e) =>
            onChangeStyle({ size: e.target.value ? Number(e.target.value) : undefined })
          }
        />
      </label>

      <label style={rowStyle}>
        <span>字重 (100–900)</span>
        <select
          value={st.weight ?? ''}
          style={inputStyle}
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

      <label style={rowStyle}>
        <span>行高 (0.8–3)</span>
        <input
          type="number"
          step={0.1}
          min={0.8}
          max={3}
          value={st.leading ?? ''}
          placeholder="默认"
          style={inputStyle}
          onChange={(e) =>
            onChangeStyle({ leading: e.target.value ? Number(e.target.value) : undefined })
          }
        />
      </label>

      <label style={rowStyle}>
        <span>字距 (px)</span>
        <input
          type="number"
          step={0.5}
          min={-20}
          max={100}
          value={st.tracking ?? ''}
          placeholder="0"
          style={inputStyle}
          onChange={(e) =>
            onChangeStyle({ tracking: e.target.value ? Number(e.target.value) : undefined })
          }
        />
      </label>

      <label style={rowStyle}>
        <span>对齐</span>
        <select
          value={st.align ?? 'left'}
          style={inputStyle}
          onChange={(e) =>
            onChangeStyle({ align: e.target.value as SlideBlockStyle['align'] })
          }
        >
          <option value="left">左对齐</option>
          <option value="center">居中</option>
          <option value="right">右对齐</option>
          <option value="justify">两端对齐</option>
        </select>
      </label>

      <label style={rowStyle}>
        <span>前景色</span>
        <select
          value={st.color ?? 'ink'}
          style={inputStyle}
          onChange={(e) => onChangeStyle({ color: e.target.value as SlideBlockStyle['color'] })}
        >
          <option value="ink">主题主色 (ink)</option>
          <option value="muted">次级灰 (muted)</option>
          <option value="accent">强调色 (accent)</option>
          <option value="info">信息蓝 (info)</option>
        </select>
      </label>

      <label style={rowStyle}>
        <span>背景填充</span>
        <select
          value={st.fill ?? ''}
          style={inputStyle}
          onChange={(e) =>
            onChangeStyle({
              fill: e.target.value ? (e.target.value as SlideBlockStyle['fill']) : undefined,
            })
          }
        >
          <option value="">无填充</option>
          <option value="surface">表面色 (surface)</option>
          <option value="paper">底纸色 (paper)</option>
          <option value="accent">强调色 (accent)</option>
        </select>
      </label>

      <label style={rowStyle}>
        <span>内边距 (px)</span>
        <input
          type="number"
          min={0}
          max={200}
          value={st.pad ?? 0}
          style={inputStyle}
          onChange={(e) => onChangeStyle({ pad: Number(e.target.value) })}
        />
      </label>

      <label style={rowStyle}>
        <span>圆角 (px)</span>
        <input
          type="number"
          min={0}
          max={360}
          value={st.radius ?? 0}
          style={inputStyle}
          onChange={(e) => onChangeStyle({ radius: Number(e.target.value) })}
        />
      </label>

      <label style={rowStyle}>
        <span>透明度 (0–100)</span>
        <input
          type="range"
          min={0}
          max={100}
          value={st.opacity ?? 100}
          style={{ width: 120 }}
          onChange={(e) => onChangeStyle({ opacity: Number(e.target.value) })}
        />
      </label>

      <label style={rowStyle}>
        <span>边框</span>
        <select
          value={st.border ?? ''}
          style={inputStyle}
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

      <label style={rowStyle}>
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
      <div style={{ padding: 14, fontSize: 12, opacity: 0.7 }}>
        当前 HTML 未声明 `data-artideck-tweaks` 参数清单；页面内的原生表单控件状态仍会自动托管保留。
      </div>
    );
  }

  return (
    <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 12, overflowY: 'auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 12, fontWeight: 600 }}>Parameters ({entries.length})</span>
        <button type="button" className="adk-btn" onClick={onReset}>
          重置默认
        </button>
      </div>

      {entries.map(([key, def]) => {
        const val = values[key] ?? def.default;
        const label = def.label ?? key;

        return (
          <div key={key} style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>{label}</span>
              <code style={{ opacity: 0.7 }}>{String(val)}</code>
            </div>

            {def.type === 'range' && (
              <input
                type="range"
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
                style={{
                  padding: '4px 8px',
                  borderRadius: 6,
                  border: '1px solid rgba(128,128,128,0.3)',
                  background: 'transparent',
                  color: 'inherit',
                }}
              />
            )}

            {def.type === 'color' && (
              <input
                type="color"
                value={String(val)}
                onChange={(e) => onChange({ ...values, [key]: e.target.value })}
              />
            )}

            {def.type === 'boolean' && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="checkbox"
                  checked={Boolean(val)}
                  onChange={(e) => onChange({ ...values, [key]: e.target.checked })}
                />
                <span>{Boolean(val) ? '开启' : '关闭'}</span>
              </label>
            )}

            {def.type === 'enum' && (
              <select
                value={String(val)}
                onChange={(e) => onChange({ ...values, [key]: e.target.value })}
                style={{
                  padding: '4px 8px',
                  borderRadius: 6,
                  border: '1px solid rgba(128,128,128,0.3)',
                  background: 'rgba(0,0,0,0.2)',
                  color: 'inherit',
                }}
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
            )}

            {def.type === 'text' && (
              <input
                type="text"
                maxLength={512}
                value={String(val)}
                onChange={(e) => onChange({ ...values, [key]: e.target.value })}
                style={{
                  padding: '4px 8px',
                  borderRadius: 6,
                  border: '1px solid rgba(128,128,128,0.3)',
                  background: 'transparent',
                  color: 'inherit',
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};
