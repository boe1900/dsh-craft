import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  extractMarkdownFromBlocks,
  parseDocXml,
  sanitizeSafeImageSrc,
  serializeDocToXml,
} from '../../shared/doc-xml.js';
import type { UserEditOperation } from '../../shared/protocol.js';
import type {
  Artifact,
  CommentAnchor,
  CommentPin,
  DocBlock,
  DocRef,
  DocumentPayload,
} from '../../shared/schema.js';
import {
  IconArrowUpRight,
  IconCheck,
  IconComment,
  IconDocument,
  IconDownload,
} from './CraftIcons.js';
import {
  ChartRenderer,
  ExcalidrawRenderer,
  MathExpr,
  MermaidRenderer,
  RichInlineXml,
  type RichInlineContext,
} from './DocRichRenderers.js';

interface DocumentViewProps {
  artifact: Artifact;
  payload: DocumentPayload;
  autoWhiteboards?: Record<string, unknown>;
  onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
  onRequestComment: (anchor: CommentAnchor) => void;
  onOpenReferencedArtifact?: (artifactId: string) => void;
}

const TiptapBlockEditor: React.FC<{
  block: DocBlock;
  onSaveMarkdown: (markdown: string) => void;
  onCancel?: () => void;
}> = ({ block, onSaveMarkdown, onCancel }) => {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCommittedRef = useRef(block.markdown);

  const editor = useEditor({
    extensions: [StarterKit],
    content: block.markdown,
    autofocus: 'end',
    onBlur: ({ editor: ed }) => {
      const text = ed.getText({ blockSeparator: '\n' });
      if (timerRef.current) clearTimeout(timerRef.current);
      if (text !== lastCommittedRef.current) {
        lastCommittedRef.current = text;
        onSaveMarkdown(text);
      }
      onCancel?.();
    },
    onUpdate: ({ editor: ed }) => {
      const text = ed.getText({ blockSeparator: '\n' });
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        if (text !== lastCommittedRef.current) {
          lastCommittedRef.current = text;
          onSaveMarkdown(text);
        }
      }, 600);
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (block.markdown !== lastCommittedRef.current && !editor.isFocused) {
      lastCommittedRef.current = block.markdown;
      editor.commands.setContent(block.markdown);
    }
  }, [block.markdown, editor]);

  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    [],
  );

  const isHeading = block.type === 'heading';
  const lvl = block.level ?? 1;
  const fontSize = isHeading ? Math.max(15, 27 - lvl * 3.5) : 14.5;

  return (
    <div
      className="adk-doc-edit-box"
      style={{
        fontSize,
        fontWeight: isHeading ? 650 : 400,
        letterSpacing: isHeading ? '-0.02em' : undefined,
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          onCancel?.();
        } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && editor) {
          e.preventDefault();
          const text = editor.getText({ blockSeparator: '\n' });
          if (text !== lastCommittedRef.current) {
            lastCommittedRef.current = text;
            onSaveMarkdown(text);
          }
          onCancel?.();
        }
      }}
    >
      <EditorContent editor={editor} />
    </div>
  );
};

