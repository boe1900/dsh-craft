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

  return (
    <div style={{ fontSize: block.type === 'heading' ? 20 - (block.level ?? 1) * 2 : 14, fontWeight: block.type === 'heading' ? 600 : 400 }}>
      <EditorContent editor={editor} />
    </div>
  );
};

export const DocumentView: React.FC<DocumentViewProps> = ({
  artifact,
  payload,
  onCommitEdit,
  onRequestComment,
  onOpenReferencedArtifact,
}) => {
  return (
    <div className="adk-scroll-area">
      <div className="adk-doc-container">
        {payload.blocks.map((block) => {
          const openComments = artifact.comments.filter(
            (c) =>
              c.status === 'open' &&
              c.anchor.kind === 'block' &&
              c.anchor.blockId === block.blockId,
          );

          return (
            <div
              key={block.blockId}
              data-block-id={block.blockId}
              className="adk-doc-block"
              style={{
                background:
                  block.type === 'callout'
                    ? 'rgba(49,134,255,0.08)'
                    : block.type === 'code'
                      ? 'rgba(0,0,0,0.28)'
                      : 'rgba(128,128,128,0.04)',
                borderLeft: block.type === 'callout' ? '3px solid #3186ff' : undefined,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: 4,
                  fontSize: 11,
                  opacity: 0.65,
                }}
              >
                <span>
                  #{block.blockId} · {block.type}
                </span>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  {openComments.length > 0 && (
                    <span className="adk-badge adk-badge-warn">
                      {openComments.length} 条批注
                    </span>
                  )}
                  <button
                    type="button"
                    className="adk-btn"
                    style={{ padding: '2px 7px', fontSize: 11 }}
                    onClick={() =>
                      onRequestComment({
                        kind: 'block',
                        blockId: block.blockId,
                        quote: block.markdown.slice(0, 120),
                      })
                    }
                  >
                    + 批注
                  </button>
                </div>
              </div>

              {block.type === 'code' || block.type === 'mermaid' || block.type === 'math' ? (
                <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontSize: 13 }}>
                  <code>{block.markdown}</code>
                </pre>
              ) : block.type === 'details' ? (
                <details>
                  <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                    {block.summary ?? '详情'}
                  </summary>
                  <div style={{ marginTop: 8, whiteSpace: 'pre-wrap' }}>{block.markdown}</div>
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

              {block.type === 'question' && block.options && block.options.length > 0 && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                  {block.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      className={`adk-btn ${block.chosenOption === opt ? 'adk-btn-primary' : ''}`}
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
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
                  {block.asks.map((ask) => (
                    <div
                      key={ask.askId}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 8,
                        border: '1px solid rgba(49,134,255,0.35)',
                        background: 'rgba(49,134,255,0.06)',
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 6 }}>
                        决策提问：{ask.prompt}
                        {ask.submitted && (
                          <span className="adk-badge adk-badge-ok" style={{ marginLeft: 8 }}>
                            Agent 已记录
                          </span>
                        )}
                      </div>
                      {ask.options && ask.options.length > 0 ? (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {ask.options.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              className={`adk-btn ${ask.chosenValue === opt.value ? 'adk-btn-primary' : ''}`}
                              onClick={() =>
                                void onCommitEdit({
                                  kind: 'doc_ask_select',
                                  blockId: block.blockId,
                                  askId: ask.askId,
                                  chosenValue: opt.value,
                                })
                              }
                            >
                              {opt.label}
                              {ask.recommend === opt.value ? ' (推荐)' : ''}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <input
                          type="text"
                          defaultValue={ask.chosenValue ?? ''}
                          placeholder="输入你的回答..."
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
                          style={{
                            width: '100%',
                            padding: '5px 8px',
                            borderRadius: 6,
                            border: '1px solid rgba(128,128,128,0.3)',
                            background: 'transparent',
                            color: 'inherit',
                          }}
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {block.refs && block.refs.length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
                  {block.refs.map((ref, idx) => (
                    <button
                      key={`${ref.artifactId}-${idx}`}
                      type="button"
                      className="adk-btn"
                      style={{ fontSize: 11, borderRadius: 999 }}
                      onClick={() => onOpenReferencedArtifact?.(ref.artifactId)}
                    >
                      ↗ {ref.label ?? `${ref.targetKind}/${ref.artifactId}`}
                      {ref.subId ? `#${ref.subId}` : ''}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
