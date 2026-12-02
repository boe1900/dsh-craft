import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  $getSelection,
  $getState,
  $isRangeSelection,
  type LexicalEditor,
  type SerializedEditorState,
} from 'lexical';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
  blockIdState,
  RichEditor,
} from '@haklex/rich-editor';
import {
  FootnoteRenderer,
  KaTeXRenderer,
  LinkCardRenderer,
  RubyRenderer,
} from '@haklex/rich-editor/renderers';
import { ChartBlockRenderer, ChartEditNode } from '@haklex/rich-ext-chart';
import { StepsEditNode, StepsRenderer } from '@haklex/rich-ext-steps';
import {
  INSERT_WHITEBOARD_COMMAND,
  WhiteboardConfigProvider,
  WhiteboardDisplayRenderer,
  WhiteboardEditNode,
  WhiteboardPlugin,
} from '@haklex/rich-ext-whiteboard';
import { deserializeFromXml, serializeToXml } from '@haklex/rich-litexml';
import { BlockHandlePlugin } from '@haklex/rich-plugin-block-handle';
import { FloatingToolbarPlugin } from '@haklex/rich-plugin-floating-toolbar';
import { FloatingLinkEditorPlugin } from '@haklex/rich-plugin-link-edit';
import { SlashMenuPlugin } from '@haklex/rich-plugin-slash-menu';
import { ToolbarPlugin } from '@haklex/rich-plugin-toolbar';
import { AlertEditRenderer } from '@haklex/rich-renderer-alert';
import { CodeBlockEditRenderer } from '@haklex/rich-renderer-codeblock';
import { ImageEditRenderer } from '@haklex/rich-renderer-image';
import { MermaidEditRenderer } from '@haklex/rich-renderer-mermaid';
import { Check, Download, FileCode2, FileUp, Info, MessageSquare } from 'lucide-react';
import {
  type DocumentEmbedState,
  type EmbedCommentPin,
  postToParent,
} from './bridge';
import {
  createDshLitexmlRegistry,
  DshDocActionContext,
  dshExtraNodes,
} from './dshCustomNodes';

interface HeadingItem {
  blockId: string;
  level: number;
  text: string;
}

interface AskSummaryItem {
  blockId: string;
  askId: string;
  chosen?: string;
}

function normalizeXmlForLitexml(xml: string): string {
  const trimmed = xml.trim();
  if (!trimmed) return '<doc><p></p></doc>';
  if (/^<doc[\s>]/i.test(trimmed)) return trimmed;
  return `<doc>\n${trimmed}\n</doc>`;
}

const ROOT_INLINE_TYPES = new Set(['dsh-ref', 'dsh-ask', 'dsh-pending', 'footnote']);

function normalizeRootInlineNodes(state: SerializedEditorState): SerializedEditorState {
  const children = (state.root?.children ?? []) as Array<Record<string, unknown>>;
  if (!children.some((c) => ROOT_INLINE_TYPES.has(String(c.type ?? '')))) {
    return state;
  }
  const wrappedChildren = children.map((child) => {
    if (!ROOT_INLINE_TYPES.has(String(child.type ?? ''))) return child;
    return {
      type: 'paragraph',
      ...(child.$ ? { $: child.$ } : {}),
      children: [child],
      direction: 'ltr',
      format: '',
      indent: 0,
      textFormat: 0,
      textStyle: '',
      version: 1,
    };
  });
  return {
    ...state,
    root: {
      ...state.root,
      children: wrappedChildren as unknown as typeof state.root.children,
    },
  };
}

