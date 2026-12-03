import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useColorScheme } from '@haklex/rich-editor';
import type { MermaidRendererProps } from '@haklex/rich-editor/renderers';
import { renderMermaid } from '@haklex/rich-renderer-mermaid/utils';
import DOMPurify from 'dompurify';
import { parse } from 'pele';
import { Maximize2, Minus, Plus, X } from 'lucide-react';
import type { DocumentDiagramAnchor } from '../../src/shared/schema.js';
import { postToParent } from './bridge';

function nativeEdges(source: string): Map<string, DocumentDiagramAnchor> {
  const model = parse(source);
  const edges = model.type === 'flowchart'
    ? model.edges.map(({ id, start, end }) => [id, start, end] as const)
    : model.type === 'sequence'
      ? model.messages.filter(({ from, to }) => from && to).map(({ id, from, to }) => ['i' + id, from!, to!] as const)
      : model.type === 'state'
        ? model.relations.map(({ id1, id2 }, index) => ['edge' + index, id1, id2] as const)
        : [];
  const pairs = new Map<string, number>();
  const anchors = new Map<string, DocumentDiagramAnchor>();
  for (const [id, from, to] of edges) {
    const key = JSON.stringify([from, to]);
    const index = pairs.get(key) ?? 0;
    pairs.set(key, index + 1);
    if (id) anchors.set(id, { kind: 'edge', from, to, index });
  }
  return anchors;
}

function prepareDiagram(source: string, scheme: 'light' | 'dark') {
  const { svg, width, height, type } = renderMermaid(source.trim(), scheme);
  const fragment = DOMPurify.sanitize(svg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    FORBID_TAGS: ['style', 'foreignObject', 'image', 'use', 'a'],
    RETURN_DOM_FRAGMENT: true,
  });
  const diagram = fragment.querySelector('svg');
  if (!diagram) throw new Error('无法显示 Mermaid 图');
  const labels = new Map([...diagram.querySelectorAll('.pele-edge-label[data-id]')]
    .map((label) => [label.getAttribute('data-id'), label.textContent?.trim()]));
  const edges = nativeEdges(source.trim());
  for (const target of diagram.querySelectorAll('.pele-node[data-id], .pele-edge[data-id], .pele-edge-label[data-id]')) {
    const id = target.getAttribute('data-id');
    if (!id) continue;
    const sequence = target.classList.contains('pele-actor');
    const isNode = target.classList.contains('pele-node');
    const label = (isNode ? target.querySelector('text')?.textContent?.trim() : labels.get(id)) || id;
    const kind = isNode ? (sequence ? 'participant' : 'node') : 'edge';
    target.setAttribute('data-mermaid-element', kind === 'edge' && type === 'sequence'
      ? 'edge:' + id + ':' + label
      : kind + ':' + id);
    target.setAttribute('data-mermaid-label', label);
    const anchor = isNode ? { kind: 'node', id } : edges.get(id);
    if (anchor) target.setAttribute('data-mermaid-anchor', JSON.stringify(anchor));
    if (!target.matches('.pele-actor-footer, .pele-edge-label')) {
      target.setAttribute('role', 'button');
      target.setAttribute('tabindex', '0');
      target.setAttribute('aria-label', '批注 ' + label);
    }
    if (target.matches('.pele-edge')) {
      const path = target.querySelector('path:not(.pele-marker)');
      if (path) {
        const hitArea = path.cloneNode(false) as SVGPathElement;
        hitArea.setAttribute('class', 'dsh-diagram-edge-hit');
        target.prepend(hitArea);
      }
    }
  }
  return { html: diagram.outerHTML, width, height, type };
}

function readDiagram(source: string, scheme: 'light' | 'dark') {
  try {
    return { diagram: prepareDiagram(source, scheme), error: '' };
  } catch (error) {
    return { diagram: null, error: error instanceof Error ? error.message : String(error) };
  }
}

