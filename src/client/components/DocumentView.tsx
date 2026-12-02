import { EditorContent, useEditor } from '@tiptap/react';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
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
  IconCheck,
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
  docCommentBlocksKey,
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
  const [, setToolbarTick] = useState(0);
  const [selectionPop, setSelectionPop] = useState<{
    x: number;
    y: number;
    blockId: string;
    quote: string;
  } | null>(null);

  const xmlFileInputRef = useRef<HTMLInputElement | null>(null);
  const wbFileInputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentXml = payload.xml;

  useEffect(() => {
    if (!showMoreMenu && !showOutline) return;
    const close = () => {
      setShowMoreMenu(false);
      setShowOutline(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      menuRef.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus();
      close();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showMoreMenu, showOutline]);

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
    const el = scrollRef.current?.querySelector(`#adk-fn-${CSS.escape(refNum)}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const storedAsks = useMemo(() => blocks.flatMap((block) => block.asks ?? []), [blocks]);

  const bridgeRef = useRef<DocEditorBridge>({
    getWhiteboards: () => mergedWhiteboards,
    onSelectAsk: () => {},
    onOpenRef: () => {},
    onJumpFootnote: () => {},
  });

  bridgeRef.current = {
    getWhiteboards: () => mergedWhiteboards,
    getAsks: () => storedAsks,
    onSelectAsk: (blockId, askId, chosenValue) => {
      void onCommitEditRef.current({ kind: 'doc_ask_select', blockId, askId, chosenValue });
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

  const saveDocument = async (xml: string) => {
    if (xml === lastCommittedXmlRef.current) return true;
    const previousXml = lastCommittedXmlRef.current;
    lastCommittedXmlRef.current = xml;
    const saved = await onCommitEditRef.current({ kind: 'doc_xml_replace', xml });
    if (saved?.payload.kind === 'document' && saved.payload.xml === xml) {
      setStatusNotice(null);
      return true;
    }
    if (lastCommittedXmlRef.current === xml) lastCommittedXmlRef.current = previousXml;
    setStatusNotice('保存失败，请检查当前版本后重试。');
    return false;
  };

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
        saveTimerRef.current = null;
        void saveDocument(tiptapJsonToDocXml(json));
      }, 600);
    },
    onBlur: ({ editor: ed }) => {
      if (!saveTimerRef.current) return;
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
      void saveDocument(tiptapJsonToDocXml(ed.getJSON()));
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
    setActiveHeadingId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [artifact.id]);

  useEffect(
    () => () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    },
    [],
  );

  const comments = useMemo(
    () => artifact.comments.filter((comment) => comment.anchor.kind === 'block'),
    [artifact.comments],
  );

  useEffect(() => {
    if (!editor) return;
    const ids = new Set<string>();
    for (const comment of comments) {
      if (comment.status === 'open' && comment.anchor.kind === 'block') ids.add(comment.anchor.blockId);
    }
    editor.view.dispatch(editor.state.tr.setMeta(docCommentBlocksKey, ids));
  }, [comments, editor]);

  const orderedHeadings = liveHeadings.filter((heading, index) => index !== 0 || heading.level !== 1);
  const headings = orderedHeadings.length > 0 ? orderedHeadings : liveHeadings;

  const findBlock = (blockId: string) =>
    scrollRef.current?.querySelector(`[data-block-id="${CSS.escape(blockId)}"]`);

  const updateActiveHeading = () => {
    const scroll = scrollRef.current;
    if (!scroll) return;
    const top = scroll.getBoundingClientRect().top + 96;
    let active: string | null = headings[0]?.blockId ?? null;
    for (const heading of headings) {
      const block = findBlock(heading.blockId);
      if (!block || block.getBoundingClientRect().top > top) break;
      active = heading.blockId;
    }
    if (scroll.scrollHeight > scroll.clientHeight && scroll.scrollTop + scroll.clientHeight >= scroll.scrollHeight - 2) {
      active = headings.at(-1)?.blockId ?? null;
    }
    setActiveHeadingId(active);
  };

  useLayoutEffect(() => {
    const paper = editor?.view.dom;
    const rail = railRef.current;
    if (!paper || !rail || mode !== 'editor') return;

    const cards = [...rail.querySelectorAll<HTMLElement>('[data-comment-block]')];
    const layout = () => {
      const anchors = new Map<string, HTMLElement>();
      for (const block of paper.querySelectorAll<HTMLElement>('[data-block-id]')) {
        const id = block.dataset.blockId;
        if (id && !anchors.has(id)) anchors.set(id, block);
      }
      if (!rail.clientWidth) return;
      const top = rail.getBoundingClientRect().top;
      const positions = cards.map((card) => {
        const anchor = anchors.get(card.dataset.commentBlock ?? '');
        return { card, y: anchor ? anchor.getBoundingClientRect().top - top : paper.offsetHeight };
      }).sort((a, b) => a.y - b.y);
      let bottom = 0;
      for (const { card, y } of positions) {
        const offset = Math.max(y, bottom);
        card.style.top = `${offset}px`;
        bottom = offset + card.offsetHeight + 8;
      }
      rail.style.height = `${bottom}px`;
    };

    layout();
    const observer = new ResizeObserver(layout);
    observer.observe(paper);
    observer.observe(rail);
    for (const card of cards) observer.observe(card);
    const contentObserver = new MutationObserver(layout);
    contentObserver.observe(paper, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      contentObserver.disconnect();
    };
  }, [comments, editor, liveHeadings, mode]);

  const unansweredAsks = useMemo(
    () => blocks.flatMap((block) => (block.asks ?? [])
      .filter((ask) => !ask.chosenValue)
      .map((ask) => ({ blockId: block.blockId, askId: ask.askId }))),
    [blocks],
  );

  const scrollToBlock = (blockId: string, block: ScrollLogicalPosition = 'start') => {
    findBlock(blockId)?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      block,
    });
    setActiveHeadingId(blockId);
    setShowOutline(false);
  };

  useEffect(() => {
    if (!editor || mode !== 'editor') return;
    const onSelectionChange = () => {
      const selection = window.getSelection();
      if (!selection?.rangeCount || selection.isCollapsed) {
        setSelectionPop(null);
        return;
      }

      const range = selection.getRangeAt(0);
      const findAnchor = (node: Node) => {
        const element = node instanceof Element ? node : node.parentElement;
        return element?.closest('[data-block-id]');
      };
      const anchor = findAnchor(range.startContainer);
      const end = findAnchor(range.endContainer);
      const blockId = anchor?.getAttribute('data-block-id');
      const quote = selection.toString().trim();
      if (!anchor || !end || !editor.view.dom.contains(anchor) || !editor.view.dom.contains(end) || !blockId || !quote) {
        setSelectionPop(null);
        return;
      }

      const rect = range.getClientRects()[0];
      const bounds = scrollRef.current?.getBoundingClientRect();
      if (!rect || !bounds || rect.top < bounds.top || rect.top >= bounds.bottom) {
        setSelectionPop(null);
        return;
      }
      setSelectionPop({
        x: Math.min(bounds.right - 74, Math.max(bounds.left + 74, rect.left + rect.width / 2)),
        y: Math.max(bounds.top + 4, rect.top - 36),
        blockId,
        quote: quote.slice(0, 220),
      });
    };

    const scroll = scrollRef.current;
    document.addEventListener('selectionchange', onSelectionChange);
    scroll?.addEventListener('scroll', onSelectionChange, { passive: true });
    return () => {
      document.removeEventListener('selectionchange', onSelectionChange);
      scroll?.removeEventListener('scroll', onSelectionChange);
    };
  }, [editor, mode]);

  const handleXmlUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const xml = await file.text();
    const saved = await onCommitEdit({ kind: 'doc_xml_replace', xml });
    setStatusNotice(saved?.payload.kind === 'document' && saved.payload.xml === xml
      ? `已导入 ${file.name}`
      : '导入失败，请检查当前版本后重试。');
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

  const activeAlignment = editor?.getAttributes(editor.isActive('heading') ? 'heading' : 'paragraph').textAlign ?? 'left';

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
      <button
        type="button"
        className="adk-doc-inline-thread"
        onClick={() => blockId && scrollToBlock(blockId, 'center')}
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
            {c.status === 'resolved' ? '已解决' : c.waitingOn === 'agent' ? '待 Agent' : '待你回复'}
          </span>
        </div>
        {c.body && <div style={{ color: 'var(--adk-ink)', fontSize: 12 }}>{c.body}</div>}
        {lastReply && (
          <div style={{ fontSize: 11.5, color: lastReply.author === 'agent' ? 'var(--adk-accent)' : 'var(--adk-ink-2)' }}>
            <strong>{lastReply.author === 'agent' ? '↳ Agent ' : '↳ 你 '}</strong>
            {lastReply.body}
          </div>
        )}
      </button>
    );
  };

  return (
    <div className="adk-doc-shell">
      {/* Artideck Single-Row Icon Toolbar */}
      <div className="adk-doc-toolbar">
        {mode === 'editor' && editor ? (
          <div className="adk-doc-toolbar-group adk-doc-format" role="group" aria-label="文档格式">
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
              data-active={activeAlignment === 'left'}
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
              data-active={activeAlignment === 'center'}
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
              data-active={activeAlignment === 'right'}
              onClick={() => setTextAlign('right')}
            >
              <ToolIcon>
                <path d="M2.5 4h11M6 7h7.5M2.5 10h11M6 13h7.5" />
              </ToolIcon>
            </button>

          </div>
        ) : <span className="adk-doc-source-label">LiteXML</span>}

        <div className="adk-doc-toolbar-group adk-doc-actions" ref={menuRef}>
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

          {mode === 'editor' && headings.length > 0 && (
            <button
              type="button"
              className="adk-tool-btn"
              title="大纲"
              aria-expanded={showOutline}
              onClick={() => {
                setShowMoreMenu(false);
                setShowOutline((visible) => !visible);
              }}
            >
              <IconDocument size={14} />
            </button>
          )}
          <button
            type="button"
            className={`adk-tool-btn ${showMoreMenu ? 'adk-btn-accent' : ''}`}
            title="插入与导入导出"
            aria-expanded={showMoreMenu}
            onClick={() => {
              setShowOutline(false);
              setShowMoreMenu((v) => !v);
            }}
          >
            <ToolIcon>
              <path d="M3 8h10M8 3v10" />
            </ToolIcon>
          </button>

          {showMoreMenu && (
            <div className="adk-doc-card adk-doc-menu">
              {mode === 'editor' && editor && (
                <>
                  {([
                    ['docAlert', '提示块'],
                    ['docMermaid', 'Mermaid 图'],
                    ['docChart', '数据图表'],
                    ['docMathBlock', '公式块'],
                    ['codeBlock', '代码块'],
                    ['horizontalRule', '分割线'],
                  ] as const).map(([type, label]) => (
                    <button
                      key={type}
                      type="button"
                      className="adk-btn adk-btn-ghost adk-btn-sm"
                      onClick={() => {
                        setShowMoreMenu(false);
                        insertBlock(type);
                      }}
                    >
                      + {label}
                    </button>
                  ))}
                  <hr />
                </>
              )}
              <button
                type="button"
                className="adk-btn adk-btn-ghost adk-btn-sm"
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
                onClick={() => {
                  setShowMoreMenu(false);
                  wbFileInputRef.current?.click();
                }}
              >
                挂载白板 JSON
              </button>
              <hr />
              <button
                type="button"
                className="adk-btn adk-btn-ghost adk-btn-sm"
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
                  setShowOutline(false);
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
            <nav className="adk-doc-card adk-doc-menu adk-doc-menu-outline" aria-label="文档大纲">
              {headings.map((h) => (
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
            </nav>
          )}
        </div>
      </div>

      {statusNotice && <div className="adk-doc-status" role="status">{statusNotice}</div>}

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
                  if (!await saveDocument(xmlDraft)) return;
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
          onScroll={updateActiveHeading}
        >
          <div className="adk-doc-reader-wrap" data-has-comments={comments.length > 0}>
            {headings.length > 0 && (
              <nav className="adk-doc-toc" aria-label="目录">
                {headings.map((h) => (
                  <button
                    key={h.blockId}
                    type="button"
                    className="adk-doc-toc-item"
                    data-level={h.level}
                    aria-current={(activeHeadingId ?? headings[0]?.blockId) === h.blockId ? 'location' : undefined}
                    onClick={() => scrollToBlock(h.blockId)}
                  >
                    <span>{h.text}</span>
                  </button>
                ))}
              </nav>
            )}

            <main className="adk-doc-paper adk-doc-prosemirror">
              <EditorContent editor={editor} />
            </main>

            <aside className="adk-doc-margin-rail" aria-label="段落批注" ref={railRef}>
              {comments.map((comment) => {
                if (comment.anchor.kind !== 'block') return null;
                const resolved = comment.status === 'resolved';
                const expanded = expandedResolved.has(comment.id);
                return (
                  <div
                    key={comment.id}
                    className="adk-doc-margin-comment"
                    data-comment-block={comment.anchor.blockId}
                  >
                    {resolved && (
                      <button
                        type="button"
                        className="adk-doc-resolved-pill"
                        aria-expanded={expanded}
                        onClick={() =>
                          setExpandedResolved((prev) => {
                            const next = new Set(prev);
                            if (expanded) next.delete(comment.id);
                            else next.add(comment.id);
                            return next;
                          })
                        }
                      >
                        <IconCheck size={12} />
                        <span>已解决 · {comment.anchor.quote || comment.body || '批注'}</span>
                      </button>
                    )}
                    {(!resolved || expanded) && renderCommentCard(comment)}
                  </div>
                );
              })}
            </aside>
          </div>

          {unansweredAsks[0] && (
            <div className="adk-doc-bottom-pill adk-tabular">
              <span style={{ color: 'var(--adk-ink-2)', fontWeight: 500 }}>
                {unansweredAsks.length} 个问题
              </span>
              <button
                type="button"
                className="adk-doc-bottom-pill-btn"
                onClick={() => {
                  const next = unansweredAsks[0];
                  if (!next) return;
                  scrollToBlock(next.blockId, 'center');
                  findBlock(next.blockId)?.querySelector<HTMLButtonElement>(
                    `[data-ask-id="${CSS.escape(next.askId)}"]`,
                  )?.focus({ preventScroll: true });
                }}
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
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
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
