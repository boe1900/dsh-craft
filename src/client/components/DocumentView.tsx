import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import React, { useEffect, useRef } from 'react';
import type { UserEditOperation } from '../../shared/protocol.js';
import type {
  Artifact,
  CommentAnchor,
  DocBlock,
  DocumentPayload,
} from '../../shared/schema.js';
import { IconArrowUpRight, IconComment } from './CraftIcons.js';

interface DocumentViewProps {
  artifact: Artifact;
  payload: DocumentPayload;
  onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
  onRequestComment: (anchor: CommentAnchor) => void;
  onOpenReferencedArtifact?: (artifactId: string) => void;
}

const TiptapBlockEditor: React.FC<{
  block: DocBlock;
  onSaveMarkdown: (markdown: string) => void;
}> = ({ block, onSaveMarkdown }) => {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCommittedRef = useRef(block.markdown);

  const editor = useEditor({
    extensions: [StarterKit],
    content: block.markdown,
    onUpdate: ({ editor: ed }) => {
      const text = ed.getText({ blockSeparator: '\n' });
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        if (text !== lastCommittedRef.current) {
          lastCommittedRef.current = text;
          onSaveMarkdown(text);
        }
      }, 500);
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (block.markdown !== lastCommittedRef.current && !editor.isFocused) {
      lastCommittedRef.current = block.markdown;
      editor.commands.setContent(block.markdown);
    }
  }, [block.markdown, editor]);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  const isHeading = block.type === 'heading';
  const lvl = block.level ?? 1;
  const fontSize = isHeading ? Math.max(15, 25 - lvl * 3) : 14.5;

  return (
    <div
      style={{
        fontSize,
        fontWeight: isHeading ? 650 : 400,
        letterSpacing: isHeading ? '-0.015em' : undefined,
        lineHeight: isHeading ? 1.3 : 1.7,
      }}
    >
      <EditorContent editor={editor} />
    </div>
  );
};

function blockGutterTag(block: DocBlock): string {
  switch (block.type) {
    case 'heading':
      return `H${block.level ?? 1}`;
    case 'code':
      return '</>';
    case 'mermaid':
      return '◇';
    case 'math':
      return '∑';
    case 'callout':
      return '!';
    case 'question':
      return '?';
    case 'details':
      return '▸';
    default:
      return '¶';
  }
}

