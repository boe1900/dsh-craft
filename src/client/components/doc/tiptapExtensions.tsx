import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Extension, Mark, Node, mergeAttributes } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import TaskItem from '@tiptap/extension-task-item';
import TaskList from '@tiptap/extension-task-list';
import StarterKit from '@tiptap/starter-kit';
import {
  sanitizeSafeHref,
  sanitizeSafeImageSrc,
} from '../../../shared/doc-xml.js';
import type { CommentAnchor, CommentPin, DocAsk, DocRef } from '../../../shared/schema.js';
import {
  IconCheck,
  KindGlyph,
  kindDisplayName,
} from '../CraftIcons.js';
import { DocumentChart } from './DocumentChart.js';
import { ExcalidrawRenderer } from './ExcalidrawRenderer.js';
import { MathExpr } from './MathExpr.js';
import { MermaidRenderer } from './MermaidRenderer.js';
import { RichInlineXml, type RichInlineContext } from './RichInlineXml.js';

export const DocAnnotationsContext = React.createContext<{
  comments: CommentPin[];
  onRequestComment: (anchor: CommentAnchor) => void;
  whiteboards: Record<string, unknown>;
} | null>(null);

function diagramAnnotations(
  context: React.ContextType<typeof DocAnnotationsContext>,
  blockId: string | undefined,
  kind: 'mermaid' | 'whiteboard',
) {
  return new Set(context?.comments.flatMap((comment) => {
    const anchor = comment.anchor;
    return comment.status === 'open' && anchor.kind === 'block' && anchor.blockId === blockId &&
      anchor.target?.kind === kind ? [anchor.target.elementId] : [];
  }));
}

export interface DocEditorBridge {
  getWhiteboards: () => Record<string, unknown>;
  getAsks?: () => DocAsk[];
  onSelectAsk: (blockId: string, askId: string, chosenValue: string) => void;
  onOpenRef: (ref: DocRef) => void;
  onJumpFootnote: (refNum: string) => void;
}

// ============================================================================
// Custom Marks (Underline / Highlight / SafeLink)
// ============================================================================