function extractHeadingsAndAsks(
  state: SerializedEditorState,
): { headings: HeadingItem[]; unansweredAsks: AskSummaryItem[] } {
  const headings: HeadingItem[] = [];
  const unansweredAsks: AskSummaryItem[] = [];
  const children = (state.root?.children ?? []) as Array<Record<string, unknown>>;

  const collectText = (node: Record<string, unknown>): string => {
    if (typeof node.text === 'string') return node.text;
    if (Array.isArray(node.children)) {
      return (node.children as Array<Record<string, unknown>>).map(collectText).join('');
    }
    return '';
  };

  const walkAsks = (node: Record<string, unknown>, fallbackBlockId: string) => {
    if (node.type === 'dsh-ask') {
      const askId = String(node.askId ?? fallbackBlockId);
      const chosen = typeof node.chosenValue === 'string' ? node.chosenValue : undefined;
      if (!chosen) unansweredAsks.push({ blockId: String(node.blockId ?? fallbackBlockId), askId, chosen });
      return;
    }
    if (Array.isArray(node.children)) {
      for (const nested of node.children as Array<Record<string, unknown>>) {
        walkAsks(nested, fallbackBlockId);
      }
    }
    const contentRoot = (node.content as { root?: { children?: Array<Record<string, unknown>> } } | undefined)?.root;
    if (Array.isArray(contentRoot?.children)) {
      for (const nested of contentRoot.children) {
        walkAsks(nested, fallbackBlockId);
      }
    }
  };

  children.forEach((child, idx) => {
    const meta = (child.$ ?? {}) as Record<string, unknown>;
    const blockId = typeof meta.blockId === 'string' && meta.blockId ? meta.blockId : `blk_${idx + 1}`;
    if (child.type === 'heading') {
      const tag = typeof child.tag === 'string' ? child.tag : 'h2';
      const level = Number(tag.replace(/[^0-9]/g, '') || '2');
      const text = collectText(child).trim();
      if (text) headings.push({ blockId, level, text });
    }
    walkAsks(child, blockId);
  });

  return { headings, unansweredAsks };
}

function SelectionCommentButton({
  onRequestComment,
}: {
  onRequestComment: (blockId: string, quote: string) => void;
}) {
  const [editor] = useLexicalComposerContext();

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    editor.getEditorState().read(() => {
      const sel = $getSelection();
      if (!$isRangeSelection(sel)) return;
      const quote = sel.getTextContent().trim().slice(0, 220);
      if (!quote) return;
      const anchorNode = sel.anchor.getNode();
      const top = anchorNode.getTopLevelElement();
      const blockId = (top ? $getState(top, blockIdState) : '') || top?.getKey() || 'doc';
      onRequestComment(blockId, quote);
    });
  };

  return (
    <button
      type="button"
      className="dsh-float-comment-btn"
      onMouseDown={(e) => e.preventDefault()}
      onClick={handleClick}
      title="批注选中内容"
    >
      <MessageSquare size={14} />
      <span>评论</span>
    </button>
  );
}