export function HaklexMermaidDiagram({ content, onContentChange }: MermaidRendererProps) {
  const scheme = useColorScheme();
  const { diagram, error: renderError } = useMemo(() => readDiagram(content, scheme), [content, scheme]);
  const sourceId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number; moved: boolean } | null>(null);
  const [view, setView] = useState<'preview' | 'source' | null>(null);
  const [title, setTitle] = useState('Mermaid');
  const [draft, setDraft] = useState(content);
  const [draftBase, setDraftBase] = useState(content);
  const [draftPreview, setDraftPreview] = useState({ source: content, diagram, error: renderError });
  const [zoom, setZoom] = useState<number | 'fit'>('fit');
  const [fit, setFit] = useState(1);
  const [copyStatus, setCopyStatus] = useState('');
  const editing = view === 'source';
  const displayed = editing ? draftPreview.diagram : diagram;
  const sourceError = draftBase !== content ? '原图已更新。请重新打开源码后合并这次修改。'
    : draftPreview.source === draft ? draftPreview.error : '';

  useEffect(() => {
    if (!editing) return;
    const timer = setTimeout(() => {
      const next = readDiagram(draft, scheme);
      setDraftPreview((previous) => ({ source: draft, diagram: next.diagram ?? previous.diagram, error: next.error }));
    }, 180);
    return () => clearTimeout(timer);
  }, [draft, editing, scheme]);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !displayed || !view) return;
    const update = () => {
      setFit(Math.min(1, Math.max(0.01, Math.min(
        (stage.clientWidth - 32) / displayed.width,
        (stage.clientHeight - 32) / displayed.height,
      ))));
    };
    const observer = new ResizeObserver(update);
    observer.observe(stage);
    update();
    return () => observer.disconnect();
  }, [displayed, view]);

  const scale = zoom === 'fit' ? fit : zoom;
  const editSource = () => {
    setDraft(content);
    setDraftBase(content);
    setDraftPreview({ source: content, diagram, error: renderError });
    setView('source');
  };
  const open = () => {
    const previous = containerRef.current?.closest('[data-block-id]')?.previousElementSibling;
    setTitle(previous?.matches('h1, h2, h3, h4, h5, h6') ? previous.textContent?.trim() || 'Mermaid' : 'Mermaid');
    setCopyStatus('');
    setZoom('fit');
    if (diagram) setView('preview');
    else editSource();
    dialogRef.current?.showModal();
  };
  const save = (event: React.FormEvent) => {
    event.preventDefault();
    if (!onContentChange || !draft.trim() || sourceError) return;
    if (draftPreview.source !== draft) {
      const next = readDiagram(draft, scheme);
      if (!next.diagram) {
        setDraftPreview({ ...draftPreview, source: draft, error: next.error });
        return;
      }
    }
    if (draft !== content) onContentChange(draft);
    setView('preview');
  };

  const comment = (target: EventTarget) => {
    if (!(target instanceof Element)) return;
    const element = target.closest('[data-mermaid-element]');
    const wrapper = containerRef.current?.closest<HTMLElement>('[data-block-id]');
    const elementId = element?.getAttribute('data-mermaid-element');
    const blockId = wrapper?.dataset.blockId;
    if (!blockId || !elementId) return;
    const quote = element?.getAttribute('data-mermaid-label')?.slice(0, 240);
    const native = element?.getAttribute('data-mermaid-anchor');
    dialogRef.current?.close();
    const existing = containerRef.current?.querySelector(
      `.dsh-diagram-inline [data-mermaid-element="${CSS.escape(elementId)}"][data-commented-diagram]`,
    )?.getAttribute('data-commented-diagram');
    if (existing) {
      postToParent({ source: 'dsh-craft-embed', type: 'OPEN_COMMENT', commentId: existing, blockId });
      return;
    }
    postToParent({
      source: 'dsh-craft-embed', type: 'REQUEST_COMMENT',
      anchor: { kind: 'block', blockId, quote, target: { kind: 'mermaid', elementId },
        ...(native ? { diagram: JSON.parse(native) as DocumentDiagramAnchor } : {}) },
    });
  };

  const artwork = diagram && {
    dangerouslySetInnerHTML: { __html: diagram.html },
    onClick: (event: React.MouseEvent) => {
      if (!drag.current?.moved) comment(event.target);
    },
    onKeyDown: (event: React.KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      if (!(event.target instanceof Element) || !event.target.hasAttribute('data-mermaid-element')) return;
      event.preventDefault();
      comment(event.target);
    },
  };

  const stageScale = editing ? fit : scale;
  const stage = (
    <div
      ref={stageRef}
      className="dsh-diagram-stage"
      tabIndex={0}
      aria-label={editing ? 'Mermaid 实时预览' : 'Mermaid 大图'}
      onPointerDown={(event) => {
        drag.current = null;
        if (event.pointerType !== 'mouse' || event.button !== 0) return;
        drag.current = {
          x: event.clientX, y: event.clientY, left: event.currentTarget.scrollLeft,
          top: event.currentTarget.scrollTop, moved: false,
        };
      }}
      onPointerMove={(event) => {
        const start = drag.current;
        if (!start || event.buttons !== 1) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (!start.moved && Math.abs(dx) + Math.abs(dy) < 5) return;
        if (!start.moved) event.currentTarget.setPointerCapture(event.pointerId);
        start.moved = true;
        event.currentTarget.scrollLeft = start.left - dx;
        event.currentTarget.scrollTop = start.top - dy;
      }}
    >
      {displayed && (
        <div className="dsh-diagram-large"
          style={{ width: displayed.width * stageScale, height: displayed.height * stageScale }}
          inert={editing || undefined}
          {...(editing ? { dangerouslySetInnerHTML: { __html: displayed.html } } : artwork)} />
      )}
    </div>
  );

  return (
    <div className="dsh-diagram" ref={containerRef}>
      {artwork ? (
        <div className="dsh-diagram-inline" {...artwork} />
      ) : (
        <p className="dsh-diagram-error" role="status">{renderError}</p>
      )}
      {(diagram || onContentChange) && (
        <button
          className="dsh-btn dsh-diagram-open"
          type="button"
          aria-label={diagram ? '放大查看 Mermaid 图' : '编辑源码'}
          title={diagram ? '放大查看 Mermaid 图' : '编辑源码'}
          onClick={open}
        >
          {diagram ? <Maximize2 size={15} /> : '编辑源码'}
        </button>
      )}

      <dialog ref={dialogRef} className="dsh-diagram-dialog" aria-label="Mermaid 图" onClose={() => {
        drag.current = null;
        setView(null);
      }}>
        {editing && (
          <form className="dsh-diagram-source" onSubmit={save}>
            <header className="dsh-diagram-bar">
              <div className="dsh-diagram-source-title">
                <strong className="dsh-diagram-title" title={title}>{title}</strong>
                <span>编辑源码</span>
              </div>
              <button type="button" className="dsh-btn" onClick={() => {
                if (diagram) setView('preview');
                else dialogRef.current?.close();
              }}>取消</button>
              <button type="submit" className="dsh-btn dsh-btn-primary" disabled={!draft.trim() || Boolean(sourceError)}>保存</button>
            </header>
            <div className="dsh-diagram-split">
              <div className="dsh-diagram-editor">
                <label htmlFor={sourceId}>Mermaid 源码</label>
                <textarea id={sourceId} autoFocus spellCheck={false} value={draft}
                  aria-invalid={Boolean(sourceError)} aria-describedby={sourceError ? `${sourceId}-error` : undefined}
                  onChange={(event) => setDraft(event.target.value)} />
                {sourceError && <p id={`${sourceId}-error`} className="dsh-diagram-error" role="alert">{sourceError}</p>}
              </div>
              {stage}
            </div>
          </form>
        )}
        {view === 'preview' && diagram && artwork && (
          <>
            <header className="dsh-diagram-bar">
              <strong className="dsh-diagram-title" title={title}>{title}</strong>
              <span className="dsh-diagram-size">{diagram.type} · {Math.round(diagram.width)} × {Math.round(diagram.height)}</span>
              {onContentChange && <button type="button" className="dsh-btn" onClick={editSource}>编辑源码</button>}
              <button type="button" className="dsh-btn" onClick={async () => {
                try {
                  await navigator.clipboard.writeText(content);
                  setCopyStatus('已复制');
                } catch {
                  setCopyStatus('复制失败');
                }
              }}>{copyStatus || '复制源码'}</button>
              <button type="button" className="dsh-btn" aria-label="关闭" onClick={() => dialogRef.current?.close()}>
                <X size={16} />
              </button>
            </header>
            {stage}
            <footer className="dsh-diagram-bar dsh-diagram-zoom">
              <button type="button" className="dsh-btn" aria-label="缩小" onClick={() => setZoom(Math.max(0.03, scale / 1.25))}><Minus size={14} /></button>
              <output aria-label="当前缩放">{Math.round(scale * 100)}%</output>
              <button type="button" className="dsh-btn" aria-label="放大" onClick={() => setZoom(Math.min(5, scale * 1.25))}><Plus size={14} /></button>
              <button type="button" className="dsh-btn" onClick={() => setZoom('fit')}>适配窗口</button>
              <button type="button" className="dsh-btn" onClick={() => setZoom(1)}>原尺寸</button>
            </footer>
          </>
        )}
      </dialog>
    </div>
  );
}