export const UnderlineMark = Mark.create({
  name: 'underline',
  parseHTML() {
    return [{ tag: 'u' }, { style: 'text-decoration', getAttrs: (v) => (String(v).includes('underline') ? {} : false) }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['u', mergeAttributes(HTMLAttributes), 0];
  },
});

export const HighlightMark = Mark.create({
  name: 'highlight',
  parseHTML() {
    return [{ tag: 'mark' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['mark', mergeAttributes({ class: 'adk-inline-mark' }, HTMLAttributes), 0];
  },
});

export const SafeLinkMark = Mark.create({
  name: 'link',
  inclusive: false,
  addAttributes() {
    return {
      href: {
        default: '#',
        parseHTML: (el) => sanitizeSafeHref(el.getAttribute('href') ?? undefined),
        renderHTML: (attrs) => ({
          href: sanitizeSafeHref(String(attrs.href ?? '#')),
          target: String(attrs.href ?? '').startsWith('#') ? undefined : '_blank',
          rel: 'noopener noreferrer',
          class: 'adk-inline-link',
        }),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'a[href]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['a', mergeAttributes(HTMLAttributes), 0];
  },
});

// ============================================================================
// BlockId + TextAlign Global Attributes & Duplicate-ID Deduplication
// ============================================================================

const BLOCK_ATTR_TYPES = [
  'heading',
  'paragraph',
  'bulletList',
  'taskList',
  'orderedList',
  'blockquote',
  'codeBlock',
  'horizontalRule',
];

const dedupKey = new PluginKey('adkBlockIdDedup');
export const docCommentBlocksKey = new PluginKey<ReadonlySet<string>>('adkDocCommentBlocks');

export const ArtideckBlockAttrExtension = Extension.create({
  name: 'artideckBlockAttrs',

  addGlobalAttributes() {
    return [
      {
        types: BLOCK_ATTR_TYPES,
        attributes: {
          blockId: {
            default: null,
            parseHTML: (el) => el.getAttribute('data-block-id'),
            renderHTML: (attrs) => (attrs.blockId ? { 'data-block-id': attrs.blockId } : {}),
          },
          textAlign: {
            default: null,
            parseHTML: (el) => (el.style?.textAlign ? el.style.textAlign : null),
            renderHTML: (attrs) => (attrs.textAlign ? { style: `text-align: ${attrs.textAlign}` } : {}),
          },
        },
      },
    ];
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: docCommentBlocksKey,
        state: {
          init: () => new Set<string>(),
          apply: (transaction, ids) => transaction.getMeta(docCommentBlocksKey) ?? ids,
        },
        props: {
          decorations(state) {
            const ids = docCommentBlocksKey.getState(state);
            if (!ids?.size) return null;
            const decorations: Decoration[] = [];
            state.doc.forEach((node, pos) => {
              if (ids.has(node.attrs.blockId)) {
                decorations.push(Decoration.node(pos, pos + node.nodeSize, { class: 'adk-doc-commented' }));
              }
            });
            return DecorationSet.create(state.doc, decorations);
          },
        },
      }),
      new Plugin({
        key: dedupKey,
        appendTransaction(transactions, _oldState, newState) {
          if (!transactions.some((tr) => tr.docChanged)) return null;
          const seen = new Set<string>();
          let tr: ReturnType<typeof newState.tr.setNodeMarkup> | null = null;
          let offset = 0;

          newState.doc.forEach((node, pos) => {
            if (node.attrs && 'blockId' in node.attrs) {
              const cur = typeof node.attrs.blockId === 'string' ? node.attrs.blockId : '';
              if (!cur || seen.has(cur)) {
                const nextId = `b_${Date.now().toString(36)}_${(++offset).toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
                seen.add(nextId);
                tr = (tr ?? newState.tr).setNodeMarkup(pos, undefined, {
                  ...node.attrs,
                  blockId: nextId,
                });
              } else {
                seen.add(cur);
              }
            }
          });
          return tr;
        },
      }),
    ];
  },
});

// ============================================================================
// Inline Atom NodeViews
// ============================================================================

const InlineMathView: React.FC<NodeViewProps> = ({ node, updateAttributes, selected }) => {
  const tex = String(node.attrs.tex ?? '');
  const display = Boolean(node.attrs.display);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(tex);

  useEffect(() => setDraft(tex), [tex]);

  return (
    <NodeViewWrapper
      as="span"
      className={`adk-tiptap-inline-node ${selected ? 'is-selected' : ''}`}
      contentEditable={false}
      onDoubleClick={(e: React.MouseEvent) => {
        e.preventDefault();
        setEditing(true);
      }}
      title="双击编辑 LaTeX 公式"
    >
      <MathExpr tex={tex} display={display} />
      {editing && (
        <span className="adk-inline-math-popover" onClick={(e) => e.stopPropagation()}>
          <input
            type="text"
            className="adk-input"
            style={{ width: 200, padding: '3px 7px', fontSize: 12 }}
            value={draft}
            autoFocus
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                updateAttributes({ tex: draft });
                setEditing(false);
              } else if (e.key === 'Escape') {
                setDraft(tex);
                setEditing(false);
              }
            }}
          />
          <button
            type="button"
            className="adk-btn adk-btn-primary"
            style={{ padding: '3px 8px', fontSize: 11 }}
            onClick={() => {
              updateAttributes({ tex: draft });
              setEditing(false);
            }}
          >
            确定
          </button>
        </span>
      )}
    </NodeViewWrapper>
  );
};

const FootnoteView: React.FC<NodeViewProps & { bridgeRef: React.MutableRefObject<DocEditorBridge> }> = ({
  node,
  bridgeRef,
}) => {
  const ref = String(node.attrs.ref ?? '1');
  return (
    <NodeViewWrapper as="sup" contentEditable={false} className="adk-tiptap-inline-node">
      <button
        type="button"
        className="adk-footnote-sup"
        onClick={(e) => {
          e.preventDefault();
          bridgeRef.current.onJumpFootnote(ref);
        }}
      >
        [{ref}]
      </button>
    </NodeViewWrapper>
  );
};

const DocRefView: React.FC<NodeViewProps & { bridgeRef: React.MutableRefObject<DocEditorBridge> }> = ({
  node,
  editor,
  getPos,
  bridgeRef,
  selected,
}) => {
  const annotations = useContext(DocAnnotationsContext);
  let blockId: string | undefined;
  const attrs = node.attrs;
  const targetKind = String(attrs.targetKind || 'document') as DocRef['targetKind'];
  const artifactId = String(attrs.artifactId ?? '');
  const label = String(attrs.label ?? '');
  const subId = String(attrs.subId ?? '');
  const frame = String(attrs.frame ?? '');
  const embed = Boolean(attrs.embed);

  const refObj: DocRef = useMemo(
    () => ({
      targetKind,
      artifactId,
      label: label || undefined,
      subId: subId || undefined,
      group: attrs.group ? String(attrs.group) : undefined,
      block: attrs.block ? String(attrs.block) : undefined,
      frame: frame || undefined,
      to: attrs.to ? String(attrs.to) : undefined,
      shot: attrs.shot ? String(attrs.shot) : undefined,
      embed,
    }),
    [attrs, targetKind, artifactId, label, subId, frame, embed],
  );

  // Render standalone embedded whiteboard card when <p><ref embed="true" whiteboard="..." /></p> is alone in its paragraph
  let isStandaloneInParent = false;
  if (embed && targetKind === 'whiteboard' && typeof getPos === 'function') {
    try {
      const pos = getPos();
      if (typeof pos === 'number') {
        const $pos = editor.state.doc.resolve(pos);
        const parent = $pos.parent;
        const id = $pos.depth ? $pos.node(1).attrs.blockId : undefined;
        blockId = typeof id === 'string' ? id : undefined;
        const grandparent = $pos.depth >= 2 ? $pos.node($pos.depth - 1) : null;
        if (parent.type.name === 'paragraph' && grandparent?.type.name !== 'docAlert') {
          let nonEmptyCount = 0;
          parent.forEach((child) => {
            if (child.isText && !(child.text ?? '').trim()) return;
            nonEmptyCount += 1;
          });
          isStandaloneInParent = nonEmptyCount === 1;
        }
      }
    } catch {
      isStandaloneInParent = false;
    }
  }

  const scene = embed && targetKind === 'whiteboard'
    ? ((annotations?.whiteboards ?? bridgeRef.current.getWhiteboards())[artifactId] as Record<string, unknown> | undefined)
    : undefined;

  if (embed && targetKind === 'whiteboard' && scene && isStandaloneInParent) {
    return (
      <NodeViewWrapper
        as="div"
        className={`adk-doc-embed-wb ${selected ? 'is-selected' : ''}`}
        contentEditable={false}
      >
        <ExcalidrawRenderer
          scene={scene}
          frameId={frame || undefined}
          title={label || `Whiteboard · ${artifactId}`}
          onOpenFull={() => bridgeRef.current.onOpenRef(refObj)}
          commentedElementIds={diagramAnnotations(annotations, blockId, 'whiteboard')}
          onCommentElement={annotations && blockId ? (elementId, quote) => {
            annotations.onRequestComment({
              kind: 'block', blockId, quote: quote.slice(0, 240),
              target: { kind: 'whiteboard', artifactId, frameId: frame || undefined, elementId },
            });
          } : undefined}
        />
      </NodeViewWrapper>
    );
  }

  const displayLabel = label || artifactId;
  const kindLabel =
    targetKind === 'whiteboard'
      ? '白板'
      : targetKind === 'verify'
        ? '验证报告'
        : targetKind === 'report'
          ? '数据报表'
          : targetKind === 'storyboard'
            ? '视频脚本'
            : kindDisplayName(targetKind);
  const subTag = subId || kindLabel;

  return (
    <NodeViewWrapper as="span" contentEditable={false} className="adk-tiptap-inline-node">
      <button
        type="button"
        className={`adk-ref-chip ${selected ? 'is-selected' : ''}`}
        onClick={(e) => {
          e.preventDefault();
          bridgeRef.current.onOpenRef(refObj);
        }}
      >
        <span style={{ color: 'var(--adk-accent)', display: 'inline-flex', alignItems: 'center' }}>
          <KindGlyph kind={targetKind} size={12} />
        </span>
        <span>{displayLabel}</span>
        <span className="adk-ref-tag">{subTag}</span>
      </button>
    </NodeViewWrapper>
  );
};

const DocAskView: React.FC<NodeViewProps> = ({ node, updateAttributes, selected }) => {
  const askId = String(node.attrs.askId ?? 'ask');
  const prompt = String(node.attrs.prompt ?? '');
  const recommend = String(node.attrs.recommend ?? '');
  const chosen = String(node.attrs.chosen ?? '');
  const submitted = Boolean(node.attrs.submitted);

  const options = useMemo(() => {
    try {
      return JSON.parse(String(node.attrs.optionsJson ?? '[]')) as Array<{ value: string; label: string }>;
    } catch {
      return [];
    }
  }, [node.attrs.optionsJson]);

  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as globalThis.Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, [open]);

  const chosenOption = options.find((o) => o.value === chosen);
  const recommendedOpts = options.filter((o) => o.value === recommend);
  const otherOpts = options.filter((o) => o.value !== recommend);

  return (
    <NodeViewWrapper
      as="span"
      ref={wrapRef}
      contentEditable={false}
      className="adk-doc-ask-anchor"
    >
      <button
        type="button"
        data-ask-id={askId}
        aria-expanded={open}
        className={`adk-ask-inline-pill ${chosen ? 'is-chosen' : ''} ${selected ? 'is-selected' : ''}`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        <span className="adk-ask-inline-icon">{chosen ? <IconCheck size={11} /> : '✕'}</span>
        <span className="adk-ask-inline-id">{askId}</span>
        <span>{chosenOption ? chosenOption.label : prompt || '请选择决策项'}</span>
        <span className="adk-ask-inline-status">
          {chosen ? (submitted ? '· 已提交' : '· 已选') : '· 还没选'}
        </span>
      </button>

      {open && (
        <div className="adk-doc-ask-popover" onMouseDown={(e) => e.stopPropagation()}>
          <div className="adk-doc-ask-popover-head">
            <span style={{ fontWeight: 600 }}>{prompt || askId}</span>
            <span className="adk-doc-ask-popover-sub">{chosen ? '点击可更改' : '选一项'}</span>
          </div>

          {recommendedOpts.length > 0 && (
            <div className="adk-doc-ask-group">
              <div className="adk-doc-ask-group-label">推荐</div>
              {recommendedOpts.map((opt) => {
                const isSelected = chosen === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={`adk-doc-ask-opt ${isSelected ? 'is-chosen' : ''}`}
                    onClick={() => {
                      if (!isSelected) updateAttributes({ chosen: opt.value, submitted: false });
                      setOpen(false);
                    }}
                  >
                    <span className="adk-radio-dot" data-checked={isSelected} />
                    <span style={{ flex: 1, textAlign: 'left' }}>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {otherOpts.length > 0 && (
            <div className="adk-doc-ask-group">
              <div className="adk-doc-ask-group-label">{recommendedOpts.length > 0 ? '其他选项' : '选项'}</div>
              {otherOpts.map((opt) => {
                const isSelected = chosen === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    className={`adk-doc-ask-opt ${isSelected ? 'is-chosen' : ''}`}
                    onClick={() => {
                      if (!isSelected) updateAttributes({ chosen: opt.value, submitted: false });
                      setOpen(false);
                    }}
                  >
                    <span className="adk-radio-dot" data-checked={isSelected} />
                    <span style={{ flex: 1, textAlign: 'left' }}>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </NodeViewWrapper>
  );
};

// ============================================================================
// Block NodeViews (Directly Editable DocAlert + Interactive Rich Blocks)
// ============================================================================

const ALERT_TYPES = ['note', 'info', 'tip', 'warning', 'danger'] as const;

const DocAlertView: React.FC<NodeViewProps> = ({ node, updateAttributes, selected }) => {
  const alertType = String(node.attrs.alertType || 'note').toLowerCase();
  const blockId = node.attrs.blockId ? String(node.attrs.blockId) : undefined;
  const label =
    alertType === 'warning'
      ? 'Warning'
      : alertType === 'danger'
        ? 'Danger'
        : alertType === 'tip' || alertType === 'success'
          ? 'Tip'
          : 'Note';

  const cycleType = () => {
    const idx = ALERT_TYPES.indexOf(alertType as (typeof ALERT_TYPES)[number]);
    const next = ALERT_TYPES[(idx + 1) % ALERT_TYPES.length];
    updateAttributes({ alertType: next });
  };

  return (
    <NodeViewWrapper
      as="div"
      className={`adk-doc-alert-node ${selected ? 'is-selected' : ''}`}
      data-type={alertType}
      data-block-id={blockId}
    >
      <div className="adk-doc-alert-header" contentEditable={false}>
        <button
          type="button"
          className="adk-doc-alert-badge"
          onClick={cycleType}
          title="点击切换提示类型 (Note / Tip / Warning / Danger)"
        >
          {alertType === 'warning'
            ? '⚠'
            : alertType === 'danger'
              ? '⛔'
              : alertType === 'tip' || alertType === 'success'
                ? '✦'
                : 'ⓘ'}
          <span>{label}</span>
        </button>
      </div>
      <NodeViewContent className="adk-doc-alert-body" />
    </NodeViewWrapper>
  );
};

const DocMermaidView: React.FC<NodeViewProps> = ({ node, updateAttributes, selected }) => {
  const annotations = useContext(DocAnnotationsContext);
  const code = String(node.attrs.code ?? '');
  const blockId = node.attrs.blockId ? String(node.attrs.blockId) : undefined;

  return (
    <NodeViewWrapper
      as="div"
      className={selected ? 'is-selected' : undefined}
      data-block-id={blockId}
      contentEditable={false}
    >
      <MermaidRenderer
        code={code}
        commentedElementIds={diagramAnnotations(annotations, blockId, 'mermaid')}
        onCommentElement={annotations && blockId ? (elementId, quote) => {
          annotations.onRequestComment({
            kind: 'block', blockId, quote: quote.slice(0, 240),
            target: { kind: 'mermaid', elementId },
          });
        } : undefined}
        onSaveCode={(next) => updateAttributes({ code: next })}
      />
    </NodeViewWrapper>
  );
};

const DocChartView: React.FC<NodeViewProps> = ({ node, updateAttributes, selected }) => {
  const specJson = String(node.attrs.specJson ?? '{}');
  const blockId = node.attrs.blockId ? String(node.attrs.blockId) : undefined;
  return (
    <NodeViewWrapper
      as="div"
      className={selected ? 'is-selected' : undefined}
      data-block-id={blockId}
      contentEditable={false}
    >
      <DocumentChart source={specJson} onSave={(next) => updateAttributes({ specJson: next })} />
    </NodeViewWrapper>
  );
};

const DocStepsView: React.FC<NodeViewProps & { bridgeRef: React.MutableRefObject<DocEditorBridge> }> = ({
  node,
  updateAttributes,
  bridgeRef,
  selected,
}) => {
  const blockId = node.attrs.blockId ? String(node.attrs.blockId) : undefined;
  const steps = useMemo(() => {
    try {
      return JSON.parse(String(node.attrs.stepsJson ?? '[]')) as Array<{
        id: string;
        title: string;
        bodyXml: string;
      }>;
    } catch {
      return [];
    }
  }, [node.attrs.stepsJson]);

  const inlineCtx: RichInlineContext = {
    asks: bridgeRef.current.getAsks?.(),
    embeddedWhiteboards: bridgeRef.current.getWhiteboards(),
    onOpenRef: (r) => bridgeRef.current.onOpenRef(r),
    onJumpFootnote: (f) => bridgeRef.current.onJumpFootnote(f),
    onSelectAsk: (askId, val) => bridgeRef.current.onSelectAsk(blockId ?? askId, askId, val),
  };

  return (
    <NodeViewWrapper
      as="div"
      className={`adk-doc-steps ${selected ? 'is-selected' : ''}`}
      data-block-id={blockId}
      contentEditable={false}
    >
      {steps.map((st, sIdx) => (
        <div key={st.id || sIdx} className="adk-doc-step">
          <div className="adk-doc-step-num">{sIdx + 1}</div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <input
              type="text"
              className="adk-doc-step-title-input"
              value={st.title}
              onChange={(e) => {
                const next = steps.map((item, i) => (i === sIdx ? { ...item, title: e.target.value } : item));
                updateAttributes({ stepsJson: JSON.stringify(next) });
              }}
            />
            <div className="adk-doc-step-body">
              <RichInlineXml xml={st.bodyXml} ctx={inlineCtx} />
            </div>
          </div>
        </div>
      ))}
    </NodeViewWrapper>
  );
};

const DocTableView: React.FC<NodeViewProps & { bridgeRef: React.MutableRefObject<DocEditorBridge> }> = ({
  node,
  bridgeRef,
  selected,
}) => {
  const blockId = node.attrs.blockId ? String(node.attrs.blockId) : undefined;
  const rows = useMemo(() => {
    try {
      return JSON.parse(String(node.attrs.rowsJson ?? '[]')) as Array<
        Array<{ isHeader: boolean; contentXml: string }>
      >;
    } catch {
      return [];
    }
  }, [node.attrs.rowsJson]);

  const inlineCtx: RichInlineContext = {
    asks: bridgeRef.current.getAsks?.(),
    embeddedWhiteboards: bridgeRef.current.getWhiteboards(),
    onOpenRef: (r) => bridgeRef.current.onOpenRef(r),
    onJumpFootnote: (f) => bridgeRef.current.onJumpFootnote(f),
    onSelectAsk: (askId, val) => bridgeRef.current.onSelectAsk(blockId ?? askId, askId, val),
  };

  return (
    <NodeViewWrapper
      as="div"
      className={`adk-doc-table-wrap ${selected ? 'is-selected' : ''}`}
      data-block-id={blockId}
      contentEditable={false}
    >
      <table className="adk-doc-table">
        <tbody>
          {rows.map((r, rIdx) => (
            <tr key={rIdx}>
              {r.map((cell, cIdx) => {
                const Tag = cell.isHeader ? 'th' : 'td';
                return (
                  <Tag key={cIdx}>
                    <RichInlineXml xml={cell.contentXml} ctx={inlineCtx} />
                  </Tag>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </NodeViewWrapper>
  );
};

const DocDetailsView: React.FC<NodeViewProps & { bridgeRef: React.MutableRefObject<DocEditorBridge> }> = ({
  node,
  updateAttributes,
  bridgeRef,
  selected,
}) => {
  const blockId = node.attrs.blockId ? String(node.attrs.blockId) : undefined;
  const summary = String(node.attrs.summary ?? '查看详情');
  const open = Boolean(node.attrs.open);
  const codeLang = String(node.attrs.codeLang ?? '');
  const code = String(node.attrs.code ?? '');
  const bodyXml = String(node.attrs.bodyXml ?? '');

  const inlineCtx: RichInlineContext = {
    asks: bridgeRef.current.getAsks?.(),
    embeddedWhiteboards: bridgeRef.current.getWhiteboards(),
    onOpenRef: (r) => bridgeRef.current.onOpenRef(r),
    onJumpFootnote: (f) => bridgeRef.current.onJumpFootnote(f),
    onSelectAsk: (askId, val) => bridgeRef.current.onSelectAsk(blockId ?? askId, askId, val),
  };

  return (
    <NodeViewWrapper
      as="div"
      className={selected ? 'is-selected' : undefined}
      data-block-id={blockId}
      contentEditable={false}
    >
      <details
        className="adk-doc-details"
        open={open}
        onToggle={(e) => updateAttributes({ open: (e.currentTarget as HTMLDetailsElement).open })}
      >
        <summary>{summary}</summary>
        <div className="adk-doc-details-body">
          {code || codeLang ? (
            <pre className="adk-doc-codeblock" style={{ margin: 0 }}>
              <code>{code}</code>
            </pre>
          ) : (
            <RichInlineXml xml={bodyXml} ctx={inlineCtx} />
          )}
        </div>
      </details>
    </NodeViewWrapper>
  );
};

const DocMathBlockView: React.FC<NodeViewProps> = ({ node, updateAttributes, selected }) => {
  const blockId = node.attrs.blockId ? String(node.attrs.blockId) : undefined;
  const tex = String(node.attrs.tex ?? '');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(tex);

  useEffect(() => setDraft(tex), [tex]);

  return (
    <NodeViewWrapper
      as="div"
      className={`adk-doc-math-block ${selected ? 'is-selected' : ''}`}
      data-block-id={blockId}
      contentEditable={false}
      onDoubleClick={() => setEditing((v) => !v)}
      title="双击编辑块级公式"
    >
      {editing ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: '100%' }}>
          <textarea
            className="adk-input"
            style={{ width: '100%', minHeight: 72, fontFamily: 'var(--adk-font-mono)', fontSize: 12 }}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
            <button type="button" className="adk-btn" onClick={() => setEditing(false)}>
              取消
            </button>
            <button
              type="button"
              className="adk-btn adk-btn-primary"
              onClick={() => {
                updateAttributes({ tex: draft });
                setEditing(false);
              }}
            >
              保存公式
            </button>
          </div>
        </div>
      ) : (
        <MathExpr tex={tex} display />
      )}
    </NodeViewWrapper>
  );
};

const DocImageView: React.FC<NodeViewProps> = ({ node, selected }) => {
  const blockId = node.attrs.blockId ? String(node.attrs.blockId) : undefined;
  const safeSrc = sanitizeSafeImageSrc(String(node.attrs.src ?? ''));
  const alt = String(node.attrs.alt ?? '');
  const caption = String(node.attrs.caption ?? '');
  const width = String(node.attrs.width ?? '');
  const height = String(node.attrs.height ?? '');

  return (
    <NodeViewWrapper
      as="figure"
      className={selected ? 'is-selected' : undefined}
      style={{ margin: '12px 0', textAlign: 'center' }}
      data-block-id={blockId}
      contentEditable={false}
    >
      {safeSrc ? (
        <img
          src={safeSrc}
          alt={alt}
          style={{
            maxWidth: '100%',
            width: width || undefined,
            height: height || undefined,
            borderRadius: 6,
            border: '1px solid var(--adk-border)',
          }}
        />
      ) : (
        <div
          style={{
            padding: '12px',
            borderRadius: 6,
            border: '1px dashed var(--adk-border)',
            fontSize: 12,
            color: 'var(--adk-text-muted)',
          }}
        >
          图片链接受限或缺失
        </div>
      )}
      {caption && (
        <figcaption style={{ fontSize: 12, color: 'var(--adk-text-muted)', marginTop: 6 }}>
          {caption}
        </figcaption>
      )}
    </NodeViewWrapper>
  );
};

const DocFootnoteSectionView: React.FC<NodeViewProps & { bridgeRef: React.MutableRefObject<DocEditorBridge> }> = ({
  node,
  bridgeRef,
  selected,
}) => {
  const blockId = node.attrs.blockId ? String(node.attrs.blockId) : undefined;
  const defs = useMemo(() => {
    try {
      return JSON.parse(String(node.attrs.defsJson ?? '[]')) as Array<{ ref: string; contentXml: string }>;
    } catch {
      return [];
    }
  }, [node.attrs.defsJson]);

  const inlineCtx: RichInlineContext = {
    asks: bridgeRef.current.getAsks?.(),
    embeddedWhiteboards: bridgeRef.current.getWhiteboards(),
    onOpenRef: (r) => bridgeRef.current.onOpenRef(r),
    onJumpFootnote: (f) => bridgeRef.current.onJumpFootnote(f),
    onSelectAsk: (askId, val) => bridgeRef.current.onSelectAsk(blockId ?? askId, askId, val),
  };

  return (
    <NodeViewWrapper
      as="div"
      className={`adk-footnote-section ${selected ? 'is-selected' : ''}`}
      data-block-id={blockId}
      contentEditable={false}
    >
      {defs.map((d) => (
        <div key={d.ref} id={`adk-fn-${d.ref}`} style={{ display: 'flex', gap: 6, marginBottom: 4 }}>
          <span style={{ fontWeight: 600, color: 'var(--adk-accent)' }}>[{d.ref}]</span>
          <div>
            <RichInlineXml xml={d.contentXml} ctx={inlineCtx} />
          </div>
        </div>
      ))}
    </NodeViewWrapper>
  );
};

// ============================================================================
// Extension Factory
// ============================================================================

export function createArtideckExtensions(bridgeRef: React.MutableRefObject<DocEditorBridge>) {
  const InlineMathNode = Node.create({
    name: 'inlineMath',
    inline: true,
    group: 'inline',
    atom: true,
    addAttributes() {
      return {
        tex: { default: '' },
        display: { default: false },
      };
    },
    renderHTML({ HTMLAttributes }) {
      return ['span', mergeAttributes(HTMLAttributes, { 'data-adk-node': 'inlineMath' }), String(HTMLAttributes.tex ?? '')];
    },
    addNodeView() {
      return ReactNodeViewRenderer(InlineMathView);
    },
  });

  const FootnoteNode = Node.create({
    name: 'footnoteRef',
    inline: true,
    group: 'inline',
    atom: true,
    addAttributes() {
      return { ref: { default: '1' } };
    },
    renderHTML({ HTMLAttributes }) {
      return ['sup', mergeAttributes(HTMLAttributes), `[${String(HTMLAttributes.ref ?? '1')}]`];
    },
    addNodeView() {
      return ReactNodeViewRenderer((props) => <FootnoteView {...props} bridgeRef={bridgeRef} />);
    },
  });

  const DocRefNode = Node.create({
    name: 'docRef',
    inline: true,
    group: 'inline',
    atom: true,
    addAttributes() {
      return {
        targetKind: { default: 'document' },
        artifactId: { default: '' },
        label: { default: '' },
        subId: { default: '' },
        group: { default: '' },
        block: { default: '' },
        frame: { default: '' },
        to: { default: '' },
        shot: { default: '' },
        embed: { default: false },
      };
    },
    renderHTML({ HTMLAttributes }) {
      return ['span', mergeAttributes(HTMLAttributes, { class: 'adk-ref-chip' }), String(HTMLAttributes.label || HTMLAttributes.artifactId || 'ref')];
    },
    addNodeView() {
      return ReactNodeViewRenderer((props) => <DocRefView {...props} bridgeRef={bridgeRef} />);
    },
  });

  const DocAskNode = Node.create({
    name: 'docAsk',
    inline: true,
    group: 'inline',
    atom: true,
    addAttributes() {
      return {
        askId: { default: 'ask' },
        prompt: { default: '' },
        recommend: { default: '' },
        chosen: { default: '' },
        submitted: { default: false },
        optionsJson: { default: '[]' },
      };
    },
    renderHTML({ HTMLAttributes }) {
      return ['span', mergeAttributes(HTMLAttributes, { class: 'adk-ask-inline-pill' }), String(HTMLAttributes.prompt || HTMLAttributes.askId || 'ask')];
    },
    addNodeView() {
      return ReactNodeViewRenderer(DocAskView);
    },
  });

  const DocAlertNode = Node.create({
    name: 'docAlert',
    group: 'block',
    content: 'block+',
    isolating: true,
    defining: true,
    addAttributes() {
      return {
        blockId: { default: null },
        alertType: { default: 'note' },
      };
    },
    renderHTML({ HTMLAttributes }) {
      return ['div', mergeAttributes(HTMLAttributes, { class: 'adk-doc-alert-node' }), 0];
    },
    addNodeView() {
      return ReactNodeViewRenderer(DocAlertView);
    },
  });

  const DocMermaidNode = Node.create({
    name: 'docMermaid',
    group: 'block',
    atom: true,
    draggable: true,
    addAttributes() {
      return {
        blockId: { default: null },
        code: { default: 'flowchart LR\n  A[Start] --> B[End]' },
      };
    },
    renderHTML({ HTMLAttributes }) {
      return ['div', mergeAttributes(HTMLAttributes, { 'data-adk-node': 'docMermaid' })];
    },
    addNodeView() {
      return ReactNodeViewRenderer(DocMermaidView);
    },
  });

  const DocChartNode = Node.create({
    name: 'docChart',
    group: 'block',
    atom: true,
    draggable: true,
    addAttributes() {
      return {
        blockId: { default: null },
        specJson: { default: '{}' },
      };
    },
    renderHTML({ HTMLAttributes }) {
      return ['div', mergeAttributes(HTMLAttributes, { 'data-adk-node': 'docChart' })];
    },
    addNodeView() {
      return ReactNodeViewRenderer(DocChartView);
    },
  });

  const DocStepsNode = Node.create({
    name: 'docSteps',
    group: 'block',
    atom: true,
    addAttributes() {
      return {
        blockId: { default: null },
        stepsJson: { default: '[]' },
      };
    },
    renderHTML({ HTMLAttributes }) {
      return ['div', mergeAttributes(HTMLAttributes, { 'data-adk-node': 'docSteps' })];
    },
    addNodeView() {
      return ReactNodeViewRenderer((props) => <DocStepsView {...props} bridgeRef={bridgeRef} />);
    },
  });

  const DocTableNode = Node.create({
    name: 'docTable',
    group: 'block',
    atom: true,
    addAttributes() {
      return {
        blockId: { default: null },
        rowsJson: { default: '[]' },
      };
    },
    renderHTML({ HTMLAttributes }) {
      return ['div', mergeAttributes(HTMLAttributes, { 'data-adk-node': 'docTable' })];
    },
    addNodeView() {
      return ReactNodeViewRenderer((props) => <DocTableView {...props} bridgeRef={bridgeRef} />);
    },
  });

  const DocDetailsNode = Node.create({
    name: 'docDetails',
    group: 'block',
    atom: true,
    addAttributes() {
      return {
        blockId: { default: null },
        summary: { default: '查看详情' },
        open: { default: false },
        codeLang: { default: '' },
        code: { default: '' },
        bodyXml: { default: '' },
      };
    },
    renderHTML({ HTMLAttributes }) {
      return ['div', mergeAttributes(HTMLAttributes, { 'data-adk-node': 'docDetails' })];
    },
    addNodeView() {
      return ReactNodeViewRenderer((props) => <DocDetailsView {...props} bridgeRef={bridgeRef} />);
    },
  });

  const DocMathBlockNode = Node.create({
    name: 'docMathBlock',
    group: 'block',
    atom: true,
    addAttributes() {
      return {
        blockId: { default: null },
        tex: { default: '' },
      };
    },
    renderHTML({ HTMLAttributes }) {
      return ['div', mergeAttributes(HTMLAttributes, { 'data-adk-node': 'docMathBlock' })];
    },
    addNodeView() {
      return ReactNodeViewRenderer(DocMathBlockView);
    },
  });

  const DocImageNode = Node.create({
    name: 'docImage',
    group: 'block',
    atom: true,
    addAttributes() {
      return {
        blockId: { default: null },
        src: { default: '' },
        alt: { default: '' },
        width: { default: '' },
        height: { default: '' },
        caption: { default: '' },
      };
    },
    renderHTML({ HTMLAttributes }) {
      return ['div', mergeAttributes(HTMLAttributes, { 'data-adk-node': 'docImage' })];
    },
    addNodeView() {
      return ReactNodeViewRenderer(DocImageView);
    },
  });

  const DocFootnoteSectionNode = Node.create({
    name: 'docFootnoteSection',
    group: 'block',
    atom: true,
    addAttributes() {
      return {
        blockId: { default: null },
        defsJson: { default: '[]' },
      };
    },
    renderHTML({ HTMLAttributes }) {
      return ['div', mergeAttributes(HTMLAttributes, { 'data-adk-node': 'docFootnoteSection' })];
    },
    addNodeView() {
      return ReactNodeViewRenderer((props) => <DocFootnoteSectionView {...props} bridgeRef={bridgeRef} />);
    },
  });

  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4] },
      codeBlock: { HTMLAttributes: { class: 'adk-doc-codeblock' } },
      blockquote: { HTMLAttributes: { class: 'adk-doc-blockquote' } },
    }),
    TaskList,
    TaskItem.configure({ nested: true }),
    ArtideckBlockAttrExtension,
    UnderlineMark,
    HighlightMark,
    SafeLinkMark,
    InlineMathNode,
    FootnoteNode,
    DocRefNode,
    DocAskNode,
    DocAlertNode,
    DocMermaidNode,
    DocChartNode,
    DocStepsNode,
    DocTableNode,
    DocDetailsNode,
    DocMathBlockNode,
    DocImageNode,
    DocFootnoteSectionNode,
  ];
}