export const HaklexDocumentApp: React.FC<{
  state: DocumentEmbedState;
  scrollToBlockId: string | null;
}> = ({ state, scrollToBlockId }) => {
  const registry = useMemo(() => createDshLitexmlRegistry(), []);

  const initialEditorState = useMemo(() => {
    try {
      return normalizeRootInlineNodes(
        deserializeFromXml(normalizeXmlForLitexml(state.xml), registry),
      );
    } catch {
      return deserializeFromXml('<doc><p></p></doc>', registry);
    }
    // Only parse initial state cleanly; external updates sync via ref below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.artifactId, registry]);

  const [mode, setMode] = useState<'editor' | 'xml'>('editor');
  const [xmlDraft, setXmlDraft] = useState(state.xml);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [activeHeadingId, setActiveHeadingId] = useState<string | null>(null);
  const [expandedResolved, setExpandedResolved] = useState<Set<string>>(() => new Set());
  const [hoverBtn, setHoverBtn] = useState<{ blockId: string; top: number; left: number } | null>(
    null,
  );
  const [activeEditor, setActiveEditor] = useState<LexicalEditor | null>(null);
  const [editorRootReady, setEditorRootReady] = useState(false);
  const [headings, setHeadings] = useState<HeadingItem[]>(
    () => extractHeadingsAndAsks(initialEditorState).headings,
  );
  const [unansweredAsks, setUnansweredAsks] = useState<AskSummaryItem[]>(
    () => extractHeadingsAndAsks(initialEditorState).unansweredAsks,
  );

  const editorRef = useRef<LexicalEditor | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const xmlInputRef = useRef<HTMLInputElement | null>(null);
  const wbInputRef = useRef<HTMLInputElement | null>(null);
  const lastCommittedXmlRef = useRef(state.xml);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setXmlDraft(state.xml);
    if (state.xml === lastCommittedXmlRef.current) return;
    lastCommittedXmlRef.current = state.xml;
    const editor = editorRef.current;
    if (!editor) return;
    try {
      const nextSerialized = normalizeRootInlineNodes(
        deserializeFromXml(normalizeXmlForLitexml(state.xml), registry),
      );
      const parsed = editor.parseEditorState(nextSerialized);
      editor.setEditorState(parsed);
      const meta = extractHeadingsAndAsks(nextSerialized);
      setHeadings(meta.headings);
      setUnansweredAsks(meta.unansweredAsks);
    } catch {
      // Ignore malformed interim XML until valid.
    }
  }, [state.xml, registry]);

  useEffect(() => {
    if (!scrollToBlockId) return;
    const el = scrollRef.current?.querySelector(`[data-block-id="${CSS.escape(scrollToBlockId)}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [scrollToBlockId]);

  useEffect(() => {
    const root = scrollRef.current;
    if (!root) return;
    root.querySelectorAll('[data-commented-block]').forEach((el) => {
      el.removeAttribute('data-commented-block');
    });
    for (const c of state.comments) {
      if (c.status === 'open' && 'blockId' in c.anchor && typeof c.anchor.blockId === 'string') {
        const el = root.querySelector(`[data-block-id="${CSS.escape(c.anchor.blockId)}"]`);
        el?.setAttribute('data-commented-block', 'true');
      }
    }
  }, [state.comments, mode]);

  useEffect(() => {
    if (!activeEditor) {
      setEditorRootReady(false);
      return;
    }
    setEditorRootReady(Boolean(activeEditor.getRootElement()));
    return activeEditor.registerRootListener((nextRoot) => {
      setEditorRootReady(Boolean(nextRoot));
    });
  }, [activeEditor]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  const handleEditorChange = useCallback(
    (serialized: SerializedEditorState) => {
      const meta = extractHeadingsAndAsks(serialized);
      setHeadings(meta.headings);
      setUnansweredAsks(meta.unansweredAsks);

      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        try {
          const nextXml = serializeToXml(serialized, registry);
          if (nextXml === lastCommittedXmlRef.current) return;
          lastCommittedXmlRef.current = nextXml;
          setXmlDraft(nextXml);
          postToParent({ source: 'dsh-craft-embed', type: 'DOC_EDIT', xml: nextXml });
        } catch {
          // Skip transient serialize errors.
        }
      }, 420);
    },
    [registry],
  );

  const scrollToBlock = (blockId: string) => {
    const el = scrollRef.current?.querySelector(`[data-block-id="${CSS.escape(blockId)}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setActiveHeadingId(blockId);
  };

  const handleScroll = useCallback(() => {
    const scroller = scrollRef.current;
    if (!scroller || headings.length === 0) return;
    const topThreshold = 96;
    let current = headings[0]!.blockId;
    for (const h of headings) {
      const el = scroller.querySelector(`[data-block-id="${CSS.escape(h.blockId)}"]`);
      if (el && el.getBoundingClientRect().top <= topThreshold) {
        current = h.blockId;
      }
    }
    setActiveHeadingId(current);
  }, [headings]);

  useEffect(() => {
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  const handleMainMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    const blockEl = target?.closest('[data-block-id]') as HTMLElement | null;
    if (!blockEl) {
      setHoverBtn(null);
      return;
    }
    const blockId = blockEl.getAttribute('data-block-id');
    if (!blockId) {
      setHoverBtn(null);
      return;
    }
    const rect = blockEl.getBoundingClientRect();
    const clampedLeft = Math.min(rect.right + 8, window.innerWidth - 42);
    setHoverBtn((prev) =>
      prev && prev.blockId === blockId && Math.abs(prev.top - rect.top) < 4
        ? prev
        : { blockId, top: Math.max(48, rect.top), left: clampedLeft },
    );
  };

  const triggerDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 500);
    setShowMoreMenu(false);
  };

  const actionCallbacks = useMemo(
    () => ({
      onOpenRef: (artifactId: string, targetKind?: string) =>
        postToParent({ source: 'dsh-craft-embed', type: 'OPEN_REF', artifactId, targetKind }),
      onSelectAsk: (blockId: string, askId: string, chosenValue: string) =>
        postToParent({
          source: 'dsh-craft-embed',
          type: 'ASK_SELECT',
          blockId,
          askId,
          chosenValue,
        }),
      autoWhiteboards: state.autoWhiteboards,
    }),
    [state.autoWhiteboards],
  );

  const extraNodes = useMemo(
    () => [ChartEditNode, StepsEditNode, WhiteboardEditNode, ...dshExtraNodes],
    [],
  );

  const rendererConfig = useMemo(
    () => ({
      Alert: AlertEditRenderer,
      Banner: ({ type }: { type: string }) => (
        <span className={`dsh-banner-badge dsh-banner-${type}`}>
          <Info size={14} />
        </span>
      ),
      CodeBlock: CodeBlockEditRenderer,
      Footnote: FootnoteRenderer,
      Image: ImageEditRenderer,
      KaTeX: KaTeXRenderer,
      LinkCard: LinkCardRenderer,
      Mermaid: MermaidEditRenderer,
      Ruby: RubyRenderer,
      Chart: ChartBlockRenderer,
      Steps: StepsRenderer,
      Whiteboard: WhiteboardDisplayRenderer,
    }),
    [],
  );

  const renderCommentCard = (c: EmbedCommentPin) => {
    const lastReply = c.replies[c.replies.length - 1];
    const quote = 'quote' in c.anchor && typeof c.anchor.quote === 'string' ? c.anchor.quote : undefined;
    const blockId = 'blockId' in c.anchor && typeof c.anchor.blockId === 'string' ? c.anchor.blockId : undefined;
    return (
      <div
        key={c.id}
        className="dsh-comment-card"
        onClick={() => blockId && scrollToBlock(blockId)}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
          <span style={{ fontWeight: 600, fontSize: 11.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {quote ? `“${quote.slice(0, 32)}”` : '段落批注'}
          </span>
          <span className="dsh-badge">
            {c.waitingOn === 'agent' ? '待 Agent' : '等你确认'}
          </span>
        </div>
        <div style={{ marginTop: 4 }}>{c.body}</div>
        {lastReply && (
          <div style={{ marginTop: 5, fontSize: 11, color: 'var(--dsh-muted)' }}>
            {lastReply.author === 'agent' ? 'Agent' : '你'}: {lastReply.body}
          </div>
        )}
      </div>
    );
  };

  const blockComments = state.comments.filter(
    (c) => c.anchor.kind === 'block',
  );

  return (
    <WhiteboardConfigProvider
      fontCssHref=""
      saveSnapshot={async (snapshot) => JSON.stringify(snapshot)}
    >
      <DshDocActionContext.Provider value={actionCallbacks}>
        <div className="dsh-embed-shell" data-theme={state.theme}>
          {mode === 'editor' ? (
            <div
              ref={scrollRef}
              className="dsh-doc-scroll"
              onScroll={handleScroll}
              onMouseLeave={() => setHoverBtn(null)}
              onMouseMove={handleMainMouseMove}
            >
              <RichEditor
                key={state.artifactId}
                className="dsh-haklex-editor"
                variant="article"
                theme={state.theme}
                initialValue={initialEditorState}
                extraNodes={extraNodes}
                rendererConfig={rendererConfig}
                placeholder="输入 / 插入标题、代码块、Mermaid、Chart、白板或公式..."
                onChange={handleEditorChange}
                onEditorReady={(ed) => {
                  editorRef.current = ed;
                  setActiveEditor(ed);
                }}
                header={
                  <div className="dsh-embed-topbar">
                    <div className="dsh-embed-toolbar-slot">
                      <ToolbarPlugin />
                    </div>
                    <div className="dsh-embed-actions">
                      <input
                        ref={xmlInputRef}
                        type="file"
                        accept=".xml,text/xml"
                        style={{ display: 'none' }}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          const text = await file.text();
                          lastCommittedXmlRef.current = '';
                          postToParent({ source: 'dsh-craft-embed', type: 'DOC_EDIT', xml: text });
                        }}
                      />
                      <input
                        ref={wbInputRef}
                        type="file"
                        accept=".excalidraw,.json,application/json"
                        style={{ display: 'none' }}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          try {
                            const scene = JSON.parse(await file.text()) as Record<string, unknown>;
                            const whiteboardId = file.name.replace(/\.(excalidraw|json)$/i, '');
                            postToParent({
                              source: 'dsh-craft-embed',
                              type: 'ATTACH_WHITEBOARD',
                              whiteboardId,
                              scene,
                            });
                            editorRef.current?.dispatchCommand(
                              INSERT_WHITEBOARD_COMMAND,
                              JSON.stringify(scene),
                            );
                          } catch {
                            // Invalid JSON ignored cleanly.
                          }
                        }}
                      />

                      <button
                        type="button"
                        className="dsh-btn"
                        title="导入、导出与白板操作"
                        onClick={() => setShowMoreMenu((v) => !v)}
                      >
                        <Download size={12} />
                        <span>文件</span>
                      </button>

                      {showMoreMenu && (
                        <div className="dsh-menu" style={{ right: 86 }}>
                          <button
                            type="button"
                            className="dsh-menu-item"
                            onClick={() => {
                              setShowMoreMenu(false);
                              xmlInputRef.current?.click();
                            }}
                          >
                            <FileUp size={13} />
                            导入 doc.xml
                          </button>
                          <button
                            type="button"
                            className="dsh-menu-item"
                            onClick={() => {
                              setShowMoreMenu(false);
                              wbInputRef.current?.click();
                            }}
                          >
                            <FileUp size={13} />
                            插入 / 挂载白板 JSON
                          </button>
                          <button
                            type="button"
                            className="dsh-menu-item"
                            onClick={() => {
                              const xmlToSave = lastCommittedXmlRef.current || state.xml;
                              triggerDownload(`${state.title || 'doc'}.xml`, xmlToSave, 'application/xml');
                            }}
                          >
                            <Download size={13} />
                            导出 doc.xml
                          </button>
                        </div>
                      )}

                      <div className="dsh-seg">
                        <button
                          type="button"
                          className="dsh-seg-btn"
                          data-active={true}
                          onClick={() => setMode('editor')}
                        >
                          编辑器
                        </button>
                        <button
                          type="button"
                          className="dsh-seg-btn"
                          data-active={false}
                          onClick={() => {
                            setXmlDraft(lastCommittedXmlRef.current || state.xml);
                            setMode('xml');
                          }}
                        >
                          XML
                        </button>
                      </div>
                    </div>
                  </div>
                }
              >
                {editorRootReady && <BlockHandlePlugin />}
                <FloatingToolbarPlugin
                  actions={
                    <SelectionCommentButton
                      onRequestComment={(blockId, quote) =>
                        postToParent({
                          source: 'dsh-craft-embed',
                          type: 'REQUEST_COMMENT',
                          anchor: { kind: 'block', blockId, quote },
                        })
                      }
                    />
                  }
                />
                <SlashMenuPlugin />
                <FloatingLinkEditorPlugin />
                <WhiteboardPlugin />

                <nav className="dsh-doc-toc" aria-label="目录">
                  {headings.map((h) => (
                    <button
                      key={h.blockId}
                      type="button"
                      className="dsh-toc-line"
                      data-level={Math.min(Math.max(h.level, 1), 4)}
                      aria-current={(activeHeadingId ?? headings[0]?.blockId) === h.blockId ? 'location' : undefined}
                      onClick={() => scrollToBlock(h.blockId)}
                      title={h.text}
                    >
                      <span className="dsh-toc-bar" />
                      <span className="dsh-toc-label">{h.text}</span>
                    </button>
                  ))}
                </nav>

                {blockComments.length > 0 && (
                  <aside className="dsh-doc-rail" aria-label="文档批注">
                    {blockComments.map((c) => {
                      const resolved = c.status === 'resolved';
                      const expanded = expandedResolved.has(c.id);
                      const quote =
                        'quote' in c.anchor && typeof c.anchor.quote === 'string'
                          ? c.anchor.quote
                          : '';
                      return (
                        <div key={c.id}>
                          {resolved && (
                            <button
                              type="button"
                              className="dsh-resolved-pill"
                              onClick={() =>
                                setExpandedResolved((prev) => {
                                  const next = new Set(prev);
                                  if (expanded) next.delete(c.id);
                                  else next.add(c.id);
                                  return next;
                                })
                              }
                            >
                              <Check size={12} />
                              <span>已解决 · {quote || c.body || '批注'}</span>
                            </button>
                          )}
                          {(!resolved || expanded) && renderCommentCard(c)}
                        </div>
                      );
                    })}
                  </aside>
                )}
              </RichEditor>

              {hoverBtn && (
                <button
                  type="button"
                  className="dsh-hover-comment-btn"
                  style={{ top: hoverBtn.top, left: hoverBtn.left }}
                  title="对该段落添加批注"
                  onClick={() =>
                    postToParent({
                      source: 'dsh-craft-embed',
                      type: 'REQUEST_COMMENT',
                      anchor: { kind: 'block', blockId: hoverBtn.blockId },
                    })
                  }
                >
                  <MessageSquare size={14} />
                </button>
              )}

              {unansweredAsks.length > 0 && (
                <div className="dsh-bottom-capsule">
                  <span>{unansweredAsks.length} 个问题待确认</span>
                  <button
                    type="button"
                    className="dsh-btn dsh-btn-primary"
                    onClick={() => scrollToBlock(unansweredAsks[0]!.blockId)}
                  >
                    前往选择
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="dsh-embed-topbar">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600 }}>
                  <FileCode2 size={14} />
                  <span>LiteXML 源码编辑</span>
                </div>
                <div className="dsh-embed-actions">
                  <button
                    type="button"
                    className="dsh-btn dsh-btn-primary"
                    onClick={() => {
                      lastCommittedXmlRef.current = '';
                      postToParent({ source: 'dsh-craft-embed', type: 'DOC_EDIT', xml: xmlDraft });
                      setMode('editor');
                    }}
                  >
                    应用并返回编辑器
                  </button>
                  <div className="dsh-seg">
                    <button
                      type="button"
                      className="dsh-seg-btn"
                      data-active={false}
                      onClick={() => setMode('editor')}
                    >
                      编辑器
                    </button>
                    <button
                      type="button"
                      className="dsh-seg-btn"
                      data-active={true}
                      onClick={() => setMode('xml')}
                    >
                      XML
                    </button>
                  </div>
                </div>
              </div>
              <div style={{ flex: 1, padding: 16, display: 'flex' }}>
                <textarea
                  value={xmlDraft}
                  onChange={(e) => setXmlDraft(e.target.value)}
                  style={{
                    flex: 1,
                    width: '100%',
                    borderRadius: 10,
                    border: '1px solid var(--dsh-border)',
                    background: 'var(--dsh-surface-2)',
                    color: 'inherit',
                    padding: 14,
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                    fontSize: 12.5,
                    lineHeight: 1.6,
                    resize: 'none',
                    outline: 'none',
                  }}
                />
              </div>
            </>
          )}
        </div>
      </DshDocActionContext.Provider>
    </WhiteboardConfigProvider>
  );
};