export const DocumentView: React.FC<DocumentViewProps> = ({
  artifact,
  payload,
  onCommitEdit,
  onRequestComment,
  onOpenReferencedArtifact,
}) => {
  return (
    <div className="adk-scroll-area">
      <div className="adk-doc-paper">
        {payload.blocks.map((block) => {
          const openComments = artifact.comments.filter(
            (c) =>
              c.status === 'open' &&
              c.anchor.kind === 'block' &&
              c.anchor.blockId === block.blockId,
          );

          const isSpecial = block.type === 'callout' || block.type === 'code' || block.type === 'mermaid' || block.type === 'math';

          return (
            <div
              key={block.blockId}
              data-block-id={block.blockId}
              data-has-comments={openComments.length > 0 ? 'true' : undefined}
              className="adk-doc-block"
            >
              <div className="adk-doc-gutter adk-tabular" title={block.blockId}>
                {blockGutterTag(block)}
              </div>

              <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      flex: 1,
                      minWidth: 0,
                      ...(block.type === 'callout'
                        ? {
                            padding: '10px 14px',
                            borderRadius: 9,
                            border: '1px solid var(--adk-note-border)',
                            borderLeft: '3px solid var(--adk-accent)',
                            background: 'var(--adk-note-bg)',
                          }
                        : block.type === 'code' || block.type === 'mermaid' || block.type === 'math'
                          ? {
                              padding: '12px 14px',
                              borderRadius: 9,
                              background: 'var(--adk-code-bg)',
                              border: '1px solid var(--adk-border)',
                            }
                          : {}),
                    }}
                  >
                    {block.type === 'code' || block.type === 'mermaid' || block.type === 'math' ? (
                      <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 12.5, lineHeight: 1.55 }}>
                        <code>{block.markdown}</code>
                      </pre>
                    ) : block.type === 'details' ? (
                      <details>
                        <summary style={{ cursor: 'pointer', fontWeight: 600, fontSize: 13.5 }}>
                          {block.summary ?? '详情'}
                        </summary>
                        <div style={{ marginTop: 8, whiteSpace: 'pre-wrap', fontSize: 13.5, lineHeight: 1.65 }}>
                          {block.markdown}
                        </div>
                      </details>
                    ) : (
                      <TiptapBlockEditor
                        block={block}
                        onSaveMarkdown={(md) =>
                          void onCommitEdit({
                            kind: 'doc_block_edit',
                            blockId: block.blockId,
                            markdown: md,
                          })
                        }
                      />
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexShrink: 0, paddingTop: isSpecial ? 4 : 1 }}>
                    {openComments.length > 0 && (
                      <span className="adk-badge adk-badge-warn" title="待处理批注">
                        {openComments.length} 批注
                      </span>
                    )}
                    <button
                      type="button"
                      className="adk-btn adk-btn-ghost adk-btn-sm"
                      title={`批注 #${block.blockId}`}
                      onClick={() =>
                        onRequestComment({
                          kind: 'block',
                          blockId: block.blockId,
                          quote: block.markdown.slice(0, 120),
                        })
                      }
                    >
                      <IconComment size={12} />
                      批注
                    </button>
                  </div>
                </div>

                {block.type === 'question' && block.options && block.options.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {block.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        className={`adk-btn adk-btn-sm ${block.chosenOption === opt ? 'adk-btn-primary' : ''}`}
                        onClick={() =>
                          void onCommitEdit({
                            kind: 'doc_question_select',
                            blockId: block.blockId,
                            chosenOption: opt,
                          })
                        }
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                )}

                {block.asks && block.asks.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {block.asks.map((ask) => (
                      <div
                        key={ask.askId}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 9,
                          border: '1px solid var(--adk-border)',
                          background: 'var(--adk-surface-2)',
                        }}
                      >
                        <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span>{ask.prompt}</span>
                          {ask.submitted && (
                            <span className="adk-badge adk-badge-ok">已记录</span>
                          )}
                        </div>
                        {ask.options && ask.options.length > 0 ? (
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {ask.options.map((opt) => {
                              const chosen = ask.chosenValue === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  className={`adk-btn adk-btn-sm ${chosen ? 'adk-btn-primary' : ''}`}
                                  onClick={() =>
                                    void onCommitEdit({
                                      kind: 'doc_ask_select',
                                      blockId: block.blockId,
                                      askId: ask.askId,
                                      chosenValue: opt.value,
                                    })
                                  }
                                >
                                  <span
                                    className="adk-radio-dot"
                                    data-checked={chosen}
                                    style={{ width: 12, height: 12 }}
                                  />
                                  <span>{opt.label}</span>
                                  {ask.recommend === opt.value && (
                                    <span style={{ opacity: 0.72, fontSize: 10.5 }}>(推荐)</span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <input
                            type="text"
                            defaultValue={ask.chosenValue ?? ''}
                            placeholder="输入你的回答..."
                            className="adk-input"
                            style={{ width: '100%' }}
                            onBlur={(e) => {
                              if (e.target.value !== (ask.chosenValue ?? '')) {
                                void onCommitEdit({
                                  kind: 'doc_ask_select',
                                  blockId: block.blockId,
                                  askId: ask.askId,
                                  chosenValue: e.target.value,
                                });
                              }
                            }}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {block.refs && block.refs.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {block.refs.map((ref, idx) => (
                      <button
                        key={`${ref.artifactId}-${idx}`}
                        type="button"
                        className="adk-ref-chip"
                        onClick={() => onOpenReferencedArtifact?.(ref.artifactId)}
                      >
                        <IconArrowUpRight size={11} />
                        <span>
                          {ref.label ?? `${ref.targetKind}/${ref.artifactId}`}
                          {ref.subId ? `#${ref.subId}` : ''}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