function downloadText(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function alertStyle(alertType: DocBlock['alertType']): { border: string; bg: string; label: string } {
  switch (alertType) {
    case 'tip':
      return { border: '#15803d', bg: 'rgba(22, 163, 74, 0.05)', label: 'Tip' };
    case 'important':
      return { border: '#7c3aed', bg: 'rgba(124, 58, 237, 0.05)', label: 'Important' };
    case 'warning':
      return { border: '#b45309', bg: 'rgba(245, 158, 11, 0.07)', label: 'Warning' };
    case 'caution':
      return { border: '#dc2626', bg: 'rgba(220, 38, 38, 0.06)', label: 'Caution' };
    default:
      return { border: '#2563eb', bg: 'rgba(37, 99, 235, 0.04)', label: 'Note' };
  }
}

export const DocumentView: React.FC<DocumentViewProps> = ({
  artifact,
  payload,
  autoWhiteboards,
  onCommitEdit,
  onRequestComment,
  onOpenReferencedArtifact,
}) => {
  const mergedWhiteboards = useMemo(
    () => ({ ...(autoWhiteboards ?? {}), ...(payload.embeddedWhiteboards ?? {}) }),
    [autoWhiteboards, payload.embeddedWhiteboards],
  );
  const [mode, setMode] = useState<'read' | 'xml'>('read');
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [rawBlockDraft, setRawBlockDraft] = useState('');
  const [showOutline, setShowOutline] = useState(false);
  const [activeHeadingId, setActiveHeadingId] = useState<string | null>(null);
  const [expandedResolved, setExpandedResolved] = useState<Set<string>>(new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [selectionPop, setSelectionPop] = useState<{
    x: number;
    y: number;
    blockId: string;
    quote: string;
  } | null>(null);

  const xmlFileInputRef = useRef<HTMLInputElement | null>(null);
  const wbFileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const blocks = useMemo(() => {
    if (payload.blocks && payload.blocks.length > 0) return payload.blocks;
    if (payload.xml) return parseDocXml(payload.xml).blocks;
    return [];
  }, [payload.blocks, payload.xml]);

  const currentXml = useMemo(
    () => payload.xml ?? serializeDocToXml(blocks),
    [blocks, payload.xml],
  );

  const [xmlDraft, setXmlDraft] = useState(currentXml);
  useEffect(() => {
    setXmlDraft(currentXml);
  }, [currentXml]);

  const headings = useMemo(
    () => blocks.filter((b) => b.type === 'heading'),
    [blocks],
  );

  const unansweredAsks = useMemo(() => {
    const items: Array<{ blockId: string; askId: string }> = [];
    for (const b of blocks) {
      for (const a of b.asks ?? []) {
        if (!a.chosenValue) items.push({ blockId: b.blockId, askId: a.askId });
      }
    }
    return items;
  }, [blocks]);

  const effectiveActiveHeadingId = activeHeadingId ?? headings.find((h) => (h.level ?? 1) >= 2)?.blockId ?? headings[0]?.blockId ?? null;

  const handleOpenRef = (ref: DocRef) => {
    if (
      onOpenReferencedArtifact &&
      (
        ['slides', 'artboard', 'html', 'document', 'verify'].includes(ref.targetKind) ||
        (ref.targetKind === 'whiteboard' && autoWhiteboards?.[ref.artifactId])
      )
    ) {
      onOpenReferencedArtifact(ref.artifactId);
      return;
    }
    setStatusNotice(
      ref.targetKind === 'whiteboard' && !mergedWhiteboards[ref.artifactId]
        ? `引用白板 "${ref.artifactId}" 尚未创建或挂载，可创建 whiteboard 产物或点击右上角「挂载白板」导入 scene.excalidraw。`
        : `外部产物引用：${ref.targetKind}/${ref.artifactId}${ref.subId ? `#${ref.subId}` : ''}`,
    );
  };

  const handleJumpFootnote = (refNum: string) => {
    const el = scrollRef.current?.querySelector(`[data-footnote-ref="${refNum}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const scrollToBlock = (blockId: string) => {
    const el = scrollRef.current?.querySelector(`[data-block-id="${blockId}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setActiveHeadingId(blockId);
    setShowOutline(false);
  };

  const handleReaderMouseUp = () => {
    if (mode !== 'read' || editingBlockId) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) {
      setSelectionPop(null);
      return;
    }
    const text = sel.toString().trim();
    if (text.length < 2) {
      setSelectionPop(null);
      return;
    }
    const findBlockId = (node: Node | null): string | null => {
      const el = node instanceof Element ? node : node?.parentElement;
      return el?.closest('[data-block-id]')?.getAttribute('data-block-id') ?? null;
    };
    const anchorBlockId = findBlockId(sel.anchorNode);
    const focusBlockId = findBlockId(sel.focusNode);
    if (!anchorBlockId && !focusBlockId) {
      setSelectionPop(null);
      return;
    }
    let primaryBlockId = anchorBlockId ?? focusBlockId!;
    const crossBlock = Boolean(anchorBlockId && focusBlockId && anchorBlockId !== focusBlockId);
    if (crossBlock) {
      const idxA = blocks.findIndex((b) => b.blockId === anchorBlockId);
      const idxF = blocks.findIndex((b) => b.blockId === focusBlockId);
      if (idxF !== -1 && (idxA === -1 || idxF < idxA)) {
        primaryBlockId = focusBlockId!;
      }
    }
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    const prefix = crossBlock ? '[跨段] ' : '';
    setSelectionPop({
      x: rect.left + rect.width / 2,
      y: Math.max(44, rect.top - 8),
      blockId: primaryBlockId,
      quote: `${prefix}${text}`.slice(0, 220),
    });
  };

  const handleXmlUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const xml = await file.text();
    await onCommitEdit({ kind: 'doc_xml_replace', xml });
    setStatusNotice(`已导入 ${file.name}`);
  };

  const handleWhiteboardUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const scene = JSON.parse(await file.text()) as Record<string, unknown>;
      // Infer whiteboard id from doc.xml embedded <ref whiteboard="..."> if any, or filename.
      const wbRef = blocks
        .flatMap((b) => b.refs ?? [])
        .find((r) => r.targetKind === 'whiteboard');
      const whiteboardId = wbRef?.artifactId ?? file.name.replace(/\.excalidraw$/i, '');
      await onCommitEdit({ kind: 'doc_attach_whiteboard', whiteboardId, scene });
      setStatusNotice(`已挂载白板 "${whiteboardId}"`);
    } catch (err) {
      setStatusNotice(`白板 JSON 解析失败: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const renderMarginThreads = (openComments: CommentPin[], resolvedComments: CommentPin[]) => {
    if (openComments.length === 0 && resolvedComments.length === 0) return null;
    return (
      <div className="adk-doc-margin-col">
        {openComments.map((c) => {
          const lastReply = c.replies[c.replies.length - 1];
          const quote = 'quote' in c.anchor ? c.anchor.quote : undefined;
          return (
            <div key={c.id} className="adk-doc-inline-thread" style={{ marginTop: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span
                  style={{
                    fontSize: 11,
                    color: 'var(--adk-ink-2)',
                    fontWeight: 500,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {quote ? quote.slice(0, 32) : '段落批注'}
                </span>
                <span className={`adk-badge ${c.waitingOn === 'agent' ? 'adk-badge-accent' : 'adk-badge-warn'}`}>
                  {c.waitingOn === 'agent' ? '待 Agent' : 'Waiting on you'}
                </span>
              </div>
              {c.body && <div style={{ color: 'var(--adk-ink)', fontSize: 12 }}>{c.body}</div>}
              {lastReply && (
                <div style={{ fontSize: 11.5, color: lastReply.author === 'agent' ? 'var(--adk-accent)' : 'var(--adk-ink-2)' }}>
                  <strong>{lastReply.author === 'agent' ? '↳ Agent ' : '↳ 你 '}</strong>
                  {lastReply.body}
                </div>
              )}
            </div>
          );
        })}

        {resolvedComments.map((c) => {
          const quote = 'quote' in c.anchor ? c.anchor.quote : undefined;
          const isOpen = expandedResolved.has(c.id);
          return (
            <div key={c.id} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <button
                type="button"
                className="adk-doc-resolved-pill"
                onClick={() =>
                  setExpandedResolved((prev) => {
                    const next = new Set(prev);
                    if (next.has(c.id)) next.delete(c.id);
                    else next.add(c.id);
                    return next;
                  })
                }
              >
                <IconCheck size={11} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  已解决 · {quote ?? c.body ?? '批注'}
                </span>
              </button>
              {isOpen && (
                <div className="adk-doc-inline-thread" style={{ marginTop: 0, opacity: 0.78 }}>
                  {c.body && <div style={{ fontSize: 12 }}>{c.body}</div>}
                  {c.replies.map((r) => (
                    <div key={r.id} style={{ fontSize: 11.5, color: 'var(--adk-ink-2)' }}>
                      <strong>{r.author === 'agent' ? '↳ Agent ' : '↳ 你 '}</strong>
                      {r.body}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const renderReadBlock = (block: DocBlock, blockIndex: number) => {
    const inlineCtx: RichInlineContext = {
      asks: block.asks,
      embeddedWhiteboards: mergedWhiteboards,
      onSelectAsk: (askId, chosenValue) =>
        void onCommitEdit({
          kind: 'doc_ask_select',
          blockId: block.blockId,
          askId,
          chosenValue,
        }),
      onOpenRef: handleOpenRef,
      onJumpFootnote: handleJumpFootnote,
    };

    const xmlContent = block.rawXml ?? block.markdown;

    if (block.type === 'heading') {
      const lvl = block.level ?? 1;
      const fs = lvl === 1 ? 26 : lvl === 2 ? 19.5 : lvl === 3 ? 16 : 14.5;
      return (
        <div
          style={{
            fontSize: fs,
            fontWeight: 700,
            letterSpacing: '-0.02em',
            lineHeight: 1.3,
            marginTop: lvl === 1 ? 4 : lvl === 2 ? 14 : 8,
            color: 'var(--adk-ink)',
          }}
        >
          {block.rawXml ? <RichInlineXml xml={block.rawXml} ctx={inlineCtx} /> : block.markdown}
        </div>
      );
    }

    if (block.type === 'hr') {
      return <hr style={{ border: 0, borderTop: '1px solid var(--adk-border)', margin: '10px 0' }} />;
    }

    if (block.type === 'callout') {
      const st = alertStyle(block.alertType);
      return (
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 10,
            border: '1px solid var(--adk-border)',
            borderLeft: `3.5px solid ${st.border}`,
            background: st.bg,
            fontSize: 14.5,
            lineHeight: 1.65,
          }}
        >
          <div style={{ fontSize: 12.5, fontWeight: 600, color: st.border, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 5 }}>
            <span aria-hidden>ⓘ</span>
            <span>{st.label}</span>
          </div>
          <RichInlineXml xml={xmlContent} ctx={inlineCtx} />
        </div>
      );
    }

    if (block.type === 'mermaid') {
      const prevHeading = blocks
        .slice(0, blockIndex)
        .reverse()
        .find((b) => b.type === 'heading');
      return <MermaidRenderer code={block.markdown} caption={prevHeading?.markdown} />;
    }

    if (block.type === 'chart') {
      return <ChartRenderer spec={block.chartSpec} />;
    }

    if (block.type === 'math') {
      return <MathExpr tex={block.markdown} display />;
    }

    if (block.type === 'code') {
      return (
        <div className="adk-doc-card" style={{ overflow: 'hidden' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '5px 12px',
              background: 'var(--adk-surface-2)',
              borderBottom: '1px solid var(--adk-border)',
              fontSize: 11,
              color: 'var(--adk-muted)',
            }}
          >
            <span>{block.codeLang || 'code'}</span>
            <button
              type="button"
              className="adk-btn adk-btn-ghost adk-btn-sm"
              style={{ height: 20, fontSize: 11 }}
              onClick={() => {
                void navigator.clipboard?.writeText(block.markdown);
                setCopiedId(block.blockId);
                setTimeout(() => setCopiedId((c) => (c === block.blockId ? null : c)), 1500);
              }}
            >
              {copiedId === block.blockId ? (
                <>
                  <IconCheck size={11} />
                  已复制
                </>
              ) : (
                '复制'
              )}
            </button>
          </div>
          <pre style={{ margin: 0, padding: 13, fontSize: 12.5, lineHeight: 1.55, overflowX: 'auto', background: 'var(--adk-code-bg)' }}>
            <code>{block.markdown}</code>
          </pre>
        </div>
      );
    }

    if (block.type === 'steps' && block.steps) {
      return (
        <div className="adk-doc-steps">
          {block.steps.map((st, sIdx) => (
            <div key={st.id} className="adk-doc-step-item">
              <div className="adk-doc-step-num">{sIdx + 1}</div>
              <div>
                <div style={{ fontSize: 14.5, fontWeight: 600, marginBottom: 4 }}>{st.title}</div>
                <div className="adk-doc-prose" style={{ fontSize: 14 }}>
                  <RichInlineXml xml={st.bodyXml} ctx={inlineCtx} />
                </div>
              </div>
            </div>
          ))}
        </div>
      );
    }

    if (block.type === 'table' && block.tableRows) {
      return (
        <div className="adk-doc-card" style={{ overflowX: 'auto' }}>
          <table className="adk-doc-table">
            <tbody>
              {block.tableRows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.map((cell, cIdx) =>
                    cell.isHeader ? (
                      <th key={cIdx}>
                        <RichInlineXml xml={cell.contentXml} ctx={inlineCtx} />
                      </th>
                    ) : (
                      <td key={cIdx}>
                        <RichInlineXml xml={cell.contentXml} ctx={inlineCtx} />
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    if ((block.type === 'list' || block.type === 'checklist') && block.listItems) {
      const ListTag = block.ordered ? 'ol' : 'ul';
      return (
        <ListTag start={block.listStart} style={{ margin: 0, paddingLeft: block.type === 'checklist' ? 4 : 22, listStyle: block.type === 'checklist' ? 'none' : undefined }}>
          {block.listItems.map((li, i) => (
            <li key={i} className="adk-doc-prose" style={{ marginBottom: 4, display: block.type === 'checklist' ? 'flex' : undefined, alignItems: 'baseline', gap: 8 }}>
              {block.type === 'checklist' && (
                <input type="checkbox" checked={Boolean(li.checked)} readOnly />
              )}
              <span>
                <RichInlineXml xml={li.contentXml} ctx={inlineCtx} />
              </span>
            </li>
          ))}
        </ListTag>
      );
    }

    if (block.type === 'details') {
      return (
        <details className="adk-doc-card" style={{ padding: '10px 14px' }}>
          <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 13.5, userSelect: 'none' }}>
            {block.summary ?? '查看详情'}
          </summary>
          <div style={{ marginTop: 10 }}>
            {block.codeLang ? (
              <pre style={{ margin: 0, padding: 12, borderRadius: 8, background: 'var(--adk-code-bg)', fontSize: 12.5, lineHeight: 1.55, overflowX: 'auto' }}>
                <code>{block.markdown}</code>
              </pre>
            ) : (
              <div className="adk-doc-prose" style={{ fontSize: 13.5 }}>
                <RichInlineXml xml={block.rawXml ?? block.markdown} ctx={inlineCtx} />
              </div>
            )}
          </div>
        </details>
      );
    }

    if (block.type === 'quote') {
      return (
        <blockquote
          style={{
            margin: 0,
            padding: '4px 0 4px 16px',
            borderLeft: '3px solid var(--adk-border-strong)',
            color: 'var(--adk-ink-2)',
            fontSize: 14.5,
            lineHeight: 1.65,
          }}
        >
          <RichInlineXml xml={xmlContent} ctx={inlineCtx} />
        </blockquote>
      );
    }

    if (block.type === 'image') {
      const safeSrc = sanitizeSafeImageSrc(block.imageSrc);
      return (
        <figure style={{ margin: 0 }}>
          {safeSrc ? (
            <img
              src={safeSrc}
              alt={block.imageAlt ?? block.imageCaption ?? ''}
              style={{ maxWidth: '100%', borderRadius: 10, border: '1px solid var(--adk-border)' }}
            />
          ) : block.imageSrc ? (
            <div className="adk-badge adk-badge-warn">已拦截不安全图片地址</div>
          ) : null}
          {block.imageCaption && (
            <figcaption style={{ fontSize: 12, color: 'var(--adk-muted)', marginTop: 6 }}>
              {block.imageCaption}
            </figcaption>
          )}
        </figure>
      );
    }

    if (block.type === 'footnote_section' && block.footnotes) {
      return (
        <div
          style={{
            paddingTop: 8,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            fontSize: 12.5,
            color: 'var(--adk-muted)',
            lineHeight: 1.55,
          }}
        >
          {block.footnotes.map((fn) => (
            <div key={fn.ref} data-footnote-ref={fn.ref} style={{ display: 'flex', gap: 6 }}>
              <span className="adk-tabular" style={{ fontWeight: 600, color: 'var(--adk-accent)' }}>
                [{fn.ref}]
              </span>
              <span>
                <RichInlineXml xml={fn.contentXml} ctx={inlineCtx} />
              </span>
            </div>
          ))}
        </div>
      );
    }

    // Default paragraph (clean prose + inline tags + fallback ask/refs if structured blocks)
    return (
      <div className="adk-doc-prose">
        <RichInlineXml xml={xmlContent} ctx={inlineCtx} />
        {!block.rawXml && block.asks && block.asks.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
            {block.asks.map((ask) => (
              <div key={ask.askId} className="adk-doc-card" style={{ padding: '9px 12px' }}>
                <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>{ask.prompt}</div>
                <div className="adk-inline-ask" style={{ margin: 0 }}>
                  {(ask.options ?? []).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      className="adk-ask-pill"
                      data-chosen={ask.chosenValue === opt.value ? 'true' : undefined}
                      onClick={() =>
                        void onCommitEdit({
                          kind: 'doc_ask_select',
                          blockId: block.blockId,
                          askId: ask.askId,
                          chosenValue: opt.value,
                        })
                      }
                    >
                      <span className="adk-radio-dot" data-checked={ask.chosenValue === opt.value} style={{ width: 12, height: 12 }} />
                      <span>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        {!block.rawXml && block.refs && block.refs.length > 0 && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
            {block.refs.map((ref, idx) => (
              <button key={idx} type="button" className="adk-ref-chip" onClick={() => handleOpenRef(ref)}>
                <IconArrowUpRight size={11} />
                <span>{ref.label ?? `${ref.targetKind}/${ref.artifactId}`}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="adk-doc-shell">
      <div className="adk-doc-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, position: 'relative' }}>
          <div className="adk-seg">
            {(
              [
                ['read', '阅读'],
                ['xml', 'XML'],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                className="adk-seg-btn"
                data-active={mode === m}
                onClick={() => {
                  setSelectionPop(null);
                  setEditingBlockId(null);
                  setMode(m);
                }}
              >
                {label}
              </button>
            ))}
          </div>
          {mode === 'read' && (
            <span style={{ fontSize: 11, color: 'var(--adk-muted)' }}>
              双击段落可就地编辑
            </span>
          )}

          {headings.length > 0 && mode === 'read' && (
            <button
              type="button"
              className={`adk-btn adk-btn-sm ${showOutline ? 'adk-btn-accent' : ''}`}
              onClick={() => setShowOutline((v) => !v)}
            >
              <IconDocument size={12} />
              大纲 ({headings.length})
            </button>
          )}

          {statusNotice && (
            <span className="adk-badge adk-badge-accent">{statusNotice}</span>
          )}

          {showOutline && (
            <div
              className="adk-doc-card"
              style={{
                position: 'absolute',
                top: 34,
                left: 0,
                zIndex: 40,
                width: 280,
                maxHeight: 320,
                overflowY: 'auto',
                padding: 8,
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
              }}
            >
              {headings.map((h) => (
                <button
                  key={h.blockId}
                  type="button"
                  className="adk-btn adk-btn-ghost adk-btn-sm"
                  style={{
                    justifyContent: 'flex-start',
                    paddingLeft: ((h.level ?? 1) - 1) * 12 + 8,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                  onClick={() => scrollToBlock(h.blockId)}
                >
                  {h.markdown}
                </button>
              ))}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
          <input
            ref={xmlFileInputRef}
            type="file"
            accept=".xml,text/xml"
            style={{ display: 'none' }}
            onChange={(e) => void handleXmlUpload(e)}
          />
          <input
            ref={wbFileInputRef}
            type="file"
            accept=".excalidraw,.json,application/json"
            style={{ display: 'none' }}
            onChange={(e) => void handleWhiteboardUpload(e)}
          />

          <button
            type="button"
            className="adk-btn adk-btn-sm"
            onClick={() => xmlFileInputRef.current?.click()}
            title="导入 Artideck doc.xml 文件"
          >
            导入 XML
          </button>
          <button
            type="button"
            className="adk-btn adk-btn-sm"
            onClick={() => wbFileInputRef.current?.click()}
            title="挂载 scene.excalidraw 白板供嵌入式 ref 渲染"
          >
            挂载白板
          </button>
          <button
            type="button"
            className="adk-btn adk-btn-sm"
            onClick={() => downloadText(`${artifact.id}.xml`, currentXml, 'application/xml')}
          >
            <IconDownload size={12} />
            XML
          </button>
          <button
            type="button"
            className="adk-btn adk-btn-sm"
            onClick={() => downloadText(`${artifact.id}.md`, extractMarkdownFromBlocks(blocks), 'text/markdown')}
          >
            MD
          </button>
        </div>
      </div>

      {mode === 'xml' ? (
        <div className="adk-scroll-area" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: 'var(--adk-muted)' }}>
              Artideck LiteXML (`doc.xml`) 源码 · 编辑后点击应用即时渲染
            </span>
            <button
              type="button"
              className="adk-btn adk-btn-primary adk-btn-sm"
              onClick={() => {
                void onCommitEdit({ kind: 'doc_xml_replace', xml: xmlDraft });
                setMode('read');
              }}
            >
              应用并渲染
            </button>
          </div>
          <textarea
            className="adk-notes-textarea"
            value={xmlDraft}
            onChange={(e) => setXmlDraft(e.target.value)}
            style={{
              flex: 1,
              minHeight: 420,
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: 12.5,
              lineHeight: 1.55,
              padding: 14,
            }}
          />
        </div>
      ) : (
        <div
          ref={scrollRef}
          className="adk-doc-scroll"
          onMouseUp={handleReaderMouseUp}
          onScroll={() => selectionPop && setSelectionPop(null)}
        >
          <div className="adk-doc-reader-wrap">
            {headings.length > 0 && (
              <nav className="adk-doc-toc" aria-label="文档目录">
                {headings
                  .filter((h) => (h.level ?? 1) >= 2 || headings.length <= 3)
                  .map((h) => (
                    <button
                      key={h.blockId}
                      type="button"
                      className="adk-doc-toc-item"
                      data-active={effectiveActiveHeadingId === h.blockId}
                      style={{ paddingLeft: Math.max(0, (h.level ?? 2) - 2) * 12 + 6 }}
                      onClick={() => scrollToBlock(h.blockId)}
                      title={h.markdown}
                    >
                      {h.markdown}
                    </button>
                  ))}
              </nav>
            )}

            <div className="adk-doc-paper">
              {blocks.map((block, bIdx) => {
                const openComments = artifact.comments.filter(
                  (c) =>
                    c.status === 'open' &&
                    c.anchor.kind === 'block' &&
                    c.anchor.blockId === block.blockId,
                );
                const resolvedComments = artifact.comments.filter(
                  (c) =>
                    c.status === 'resolved' &&
                    c.anchor.kind === 'block' &&
                    c.anchor.blockId === block.blockId,
                );

                return (
                  <div
                    key={block.blockId}
                    data-block-id={block.blockId}
                    className="adk-doc-row"
                  >
                    <div className="adk-doc-gutter adk-tabular">
                      {block.type === 'heading' ? `H${block.level ?? 1}` : (
                        <button
                          type="button"
                          className="adk-btn adk-btn-ghost adk-btn-icon adk-btn-sm adk-doc-row-trigger"
                          style={{ width: 22, height: 22 }}
                          title="对此段落添加批注"
                          onClick={() =>
                            onRequestComment({
                              kind: 'block',
                              blockId: block.blockId,
                              quote: block.markdown.slice(0, 120),
                            })
                          }
                        >
                          <IconComment size={12} />
                        </button>
                      )}
                    </div>

                    <div
                      style={{ minWidth: 0 }}
                      onDoubleClick={() => {
                        if (mode !== 'read' || editingBlockId === block.blockId) return;
                        if (
                          block.type === 'heading' ||
                          block.type === 'paragraph' ||
                          block.type === 'callout' ||
                          block.type === 'quote' ||
                          block.type === 'code' ||
                          block.type === 'mermaid' ||
                          block.type === 'math'
                        ) {
                          setSelectionPop(null);
                          setEditingBlockId(block.blockId);
                          setRawBlockDraft(block.markdown);
                        }
                      }}
                    >
                      {editingBlockId === block.blockId &&
                      (block.type === 'heading' ||
                        block.type === 'paragraph' ||
                        block.type === 'callout' ||
                        block.type === 'quote') ? (
                        <TiptapBlockEditor
                          block={block}
                          onSaveMarkdown={(md) =>
                            void onCommitEdit({
                              kind: 'doc_block_edit',
                              blockId: block.blockId,
                              markdown: md,
                            })
                          }
                          onCancel={() => setEditingBlockId(null)}
                        />
                      ) : editingBlockId === block.blockId &&
                        (block.type === 'code' || block.type === 'mermaid' || block.type === 'math') ? (
                        <div className="adk-doc-card" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                          <textarea
                            className="adk-notes-textarea"
                            autoFocus
                            value={rawBlockDraft}
                            onChange={(e) => setRawBlockDraft(e.target.value)}
                            style={{
                              minHeight: 110,
                              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                            }}
                          />
                          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className="adk-btn adk-btn-sm"
                              onClick={() => setEditingBlockId(null)}
                            >
                              取消
                            </button>
                            <button
                              type="button"
                              className="adk-btn adk-btn-primary adk-btn-sm"
                              onClick={() => {
                                void onCommitEdit({
                                  kind: 'doc_block_edit',
                                  blockId: block.blockId,
                                  markdown: rawBlockDraft,
                                });
                                setEditingBlockId(null);
                              }}
                            >
                              保存局部块
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div data-commented={openComments.length > 0 ? 'true' : undefined}>
                          {renderReadBlock(block, bIdx)}
                        </div>
                      )}

                      {block.refs?.some((r) => r.targetKind === 'whiteboard' && !r.embed && mergedWhiteboards[r.artifactId]) && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                          {block.refs
                            .filter((r) => r.targetKind === 'whiteboard' && !r.embed && mergedWhiteboards[r.artifactId])
                            .map((r, rIdx) => (
                              <ExcalidrawRenderer
                                key={rIdx}
                                scene={mergedWhiteboards[r.artifactId] as Record<string, unknown>}
                                frameId={r.frame}
                                title={`Whiteboard · ${r.artifactId}`}
                                onOpenFull={
                                  autoWhiteboards?.[r.artifactId] && onOpenReferencedArtifact
                                    ? () => onOpenReferencedArtifact(r.artifactId)
                                    : undefined
                                }
                              />
                            ))}
                        </div>
                      )}
                    </div>

                    {renderMarginThreads(openComments, resolvedComments)}
                  </div>
                );
              })}
            </div>
          </div>

          {unansweredAsks.length > 0 && (
            <div className="adk-floating-dock-wrap" style={{ bottom: 14 }}>
              <div className="adk-floating-dock adk-tabular">
                <span style={{ color: 'var(--adk-ink-2)', fontWeight: 500 }}>
                  {unansweredAsks.length} 个待确认决策
                </span>
                <button
                  type="button"
                  className="adk-btn adk-btn-primary adk-btn-sm"
                  style={{ borderRadius: 999 }}
                  onClick={() => scrollToBlock(unansweredAsks[0]!.blockId)}
                >
                  前往选择
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {selectionPop && mode === 'read' && (
        <div
          className="adk-doc-selection-pop"
          style={{ left: selectionPop.x, top: selectionPop.y }}
        >
          <button
            type="button"
            className="adk-btn adk-btn-primary adk-btn-sm"
            style={{ borderRadius: 999, height: 26, padding: '0 10px' }}
            onMouseDown={(e) => {
              e.preventDefault();
              onRequestComment({
                kind: 'block',
                blockId: selectionPop.blockId,
                quote: selectionPop.quote,
              });
              setSelectionPop(null);
            }}
          >
            <IconComment size={12} />
            批注选中文字
          </button>
        </div>
      )}
    </div>
  );
};
