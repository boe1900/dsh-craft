import type { Editor } from '@tiptap/react';
import { Fragment, type Node as DocNode } from '@tiptap/pm/model';
import { NodeSelection, Selection } from '@tiptap/pm/state';
import React, { useEffect, useRef, useState } from 'react';
import { IconComment } from '../CraftIcons.js';

interface DocumentBlocksProps {
  editor: Editor | null;
  onComment: (blockId: string) => void;
  children: React.ReactNode;
}

const formats = [
  ['paragraph', '¶', '正文'],
  ['heading1', 'H₁', '一级标题'],
  ['heading2', 'H₂', '二级标题'],
  ['heading3', 'H₃', '三级标题'],
  ['bulletList', '≡', '无序列表'],
  ['orderedList', '≣', '有序列表'],
  ['taskList', '☑', '待办列表'],
  ['blockquote', '❞', '引用'],
  ['codeBlock', '‹›', '代码块'],
] as const;

type BlockFormat = (typeof formats)[number][0];

function locateBlock(editor: Editor, id: string) {
  const doc = editor.state.doc;
  let pos = 0;
  for (let index = 0; index < doc.childCount; index++) {
    const node = doc.child(index);
    if (node.attrs.blockId === id) return { node, pos, index };
    pos += node.nodeSize;
  }
  return null;
}

function textBlocks(node: DocNode): DocNode[] {
  if (node.isTextblock) return [node];
  const children: DocNode[] = [];
  if (node.type.name === 'blockquote') node.forEach((child) => children.push(child));
  if (['bulletList', 'orderedList', 'taskList'].includes(node.type.name)) {
    for (let index = 0; index < node.childCount; index++) {
      const item = node.child(index);
      if (item.childCount !== 1 || !item.firstChild?.isTextblock) return [];
      children.push(item.firstChild);
    }
  }
  return children.every((child) => child.isTextblock) ? children : [];
}

function convertBlock(editor: Editor, node: DocNode, format: BlockFormat): DocNode[] {
  const { nodes } = editor.schema;
  const parts = textBlocks(node);
  const blockId = node.attrs.blockId;
  const level = format === 'heading1' ? 1 : format === 'heading2' ? 2 : format === 'heading3' ? 3 : null;
  if (format === 'codeBlock') {
    const content = parts.map((part) => part.textBetween(0, part.content.size, '\n', '\n')).join('\n');
    return [nodes.codeBlock!.create({ blockId }, content ? editor.schema.text(content) : undefined)];
  }
  const paragraphs = parts.map((part) => {
    if (part.type.name !== 'codeBlock') return part.content;
    return Fragment.fromArray(part.textContent.split('\n').flatMap((line, index) => [
      ...(index ? [nodes.hardBreak!.create()] : []),
      ...(line ? [editor.schema.text(line)] : []),
    ]));
  });
  if (level || format === 'paragraph') {
    const type = level ? nodes.heading! : nodes.paragraph!;
    return paragraphs.map((content, index) => type.create({
      blockId: index === 0 ? blockId : null, level, textAlign: parts[index]?.attrs.textAlign,
    }, content));
  }
  const nested = paragraphs.map((content, index) => nodes.paragraph!.create({
    textAlign: parts[index]?.attrs.textAlign,
  }, content));
  if (format === 'blockquote') return [nodes.blockquote!.create({ blockId }, nested)];
  const itemType = format === 'taskList' ? nodes.taskItem! : nodes.listItem!;
  return [nodes[format]!.create({ blockId }, nested.map((paragraph, index) =>
    itemType.create({ checked: node.maybeChild(index)?.attrs.checked ?? false }, paragraph)))];
}

function copyBlock(node: DocNode) {
  if (node.isText) return node;
  const attrs = { ...node.attrs };
  if ('blockId' in attrs) attrs.blockId = `b_${crypto.randomUUID()}`;
  if ('askId' in attrs) attrs.askId = `ask_${crypto.randomUUID()}`;
  const children: DocNode[] = [];
  node.forEach((child) => children.push(copyBlock(child)));
  return node.type.create(attrs, children, node.marks);
}

function dropBoundary(editor: Editor, y: number) {
  let position = editor.state.doc.content.size;
  let line = editor.view.dom.getBoundingClientRect().bottom;
  editor.state.doc.forEach((node, pos) => {
    const element = editor.view.nodeDOM(pos);
    if (!(element instanceof HTMLElement) || pos >= position) return;
    const rect = element.getBoundingClientRect();
    if (y < rect.top + rect.height / 2) {
      position = pos;
      line = rect.top;
    } else {
      line = rect.bottom;
    }
  });
  return { position, line };
}

