import { EditorContent, useEditor } from '@tiptap/react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  extractMarkdownFromBlocks,
  parseDocXml,
} from '../../shared/doc-xml.js';
import type { UserEditOperation } from '../../shared/protocol.js';
import type {
  Artifact,
  CommentAnchor,
  CommentPin,
  DocRef,
  DocumentPayload,
} from '../../shared/schema.js';
import {
  IconComment,
  IconDocument,
  IconDownload,
} from './CraftIcons.js';
import {
  docXmlToTiptapJson,
  tiptapJsonToDocXml,
  tiptapJsonToLiveHeadings,
} from './doc/tiptapCodec.js';
import {
  createArtideckExtensions,
  type DocEditorBridge,
} from './doc/tiptapExtensions.js';

interface DocumentViewProps {
  artifact: Artifact;
  payload: DocumentPayload;
  autoWhiteboards?: Record<string, unknown>;
  onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
  onRequestComment: (anchor: CommentAnchor) => void;
  onOpenReferencedArtifact?: (artifactId: string) => void;
}

const ToolIcon: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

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

  const [mode, setMode] = useState<'editor' | 'xml'>('editor');
  const [showOutline, setShowOutline] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [activeHeadingId, setActiveHeadingId] = useState<string | null>(null);
  const [expandedResolved, setExpandedResolved] = useState<Set<string>>(new Set());
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [toolbarTick, setToolbarTick] = useState(0);
  const [selectionPop, setSelectionPop] = useState<{
    x: number;
    y: number;
    blockId: string;
    quote: string;
  } | null>(null);

  const xmlFileInputRef = useRef<HTMLInputElement | null>(null);
  const wbFileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentXml = payload.xml;

  const blocks = useMemo(() => {
    if (payload.blocks && payload.blocks.length > 0) return payload.blocks;
    return parseDocXml(currentXml).blocks;
  }, [payload.blocks, currentXml]);

  const [xmlDraft, setXmlDraft] = useState(currentXml);
  useEffect(() => {
    setXmlDraft(currentXml);
  }, [currentXml]);

  const lastCommittedXmlRef = useRef(currentXml);
  const onCommitEditRef = useRef(onCommitEdit);
  onCommitEditRef.current = onCommitEdit;

  const storedAsks = useMemo(
    () => blocks.flatMap((b) => b.asks ?? []),
    [blocks],
  );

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
        ? `引用白板 "${ref.artifactId}" 尚未创建或挂载，可创建 whiteboard 产物或点击「挂载白板」导入 scene.excalidraw。`
        : `外部产物引用：${ref.targetKind}/${ref.artifactId}${ref.subId ? `#${ref.subId}` : ''}`,
    );
  };

  const handleJumpFootnote = (refNum: string) => {
    const el = scrollRef.current?.querySelector(`#adk-fn-${refNum}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const bridgeRef = useRef<DocEditorBridge>({
    getWhiteboards: () => mergedWhiteboards,
    getAsks: () => storedAsks,
    onSelectAsk: () => {},
    onOpenRef: () => {},
    onJumpFootnote: () => {},
  });

  bridgeRef.current = {
    getWhiteboards: () => mergedWhiteboards,
    getAsks: () => storedAsks,
    onSelectAsk: (blockId, askId, chosenValue) => {
      void onCommitEditRef.current({
        kind: 'doc_ask_select',
        blockId,
        askId,
        chosenValue,
      });
    },
    onOpenRef: handleOpenRef,
    onJumpFootnote: handleJumpFootnote,
  };

  const extensions = useMemo(() => createArtideckExtensions(bridgeRef), []);

  const initialContent = useMemo(
    () => docXmlToTiptapJson(currentXml),
    // Initial document bootstrap only; subsequent external updates go through editor.commands.setContent
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const [liveHeadings, setLiveHeadings] = useState<Array<{ blockId: string; level: number; text: string }>>(
    () => tiptapJsonToLiveHeadings(initialContent),
  );

  const editor = useEditor({
    extensions,
    content: initialContent,
    onSelectionUpdate: () => {
      setToolbarTick((t) => (t + 1) % 100000);
    },
    onUpdate: ({ editor: ed }) => {
      const json = ed.getJSON();
      setLiveHeadings(tiptapJsonToLiveHeadings(json));
      setToolbarTick((t) => (t + 1) % 100000);

      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        const nextXml = tiptapJsonToDocXml(json);
        if (nextXml !== lastCommittedXmlRef.current) {
          lastCommittedXmlRef.current = nextXml;
          void onCommitEditRef.current({ kind: 'doc_xml_replace', xml: nextXml });
        }
      }, 600);
    },
    onBlur: ({ editor: ed }) => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const nextXml = tiptapJsonToDocXml(ed.getJSON());
      if (nextXml !== lastCommittedXmlRef.current) {
        lastCommittedXmlRef.current = nextXml;
        void onCommitEditRef.current({ kind: 'doc_xml_replace', xml: nextXml });
      }
    },
  });

  // Sync external updates (e.g. XML tab save, Agent edit, Import XML, switch artifact)
  useEffect(() => {
    if (!editor) return;
    if (currentXml === lastCommittedXmlRef.current) return;
    if (editor.isFocused) return;
    lastCommittedXmlRef.current = currentXml;
    const nextDoc = docXmlToTiptapJson(currentXml);
    editor.commands.setContent(nextDoc, false);
    setLiveHeadings(tiptapJsonToLiveHeadings(nextDoc));
  }, [currentXml, editor]);

  // Reset editor document immediately when switching artifacts
  useEffect(() => {
    if (!editor) return;
    lastCommittedXmlRef.current = currentXml;
    const nextDoc = docXmlToTiptapJson(currentXml);
    editor.commands.setContent(nextDoc, false);
    setLiveHeadings(tiptapJsonToLiveHeadings(nextDoc));
    setSelectionPop(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [artifact.id]);

  useEffect(
    () => () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    },
    [],
  );

  // Mark blocks with open comments using DOM data-commented-block attribute for clean highlight
  const openComments = useMemo(
    () => artifact.comments.filter((c) => c.status === 'open'),
    [artifact.comments],
  );
  const resolvedComments = useMemo(
    () => artifact.comments.filter((c) => c.status === 'resolved'),
    [artifact.comments],
  );

  useEffect(() => {
    const root = scrollRef.current;
    if (!root) return;
    root.querySelectorAll('[data-commented-block]').forEach((el) => {
      el.removeAttribute('data-commented-block');
    });
    for (const c of openComments) {
      if (c.anchor.kind === 'block') {
        const el = root.querySelector(`[data-block-id="${c.anchor.blockId}"]`);
        el?.setAttribute('data-commented-block', 'true');
      }
    }
  }, [openComments, mode, toolbarTick]);

  const unansweredAsks = useMemo(() => {
    const items: Array<{ blockId: string; askId: string }> = [];
    for (const b of blocks) {
      for (const a of b.asks ?? []) {
        if (!a.chosenValue) items.push({ blockId: b.blockId, askId: a.askId });
      }
    }
    return items;
  }, [blocks]);

  const effectiveActiveHeadingId =
    activeHeadingId ??
    liveHeadings.find((h) => h.level >= 2)?.blockId ??
    liveHeadings[0]?.blockId ??
    null;

  const scrollToBlock = (blockId: string) => {
    const el = scrollRef.current?.querySelector(`[data-block-id="${blockId}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setActiveHeadingId(blockId);
    setShowOutline(false);
  };

  const handleEditorMouseUp = () => {
    if (mode !== 'editor') return;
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
    const crossBlock = Boolean(anchorBlockId && focusBlockId && anchorBlockId !== focusBlockId);
    const primaryBlockId = anchorBlockId ?? focusBlockId!;
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    setSelectionPop({
      x: rect.left + rect.width / 2,
      y: Math.max(48, rect.top - 36),
      blockId: primaryBlockId,
      quote: `${crossBlock ? '[跨段] ' : ''}${text}`.slice(0, 220),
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

  const currentBlockTypeValue = (): string => {
    if (!editor) return 'p';
    for (const lvl of [1, 2, 3, 4] as const) {
      if (editor.isActive('heading', { level: lvl })) return `h${lvl}`;
    }
    return 'p';
  };

  const applyBlockType = (val: string) => {
    if (!editor) return;
    if (val === 'p') {
      editor.chain().focus().setParagraph().run();
      return;
    }
    const level = Number(val.slice(1)) as 1 | 2 | 3 | 4;
    editor.chain().focus().setHeading({ level }).run();
  };

  const setTextAlign = (align: 'left' | 'center' | 'right') => {
    if (!editor) return;
    const target = editor.isActive('heading') ? 'heading' : 'paragraph';
    editor.chain().focus().updateAttributes(target, { textAlign: align }).run();
  };

  const insertBlock = (
    type: 'docAlert' | 'docMermaid' | 'docChart' | 'docMathBlock' | 'codeBlock' | 'horizontalRule',
  ) => {
    if (!editor) return;
    if (type === 'horizontalRule') {
      editor.chain().focus().setHorizontalRule().run();
      return;
    }
    if (type === 'codeBlock') {
      editor.chain().focus().toggleCodeBlock().run();
      return;
    }
    if (type === 'docAlert') {
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'docAlert',
          attrs: { alertType: 'note' },
          content: [{ type: 'paragraph', content: [{ type: 'text', text: '在此输入提示内容…' }] }],
        })
        .run();
      return;
    }
    if (type === 'docMermaid') {
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'docMermaid',
          attrs: { code: 'flowchart LR\n  A[请求入口] --> B[核心处理]\n  B --> C[响应返回]' },
        })
        .run();
      return;
    }
    if (type === 'docChart') {
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'docChart',
          attrs: {
            specJson: JSON.stringify({
              type: 'bar',
              title: '延迟分布对比 (ms)',
              labels: ['P50', 'P90', 'P99'],
              series: [{ name: '优化后', data: [18, 42, 95] }],
            }),
          },
        })
        .run();
      return;
    }
    if (type === 'docMathBlock') {
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'docMathBlock',
          attrs: { tex: 'P_{99} = \\max\\{t_i : F(t_i) \\ge 0.99\\}' },
        })
        .run();
    }
  };

  const renderCommentCard = (c: CommentPin) => {
    const lastReply = c.replies[c.replies.length - 1];
    const quote = 'quote' in c.anchor ? c.anchor.quote : undefined;
    const blockId = c.anchor.kind === 'block' ? c.anchor.blockId : undefined;
    return (
      <div
        key={c.id}
        className="adk-doc-inline-thread"
        style={{ marginTop: 0, cursor: blockId ? 'pointer' : undefined }}
        onClick={() => blockId && scrollToBlock(blockId)}
      >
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
            {quote ? quote.slice(0, 30) : '段落批注'}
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
  };

  return (
    <div className="adk-doc-shell">
      {/* Artideck Single-Row Icon Toolbar */}
      <div className="adk-doc-toolbar">
        {mode === 'editor' && editor ? (
          <div className="adk-doc-toolbar-group" style={{ flexWrap: 'nowrap', flex: '1 1 auto', minWidth: 0 }}>
            <select
              className="adk-tool-select"
              aria-label="段落类型"
              value={currentBlockTypeValue()}
              onChange={(e) => applyBlockType(e.target.value)}
            >
              <option value="p">正文</option>
              <option value="h1">标题 1</option>
              <option value="h2">标题 2</option>
              <option value="h3">标题 3</option>
              <option value="h4">标题 4</option>
            </select>

            <span className="adk-tool-sep" />

            <button
              type="button"
              className="adk-tool-btn"
              title="撤销 (Ctrl/Cmd+Z)"
              disabled={!editor.can().undo()}
              onClick={() => editor.chain().focus().undo().run()}
            >
              <ToolIcon>
                <path d="M4.5 6.5H10a3.5 3.5 0 1 1 0 7H7.5" />
                <path d="M6.5 4 4 6.5 6.5 9" />
              </ToolIcon>
            </button>
            <button
              type="button"
              className="adk-tool-btn"
              title="重做 (Ctrl/Cmd+Shift+Z)"
              disabled={!editor.can().redo()}
              onClick={() => editor.chain().focus().redo().run()}
            >
              <ToolIcon>
                <path d="M11.5 6.5H6a3.5 3.5 0 1 0 0 7h2.5" />
                <path d="M9.5 4 12 6.5 9.5 9" />
              </ToolIcon>
            </button>

            <span className="adk-tool-sep" />

            <button
              type="button"
              className="adk-tool-btn"
              title="加粗"
              data-active={editor.isActive('bold')}
              onClick={() => editor.chain().focus().toggleBold().run()}
            >
              <strong style={{ fontSize: 12.5 }}>B</strong>
            </button>
            <button
              type="button"
              className="adk-tool-btn"
              title="斜体"
              data-active={editor.isActive('italic')}
              onClick={() => editor.chain().focus().toggleItalic().run()}
            >
              <em style={{ fontSize: 12.5, fontFamily: 'Georgia, serif' }}>I</em>
            </button>
            <button
              type="button"
              className="adk-tool-btn"
              title="下划线"
              data-active={editor.isActive('underline')}
              onClick={() => editor.chain().focus().toggleMark('underline').run()}
            >
              <span style={{ textDecoration: 'underline', fontSize: 12.5 }}>U</span>
            </button>
            <button
              type="button"
              className="adk-tool-btn"
              title="删除线"
              data-active={editor.isActive('strike')}
              onClick={() => editor.chain().focus().toggleStrike().run()}
            >
              <s style={{ fontSize: 12.5 }}>S</s>
            </button>
            <button
              type="button"
              className="adk-tool-btn"
              title="行内代码"
              data-active={editor.isActive('code')}
              onClick={() => editor.chain().focus().toggleCode().run()}
            >
              <ToolIcon>
                <path d="M5.5 5 2.5 8l3 3" />
                <path d="m10.5 5 3 3-3 3" />
                <path d="m9 4-2 8" />
              </ToolIcon>
            </button>
            <button
              type="button"
              className="adk-tool-btn"
              title="高亮标注"
              data-active={editor.isActive('highlight')}
              onClick={() => editor.chain().focus().toggleMark('highlight').run()}
            >
              <ToolIcon>
                <path d="m9.5 3.5 3 3-6.5 6.5H3V10l6.5-6.5Z" />
                <path d="M3 14h10" />
              </ToolIcon>
            </button>
            <button
              type="button"
              className="adk-tool-btn"
              title="清除文本格式"
              onClick={() => editor.chain().focus().unsetAllMarks().run()}
            >
              <ToolIcon>
                <path d="M5 4h7" />
                <path d="M9 4 6.5 12" />
                <path d="m11 10 3 3m0-3-3 3" />
              </ToolIcon>
            </button>

            <span className="adk-tool-sep" />

            <button
              type="button"
              className="adk-tool-btn"
              title="无序列表"
              data-active={editor.isActive('bulletList')}
              onClick={() => editor.chain().focus().toggleBulletList().run()}
            >
              <ToolIcon>
                <circle cx="3.5" cy="4.5" r="0.8" fill="currentColor" stroke="none" />
                <circle cx="3.5" cy="8" r="0.8" fill="currentColor" stroke="none" />
                <circle cx="3.5" cy="11.5" r="0.8" fill="currentColor" stroke="none" />
                <path d="M6.5 4.5h6.5M6.5 8h6.5M6.5 11.5h6.5" />
              </ToolIcon>
            </button>
            <button
              type="button"
              className="adk-tool-btn"
              title="有序列表"
              data-active={editor.isActive('orderedList')}
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
            >
              <ToolIcon>
                <path d="M3 4.5h1v2M3 9.5h1.2l-1.2 2h1.3" />
                <path d="M6.5 4.5h6.5M6.5 8h6.5M6.5 11.5h6.5" />
              </ToolIcon>
            </button>
            <button
              type="button"
              className="adk-tool-btn"
              title="引用块"
              data-active={editor.isActive('blockquote')}
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
            >
              <ToolIcon>
                <path d="M4.5 6.5c0-1.4.8-2.2 2-2.5v2H5v2.5c0 1.2.8 2 1.8 2.2v1.3c-1.8-.3-2.3-1.6-2.3-3.5v-2Z" />
                <path d="M10 6.5c0-1.4.8-2.2 2-2.5v2h-1.5v2.5c0 1.2.8 2 1.8 2.2v1.3c-1.8-.3-2.3-1.6-2.3-3.5v-2Z" />
              </ToolIcon>
            </button>

            <span className="adk-tool-sep" />

            <button
              type="button"
              className="adk-tool-btn"
              title="左对齐"
              onClick={() => setTextAlign('left')}
            >
              <ToolIcon>
                <path d="M2.5 4h11M2.5 7h7.5M2.5 10h11M2.5 13h7.5" />
              </ToolIcon>
            </button>
            <button
              type="button"
              className="adk-tool-btn"
              title="居中"
              onClick={() => setTextAlign('center')}
            >
              <ToolIcon>
                <path d="M2.5 4h11M4.2 7h7.6M2.5 10h11M4.2 13h7.6" />
              </ToolIcon>
            </button>
            <button
              type="button"
              className="adk-tool-btn"
              title="右对齐"
              onClick={() => setTextAlign('right')}
            >
              <ToolIcon>
                <path d="M2.5 4h11M6 7h7.5M2.5 10h11M6 13h7.5" />
              </ToolIcon>
            </button>

            <span className="adk-tool-sep" />

            <button type="button" className="adk-tool-btn" title="插入提示块 Note" onClick={() => insertBlock('docAlert')}>
              + Note
            </button>
            <button type="button" className="adk-tool-btn" title="插入 Mermaid 图" onClick={() => insertBlock('docMermaid')}>
              + Mermaid
            </button>
            <button type="button" className="adk-tool-btn" title="插入数据图表" onClick={() => insertBlock('docChart')}>
              + Chart
            </button>

            {statusNotice && (
              <span className="adk-badge adk-badge-accent" style={{ marginLeft: 4 }}>
                {statusNotice}
              </span>
            )}
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--adk-ink-2)' }}>
              Artideck LiteXML 源码编辑
            </span>
            {statusNotice && <span className="adk-badge adk-badge-accent">{statusNotice}</span>}
          </div>
        )}

        {/* Compact Right Actions: Overflow Menu + Mode Toggle */}
        <div className="adk-doc-toolbar-group" style={{ position: 'relative', flexShrink: 0 }}>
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
            className={`adk-tool-btn ${showMoreMenu ? 'adk-btn-accent' : ''}`}
            title="插入更多块、大纲与导入导出"
            onClick={() => {
              setShowOutline(false);
              setShowMoreMenu((v) => !v);
            }}
          >
            <ToolIcon>
              <circle cx="3.5" cy="8" r="1.1" fill="currentColor" stroke="none" />
              <circle cx="8" cy="8" r="1.1" fill="currentColor" stroke="none" />
              <circle cx="12.5" cy="8" r="1.1" fill="currentColor" stroke="none" />
            </ToolIcon>
          </button>

          {showMoreMenu && (
            <div
              className="adk-doc-card"
              style={{
                position: 'absolute',
                top: 32,
                right: 78,
                zIndex: 45,
                padding: 4,
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
                minWidth: 162,
              }}
            >
              {mode === 'editor' && editor && (
                <>
                  <button
                    type="button"
                    className="adk-btn adk-btn-ghost adk-btn-sm"
                    style={{ justifyContent: 'flex-start' }}
                    onClick={() => {
                      setShowMoreMenu(false);
                      insertBlock('docMathBlock');
                    }}
                  >
                    + 公式块 (LaTeX)
                  </button>
                  <button
                    type="button"
                    className="adk-btn adk-btn-ghost adk-btn-sm"
                    style={{ justifyContent: 'flex-start' }}
                    onClick={() => {
                      setShowMoreMenu(false);
                      insertBlock('codeBlock');
                    }}
                  >
                    + 代码块
                  </button>
                  <button
                    type="button"
                    className="adk-btn adk-btn-ghost adk-btn-sm"
                    style={{ justifyContent: 'flex-start' }}
                    onClick={() => {
                      setShowMoreMenu(false);
                      insertBlock('horizontalRule');
                    }}
                  >
                    + 分割线
                  </button>
                  <div style={{ height: 1, background: 'var(--adk-line-soft)', margin: '2px 4px' }} />
                </>
              )}
              {liveHeadings.length > 0 && mode === 'editor' && (
                <button
                  type="button"
                  className="adk-btn adk-btn-ghost adk-btn-sm"
                  style={{ justifyContent: 'flex-start' }}
                  onClick={() => {
                    setShowMoreMenu(false);
                    setShowOutline((v) => !v);
                  }}
                >
                  <IconDocument size={12} />
                  大纲目录 ({liveHeadings.length})
                </button>
              )}
              <button
                type="button"
                className="adk-btn adk-btn-ghost adk-btn-sm"
                style={{ justifyContent: 'flex-start' }}
                onClick={() => {
                  setShowMoreMenu(false);
                  xmlFileInputRef.current?.click();
                }}
              >
                导入 doc.xml
              </button>
              <button
                type="button"
                className="adk-btn adk-btn-ghost adk-btn-sm"
                style={{ justifyContent: 'flex-start' }}
                onClick={() => {
                  setShowMoreMenu(false);
                  wbFileInputRef.current?.click();
                }}
              >
                挂载白板 JSON
              </button>
              <div style={{ height: 1, background: 'var(--adk-line-soft)', margin: '2px 4px' }} />
              <button
                type="button"
                className="adk-btn adk-btn-ghost adk-btn-sm"
                style={{ justifyContent: 'flex-start' }}
                onClick={() => {
                  setShowMoreMenu(false);
                  triggerDownload(
                    `${artifact.title || 'doc'}.xml`,
                    editor ? tiptapJsonToDocXml(editor.getJSON()) : currentXml,
                    'application/xml',
                  );
                }}
              >
                <IconDownload size={12} />
                导出 doc.xml
              </button>
              <button
                type="button"
                className="adk-btn adk-btn-ghost adk-btn-sm"
                style={{ justifyContent: 'flex-start' }}
                onClick={() => {
                  setShowMoreMenu(false);
                  triggerDownload(
                    `${artifact.title || 'doc'}.md`,
                    extractMarkdownFromBlocks(blocks),
                    'text/markdown',
                  );
                }}
              >
                <IconDownload size={12} />
                导出 Markdown
              </button>
            </div>
          )}

          <div className="adk-seg">
            {(
              [
                ['editor', '编辑器'],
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
                  setShowMoreMenu(false);
                  if (m === 'xml' && editor) {
                    const liveXml = tiptapJsonToDocXml(editor.getJSON());
                    setXmlDraft(liveXml);
                  }
                  setMode(m);
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {showOutline && (
            <div
              className="adk-doc-card"
              style={{
                position: 'absolute',
                top: 34,
                right: 0,
                zIndex: 45,
                width: 260,
                maxHeight: 320,
                overflowY: 'auto',
                padding: 8,
                display: 'flex',
                flexDirection: 'column',
                gap: 2,
              }}
            >
              {liveHeadings.map((h) => (
                <button
                  key={h.blockId}
                  type="button"
                  className="adk-btn adk-btn-ghost adk-btn-sm"
                  style={{
                    justifyContent: 'flex-start',
                    paddingLeft: (h.level - 1) * 12 + 8,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                  onClick={() => scrollToBlock(h.blockId)}
                >
                  {h.text}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      {mode === 'xml' ? (
        <div className="adk-doc-scroll" style={{ padding: 20 }}>
          <div style={{ maxWidth: 860, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 12, color: 'var(--adk-muted)' }}>
                直接编辑 LiteXML（保存后自动同步回可视化富文本编辑器）
              </span>
              <button
                type="button"
                className="adk-btn adk-btn-primary adk-btn-sm"
                onClick={async () => {
                  lastCommittedXmlRef.current = xmlDraft;
                  await onCommitEdit({ kind: 'doc_xml_replace', xml: xmlDraft });
                  if (editor) {
                    const nextDoc = docXmlToTiptapJson(xmlDraft);
                    editor.commands.setContent(nextDoc, false);
                    setLiveHeadings(tiptapJsonToLiveHeadings(nextDoc));
                  }
                  setStatusNotice('已保存 doc.xml');
                  setMode('editor');
                }}
              >
                应用 XML 并回到编辑器
              </button>
            </div>
            <textarea
              className="adk-notes-textarea"
              value={xmlDraft}
              onChange={(e) => setXmlDraft(e.target.value)}
              style={{
                minHeight: 540,
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                fontSize: 12.5,
                lineHeight: 1.55,
              }}
            />
          </div>
        </div>
      ) : (
        <div
          ref={scrollRef}
          className="adk-doc-scroll"
          onMouseUp={handleEditorMouseUp}
        >
          <div className="adk-doc-reader-wrap">
            {/* Left Sticky Live TOC */}
            <aside className="adk-doc-toc">
              {liveHeadings
                .filter((h) => h.level >= 1 && h.level <= 4)
                .map((h) => (
                  <button
                    key={h.blockId}
                    type="button"
                    className="adk-doc-toc-item"
                    data-active={effectiveActiveHeadingId === h.blockId}
                    style={{ paddingLeft: Math.max(0, h.level - 2) * 12 + 6 }}
                    onClick={() => scrollToBlock(h.blockId)}
                    title={h.text}
                  >
                    {h.text}
                  </button>
                ))}
            </aside>

            {/* Center Continuous Always-Editable Artideck Canvas */}
            <main className="adk-doc-paper adk-doc-prosemirror">
              <EditorContent editor={editor} />
            </main>

            {/* Right Margin Comment Threads Rail */}
            {(openComments.length > 0 || resolvedComments.length > 0) && (
              <aside className="adk-doc-margin-rail">
                {openComments.map((c) => renderCommentCard(c))}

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
                        <span style={{ color: '#16a34a' }}>✓</span>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          已解决 · {quote ? quote.slice(0, 24) : c.body?.slice(0, 24) || '批注'}
                        </span>
                      </button>
                      {isOpen && renderCommentCard(c)}
                    </div>
                  );
                })}
              </aside>
            )}
          </div>

          {unansweredAsks.length > 0 && (
            <div className="adk-doc-bottom-pill adk-tabular">
              <span style={{ color: 'var(--adk-ink-2)', fontWeight: 500 }}>
                {unansweredAsks.length} 个问题
              </span>
              <button
                type="button"
                className="adk-doc-bottom-pill-btn"
                onClick={() => scrollToBlock(unansweredAsks[0]!.blockId)}
              >
                前往选择
              </button>
            </div>
          )}
        </div>
      )}

      {/* Selection Comment Floating Action */}
      {selectionPop && mode === 'editor' && (
        <button
          type="button"
          className="adk-doc-selection-popover"
          style={{ left: selectionPop.x, top: selectionPop.y, transform: 'translateX(-50%)' }}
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
          <span>批注选中文字</span>
        </button>
      )}
    </div>
  );
};
