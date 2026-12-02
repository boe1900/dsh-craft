import React, { useEffect, useMemo, useState } from 'react';
import DOMPurify from 'dompurify';
import { render } from 'pele';
import { IconExpand } from '../CraftIcons.js';

export const MermaidRenderer: React.FC<{
  code: string;
  caption?: string;
  controls?: boolean;
  onSaveCode?: (nextCode: string) => void;
  onCommentElement?: (id: string, label: string) => void;
  commentedElementIds?: ReadonlySet<string>;
}> = ({ code, caption, controls = true, onSaveCode, onCommentElement, commentedElementIds }) => {
  const [showSource, setShowSource] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState(code);
  useEffect(() => setDraft(code), [code]);

  const { svg, error } = useMemo(() => {
    try {
      const diagram = render(code.trim(), { links: false, images: false });
      const fragment = DOMPurify.sanitize(diagram.svg, {
        USE_PROFILES: { svg: true, svgFilters: true },
        FORBID_TAGS: ['style', 'foreignObject', 'image', 'use', 'a'],
        RETURN_DOM_FRAGMENT: true,
      });
      const element = fragment.querySelector('svg');
      if (!element) throw new Error('无法显示 Mermaid 图');
      if (onCommentElement) {
        for (const target of element.querySelectorAll('.pele-node[data-id], .pele-edge[data-id]')) {
          const id = target.getAttribute('data-id');
          const label = target.textContent?.trim() || id || '';
          const prefix = target.classList.contains('pele-actor') ? 'participant'
            : target.classList.contains('pele-node') ? 'node' : 'edge';
          const anchor = `${prefix}:${id}`;
          target.setAttribute('data-mermaid-anchor', anchor);
          target.setAttribute('data-mermaid-label', label);
          target.setAttribute('role', 'button');
          target.setAttribute('tabindex', '0');
          target.setAttribute('aria-label', `批注 ${label}`);
          target.classList.add('adk-diagram-target');
          if (commentedElementIds?.has(anchor)) target.classList.add('adk-diagram-commented');
        }
      }
      return { svg: element.outerHTML, error: undefined };
    } catch (cause) {
      return { svg: undefined, error: cause instanceof Error ? cause.message : String(cause) };
    }
  }, [code, onCommentElement, commentedElementIds]);

  const comment = (target: EventTarget) => {
    if (!(target instanceof Element)) return;
    const anchor = target.closest('[data-mermaid-anchor]');
    const id = anchor?.getAttribute('data-mermaid-anchor');
    if (id) onCommentElement?.(id, anchor?.getAttribute('data-mermaid-label') ?? id);
  };

  return (
    <div className="adk-doc-card adk-dot-canvas" style={{ padding: '12px 16px', overflow: 'hidden' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <span style={{ fontSize: 11.5, fontWeight: 500, color: 'var(--adk-muted)' }}>
          {caption || 'Mermaid'}
        </span>
        {controls && <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <div className="adk-seg">
            <button type="button" className="adk-seg-btn" data-active={!showSource} onClick={() => setShowSource(false)}>图表</button>
            <button type="button" className="adk-seg-btn" data-active={showSource} onClick={() => setShowSource(true)}>源码</button>
          </div>
          <button type="button" className="adk-btn adk-btn-ghost adk-btn-icon adk-btn-sm"
            title={expanded ? '收起尺寸' : '放大查看'} onClick={() => setExpanded((value) => !value)}>
            <IconExpand size={12} />
          </button>
        </div>}
      </div>

      {!showSource && svg ? (
        <div className="adk-mermaid-image" data-expanded={expanded} dangerouslySetInnerHTML={{ __html: svg }}
          onClick={(event) => comment(event.target)}
          onKeyDown={(event) => {
            if ((event.key !== 'Enter' && event.key !== ' ') ||
              !(event.target instanceof Element) || !event.target.hasAttribute('data-mermaid-anchor')) return;
            event.preventDefault();
            comment(event.target);
          }} />
      ) : (
        <>
          {!showSource && error && <p role="status" style={{ color: 'var(--adk-err)', whiteSpace: 'pre-wrap' }}>{error}</p>}
          {onSaveCode ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <textarea className="adk-input" aria-label="Mermaid 源码"
                style={{ width: '100%', minHeight: 130, fontFamily: 'var(--adk-font-mono)', fontSize: 12, padding: 8 }}
                value={draft} onChange={(event) => setDraft(event.target.value)} />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                <button type="button" className="adk-btn adk-btn-sm" onClick={() => {
                  setDraft(code);
                  setShowSource(false);
                }}>取消</button>
                <button type="button" className="adk-btn adk-btn-primary adk-btn-sm" onClick={() => {
                  onSaveCode(draft);
                  setShowSource(false);
                }}>保存图表</button>
              </div>
            </div>
          ) : showSource && (
            <pre style={{ margin: 0, padding: 12, background: 'var(--adk-code-bg)', overflowX: 'auto' }}>
              <code>{code}</code>
            </pre>
          )}
        </>
      )}
    </div>
  );
};