export const DocumentBlocks: React.FC<DocumentBlocksProps> = ({ editor, onComment, children }) => {
  const [active, setActive] = useState<{ id: string; top: number } | null>(null);
  const [menu, setMenu] = useState<'actions' | 'format' | null>(null);
  const [dropLine, setDropLine] = useState<number | null>(null);
  const paperRef = useRef<HTMLElement>(null);
  const controlsRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; startY: number; moved: boolean } | null>(null);
  const skipClick = useRef(false);

  useEffect(() => {
    if (!menu) return;
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !controlsRef.current?.contains(event.target)) {
        setMenu(null);
        setActive(null);
      }
    }
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [menu]);

  useEffect(() => {
    if (!editor) return;
    function followSelection() {
      if (!editor || !paperRef.current || menu || drag.current) return;
      const caret = editor.state.selection.$from;
      const pos = caret.depth ? caret.before(1) : caret.pos;
      const node = editor.state.doc.nodeAt(pos);
      const element = editor.view.nodeDOM(pos);
      const id = node?.attrs.blockId;
      if (typeof id === 'string' && element instanceof HTMLElement) {
        setActive({ id, top: element.getBoundingClientRect().top - paperRef.current.getBoundingClientRect().top });
      }
    }
    editor.on('selectionUpdate', followSelection);
    return () => { editor.off('selectionUpdate', followSelection); };
  }, [editor, menu]);

  const moveBlock = (id: string, boundary: number) => {
    if (!editor) return;
    const block = locateBlock(editor, id);
    if (!block || boundary >= block.pos && boundary <= block.pos + block.node.nodeSize) return;
    const target = boundary > block.pos ? boundary - block.node.nodeSize : boundary;
    const transaction = editor.state.tr.delete(block.pos, block.pos + block.node.nodeSize).insert(target, block.node);
    transaction.setSelection(NodeSelection.create(transaction.doc, target));
    editor.view.dispatch(transaction.scrollIntoView());
    setActive(null);
  };

  const block = active && editor ? locateBlock(editor, active.id) : null;
  const parts = block ? textBlocks(block.node) : [];
  const currentFormat = block?.node.type.name === 'heading' ? `heading${block.node.attrs.level}` : block?.node.type.name;
  const currentLabel = formats.find(([format]) => format === currentFormat)?.[2];

  return (
    <main
      ref={paperRef}
      className="adk-doc-paper adk-doc-prosemirror"
      onPointerMove={(event) => {
        if (!editor || menu || drag.current || !(event.target instanceof Element)) return;
        const root = editor.view.dom;
        if (!root.contains(event.target)) return;
        let element: Element = event.target;
        while (element.parentElement && element.parentElement !== root) element = element.parentElement;
        if (element.parentElement !== root) return;
        const anchor = element.matches('[data-block-id]') ? element : element.querySelector('[data-block-id]');
        const id = anchor?.getAttribute('data-block-id');
        if (!id) return;
        const top = element.getBoundingClientRect().top - event.currentTarget.getBoundingClientRect().top;
        setActive((previous) => previous?.id === id && previous.top === top ? previous : { id, top });
      }}
      onPointerLeave={() => { if (!menu && !drag.current) setActive(null); }}
    >
      {children}
      {dropLine !== null && <div className="adk-doc-drop-line" style={{ top: dropLine }} />}
      {editor && active && block && (
        <>
          <button
            type="button"
            className="adk-tool-btn adk-doc-block-comment"
            style={{ top: active.top }}
            title="批注此块"
            aria-label="批注此块"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onComment(active.id)}
          ><IconComment size={15} /></button>
          <div className="adk-doc-block-controls" ref={controlsRef} style={{ top: active.top }}
            onKeyDown={(event) => {
              if (event.key !== 'Escape') return;
              if (menu === 'format') setMenu('actions');
              else setMenu(null);
              controlsRef.current?.querySelector('button')?.focus();
            }}>
            <button
              type="button"
              className="adk-tool-btn adk-doc-block-handle"
              title="块操作，可拖动"
              aria-label="块操作"
              aria-expanded={menu !== null}
              onPointerDown={(event) => {
                if (event.button !== 0 || editor.state.doc.childCount < 2) return;
                drag.current = { id: active.id, startY: event.clientY, moved: false };
                skipClick.current = false;
                event.currentTarget.setPointerCapture(event.pointerId);
              }}
              onPointerMove={(event) => {
                const current = drag.current;
                const paper = paperRef.current;
                if (!current || !paper || !current.moved && Math.abs(event.clientY - current.startY) < 5) return;
                if (!current.moved) {
                  current.moved = true;
                  setMenu(null);
                }
                const scroll = paper.closest('.adk-doc-scroll');
                const bounds = scroll?.getBoundingClientRect();
                if (scroll && bounds) {
                  if (event.clientY < bounds.top + 30) scroll.scrollTop -= 18;
                  if (event.clientY > bounds.bottom - 30) scroll.scrollTop += 18;
                }
                const drop = dropBoundary(editor, event.clientY);
                setDropLine(drop.line - paper.getBoundingClientRect().top);
              }}
              onPointerUp={(event) => {
                const current = drag.current;
                drag.current = null;
                setDropLine(null);
                if (!current?.moved) return;
                skipClick.current = true;
                moveBlock(current.id, dropBoundary(editor, event.clientY).position);
              }}
              onLostPointerCapture={() => {
                drag.current = null;
                setDropLine(null);
              }}
              onClick={() => {
                if (skipClick.current) {
                  skipClick.current = false;
                  return;
                }
                setMenu(menu ? null : 'actions');
              }}
            ><span aria-hidden="true" className="adk-doc-grip" /></button>
            {menu && (
              <div className="adk-doc-block-menus">
                <div className="adk-doc-card adk-doc-block-menu" aria-label="块操作菜单">
                  <button type="button" className="adk-doc-block-menu-item" disabled={!parts.length}
                    aria-expanded={menu === 'format'} onPointerEnter={() => { if (parts.length) setMenu('format'); }}
                    onClick={() => setMenu('format')}>
                    <span aria-hidden="true">T</span>转换为
                    <small>{currentLabel} ›</small>
                  </button>
                  <hr />
                  <button type="button" className="adk-doc-block-menu-item" onPointerEnter={() => setMenu('actions')} onClick={() => {
                    editor.view.dispatch(editor.state.tr.insert(block.pos + block.node.nodeSize, copyBlock(block.node)));
                    setMenu(null);
                  }}><span aria-hidden="true">▢</span>复制块</button>
                  <button type="button" className="adk-doc-block-menu-item" disabled={block.index === 0}
                    onPointerEnter={() => setMenu('actions')} onClick={() => {
                      setMenu(null);
                      moveBlock(active.id, block.pos - editor.state.doc.child(block.index - 1).nodeSize);
                    }}><span aria-hidden="true">↑</span>上移</button>
                  <button type="button" className="adk-doc-block-menu-item" disabled={block.index === editor.state.doc.childCount - 1}
                    onPointerEnter={() => setMenu('actions')} onClick={() => {
                      setMenu(null);
                      moveBlock(active.id, block.pos + block.node.nodeSize + editor.state.doc.child(block.index + 1).nodeSize);
                    }}><span aria-hidden="true">↓</span>下移</button>
                  <hr />
                  <button type="button" className="adk-doc-block-menu-item is-destructive" onPointerEnter={() => setMenu('actions')} onClick={() => {
                    editor.view.dispatch(editor.state.tr.delete(block.pos, block.pos + block.node.nodeSize));
                    setMenu(null);
                    setActive(null);
                  }}><span aria-hidden="true">×</span>删除整块</button>
                </div>
                {menu === 'format' && (
                  <div className="adk-doc-card adk-doc-block-menu" aria-label="块类型">
                    {formats.map(([format, icon, label]) => (
                      <button type="button" key={format} className="adk-doc-block-menu-item"
                        disabled={format === 'codeBlock' && parts.some((part) => {
                          let supported = true;
                          part.forEach((child) => { if (!child.isText && child.type.name !== 'hardBreak') supported = false; });
                          return !supported;
                        })}
                        onClick={() => {
                          if (format !== currentFormat) {
                            const nodes = convertBlock(editor, block.node, format);
                            const tr = editor.state.tr.replaceWith(block.pos, block.pos + block.node.nodeSize, nodes);
                            tr.setSelection(Selection.near(tr.doc.resolve(block.pos + 1)));
                            editor.view.dispatch(tr);
                          }
                          setMenu(null);
                        }}>
                        <span aria-hidden="true">{icon}</span>{label}
                        {format === currentFormat && <small aria-label="当前类型">✓</small>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </main>
  );
};
