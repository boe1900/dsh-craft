import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  type LexicalEditor,
  type SerializedEditorState,
} from 'lexical';
import {
  RichEditor,
} from '@haklex/rich-editor';
import { ActionButton } from '@haklex/rich-editor-ui';
import {
  FootnoteRenderer,
  KaTeXRenderer,
  LinkCardRenderer,
  RubyRenderer,
} from '@haklex/rich-editor/renderers';
import { ChartBlockRenderer, ChartEditNode } from '@haklex/rich-ext-chart';
import { StepsEditNode, StepsRenderer } from '@haklex/rich-ext-steps';
import {
  WhiteboardConfigProvider,
  WhiteboardDisplayRenderer,
  WhiteboardEditNode,
  WhiteboardPlugin,
} from '@haklex/rich-ext-whiteboard';
import { deserializeFromXml, serializeToXml } from '@haklex/rich-litexml';
import { BlockHandlePlugin } from '@haklex/rich-plugin-block-handle';
import { FloatingToolbarPlugin } from '@haklex/rich-plugin-floating-toolbar';
import { FloatingLinkEditorPlugin } from '@haklex/rich-plugin-link-edit';
import { findCommentBlock, findCommentTarget, getCommentSelection } from './documentComments';
import { SlashMenuPlugin } from '@haklex/rich-plugin-slash-menu';
import { ToolbarPlugin } from '@haklex/rich-plugin-toolbar';
import { AlertEditRenderer } from '@haklex/rich-renderer-alert';
import { CodeBlockEditRenderer } from '@haklex/rich-renderer-codeblock';
import { ImageEditRenderer } from '@haklex/rich-renderer-image';
import { HaklexMermaidDiagram } from './HaklexMermaidDiagram';
import { preserveUneditedDocXml } from '../../src/shared/doc-xml.js';
import type { MermaidRendererProps } from '@haklex/rich-editor/renderers';
import { Check, Info, MessageSquare } from 'lucide-react';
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

const REMOTE_DOC_TAG = 'craft-doc-publish';
const BLOCK_ID_NORMALIZATION_TAG = 'block-id-normalization';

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

export const HaklexDocumentApp: React.FC<{
  state: DocumentEmbedState;
  commentToLocate: Pick<EmbedCommentPin, 'id' | 'anchor'> | null;
}> = ({ state, commentToLocate }) => {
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

  const [activeHeadingId, setActiveHeadingId] = useState<string | null>(null);
  const [focusedComment, setFocusedComment] = useState(commentToLocate);
  const [expandedResolved, setExpandedResolved] = useState<Set<string>>(() => new Set());
  const [hoverBtn, setHoverBtn] = useState<{ blockId: string; top: number; left: number; edge: number } | null>(
    null,
  );
  const [commentSelection, setCommentSelection] = useState<ReturnType<typeof getCommentSelection>>(null);
  const [copyStatus, setCopyStatus] = useState<'copied' | 'failed' | null>(null);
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
  const railRef = useRef<HTMLElement | null>(null);
  const lastCommittedXmlRef = useRef(state.xml);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initializedEditor = useRef<LexicalEditor | null>(null);
  const beforeEditXml = useRef<string | undefined>(undefined);
  const diagramEdit = useRef(false);
  const editing = useRef(false);
  editing.current = Boolean(state.editing);
  const blockComments = useMemo(() => state.comments.filter((c) => c.anchor.kind === 'block'), [state.comments]);

  useLayoutEffect(() => {
    activeEditor?.setEditable(Boolean(state.editing));
  }, [activeEditor, state.editing]);

  useEffect(() => {
    if (state.xml === lastCommittedXmlRef.current) return;
    lastCommittedXmlRef.current = state.xml;
    const editor = editorRef.current;
    if (!editor) return;
    try {
      const nextSerialized = normalizeRootInlineNodes(
        deserializeFromXml(normalizeXmlForLitexml(state.xml), registry),
      );
      const parsed = editor.parseEditorState(nextSerialized);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      beforeEditXml.current = undefined;
      editor.setEditorState(parsed, { tag: REMOTE_DOC_TAG });
      const meta = extractHeadingsAndAsks(nextSerialized);
      setHeadings(meta.headings);
      setUnansweredAsks(meta.unansweredAsks);
    } catch {
      // Ignore malformed interim XML until valid.
    }
  }, [state.xml, registry]);

  useEffect(() => setFocusedComment(commentToLocate), [commentToLocate]);

  useEffect(() => {
    if (!state.fragment || !editorRootReady) return;
    const block = editorRef.current?.getRootElement()?.querySelector(`[data-block-id="${CSS.escape(state.fragment)}"]`);
    block?.scrollIntoView({ block: 'start' });
  }, [state.fragment, editorRootReady]);

  useEffect(() => {
    const root = activeEditor?.getRootElement();
    const target = root && focusedComment && findCommentTarget(root, focusedComment.anchor);
    if (!target) return;
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    const rect = (target.element ?? target.range)?.getBoundingClientRect();
    if (rect?.height) {
      window.scrollBy({ top: rect.top + (rect.height - window.innerHeight) / 2, behavior });
    } else {
      target.block.scrollIntoView({ behavior, block: 'center' });
    }
  }, [activeEditor, editorRootReady, focusedComment]);

  useEffect(() => {
    const root = activeEditor?.getRootElement();
    if (!root) return;
    const selectionChanged = () => {
      setCommentSelection(getCommentSelection(root));
      setCopyStatus(null);
    };
    document.addEventListener('selectionchange', selectionChanged);
    window.addEventListener('scroll', selectionChanged, { passive: true });
    window.addEventListener('resize', selectionChanged);
    return () => {
      document.removeEventListener('selectionchange', selectionChanged);
      window.removeEventListener('scroll', selectionChanged);
      window.removeEventListener('resize', selectionChanged);
    };
  }, [activeEditor, editorRootReady]);

  useEffect(() => {
    const root = activeEditor?.getRootElement();
    if (!root) return;
    const supportsHighlight = typeof Highlight !== 'undefined';
    const highlight = () => {
      root.querySelectorAll('[data-commented-block]').forEach((el) => el.removeAttribute('data-commented-block'));
      root.querySelectorAll('[data-focused-comment]').forEach((el) => el.removeAttribute('data-focused-comment'));
      root.querySelectorAll('[data-commented-diagram], [data-focused-diagram]').forEach((el) => {
        el.removeAttribute('data-commented-diagram');
        el.removeAttribute('data-focused-diagram');
      });
      const ranges: Range[] = [];
      for (const { anchor, status } of blockComments) {
        if (status !== 'open') continue;
        const target = findCommentTarget(root, anchor);
        if (!target) continue;
        if (target.element) target.element.setAttribute('data-commented-diagram', 'true');
        else if (target.range && supportsHighlight) ranges.push(...target.ranges);
        else target.block.setAttribute('data-commented-block', 'true');
      }
      const focused = focusedComment && findCommentTarget(root, focusedComment.anchor);
      if (focused && focused.element) {
        focused.element.setAttribute('data-focused-diagram', 'true');
      } else if (focused && (!focused.range || !supportsHighlight)) {
        focused.block.setAttribute('data-focused-comment', 'true');
      }
      if (supportsHighlight) {
        CSS.highlights.set('craft-comment', new Highlight(...ranges));
        if (focused && focused.range) {
          const highlight = new Highlight(...focused.ranges);
          highlight.priority = 1;
          CSS.highlights.set('craft-comment-focus', highlight);
        } else {
          CSS.highlights.delete('craft-comment-focus');
        }
      }
    };

    const observer = new MutationObserver(highlight);
    observer.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['data-block-id'] });
    highlight();
    return () => {
      observer.disconnect();
      CSS.highlights?.delete('craft-comment');
      CSS.highlights?.delete('craft-comment-focus');
    };
  }, [activeEditor, blockComments, editorRootReady, focusedComment]);

  useLayoutEffect(() => {
    const root = activeEditor?.getRootElement();
    const rail = railRef.current;
    if (!root || !rail) return;
    const cards = [...rail.querySelectorAll<HTMLElement>('[data-thread-id]')];
    const anchors = new Map(blockComments.map(({ id, anchor }) => [id, anchor]));
    let frame = 0;
    const layout = () => {
      if (!rail.offsetWidth) return;
      const origin = rail.getBoundingClientRect();
      const endOfText = root.getBoundingClientRect().bottom - origin.top;
      const positions = cards.map((card) => {
        const anchor = anchors.get(card.dataset.threadId!);
        const target = anchor && findCommentTarget(root, anchor);
        const block = target && target.block.getBoundingClientRect();
        const text = target && (target.element?.getBoundingClientRect() ?? target.range?.getClientRects()[0]);
        const y = block
          ? (text ? text.top + text.height / 2 : block.top + Math.min(14, block.height / 2)) - origin.top
          : endOfText;
        return { card, y, x: block ? block.right + 4 - origin.left : 0 };
      }).sort((a, b) => a.y - b.y);

      let nextTop = 0;
      for (const { card, x, y } of positions) {
        const top = Math.max(nextTop, y - 16);
        card.style.setProperty('--thread-top', `${top}px`);
        if (x < 0) {
          const rise = top + 16 - y;
          card.style.setProperty('--thread-connector', `${x}px`);
          card.style.setProperty('--thread-connector-top', `${y - top}px`);
          card.style.setProperty('--thread-connector-length', `${Math.hypot(x, rise)}px`);
          card.style.setProperty('--thread-connector-angle', `${Math.atan2(rise, -x)}rad`);
        } else {
          card.style.removeProperty('--thread-connector-length');
        }
        nextTop = top + card.offsetHeight + 8;
      }
      rail.style.setProperty('--threads-height', `${nextTop + 24}px`);
    };
    const scheduleLayout = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(layout);
    };
    const sizes = new ResizeObserver(scheduleLayout);
    sizes.observe(root);
    sizes.observe(rail);
    cards.forEach((card) => sizes.observe(card));
    const edits = new MutationObserver(scheduleLayout);
    edits.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['data-block-id'] });
    layout();
    return () => {
      sizes.disconnect();
      edits.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [activeEditor, blockComments, editorRootReady]);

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
    if (!activeEditor) return;
    const unregister = activeEditor.registerUpdateListener(({ prevEditorState, dirtyElements, dirtyLeaves, tags }) => {
      if (
        tags.has(REMOTE_DOC_TAG) ||
        tags.has(BLOCK_ID_NORMALIZATION_TAG) ||
        (dirtyElements.size === 0 && dirtyLeaves.size === 0)
      ) return;
      if (!editing.current && !diagramEdit.current) return;
      diagramEdit.current = false;
      beforeEditXml.current ??= serializeToXml(prevEditorState.toJSON(), registry);
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        try {
          const serialized = activeEditor.getEditorState().toJSON();
          const meta = extractHeadingsAndAsks(serialized);
          setHeadings(meta.headings);
          setUnansweredAsks(meta.unansweredAsks);
          const canonical = serializeToXml(serialized, registry);
          const before = beforeEditXml.current ?? canonical;
          beforeEditXml.current = undefined;
          const nextXml = preserveUneditedDocXml(lastCommittedXmlRef.current, before, canonical);
          if (nextXml === lastCommittedXmlRef.current) return;
          lastCommittedXmlRef.current = nextXml;
          postToParent({ source: 'dsh-craft-embed', type: 'DOC_EDIT', xml: nextXml });
        } catch {
          // Skip transient serialize errors.
        }
      }, 420);
    });
    return () => {
      unregister();
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [activeEditor, registry]);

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

  const handleMainMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('[data-comment-action]')) return;
    const root = editorRef.current?.getRootElement();
    const block = root && findCommentBlock(root, target);
    if (!block?.dataset.blockId) {
      const overButtonGap = hoverBtn
        && event.clientX >= Math.min(hoverBtn.edge, hoverBtn.left) - 4
        && event.clientX <= hoverBtn.left + 34
        && event.clientY >= hoverBtn.top - 8
        && event.clientY <= hoverBtn.top + 38;
      if (!overButtonGap) setHoverBtn(null);
      return;
    }
    const blockId = block.dataset.blockId;
    const rect = block.getBoundingClientRect();
    const top = Math.max(48, rect.top);
    const left = Math.min(rect.right + 8, window.innerWidth - 38);
    setHoverBtn((previous) =>
      previous?.blockId === blockId && previous.top === top && previous.left === left
        ? previous
        : { blockId, top, left, edge: rect.right });
  };

  const dismissCommentsOnBlank = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('[data-block-id], button, a, input, textarea, select, [role="button"], [role="menu"]')) return;
    if (window.getSelection()?.isCollapsed === false) return;
    postToParent({ source: 'dsh-craft-embed', type: 'DISMISS_COMMENTS' });
  };

  const commentOnSelection = () => {
    if (!commentSelection) return;
    postToParent({ source: 'dsh-craft-embed', type: 'REQUEST_COMMENT', anchor: commentSelection.anchor });
  };

  const copySelection = async () => {
    if (!commentSelection) return;
    try {
      await navigator.clipboard.writeText(commentSelection.text);
      setCopyStatus('copied');
    } catch {
      setCopyStatus(document.execCommand('copy') ? 'copied' : 'failed');
    }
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
      Mermaid: ({ onContentChange, ...props }: MermaidRendererProps) => (
        <HaklexMermaidDiagram {...props} onContentChange={onContentChange && ((source) => {
          diagramEdit.current = true;
          onContentChange(source);
        })} />
      ),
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
    return (
      <button
        type="button"
        className="dsh-comment-card"
        disabled={c.orphan}
        title={c.orphan ? '原文已删除' : '定位原文'}
        onClick={() => setFocusedComment({ id: c.id, anchor: c.anchor })}
      >
        <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
          <span style={{ fontWeight: 600, fontSize: 11.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {quote ? `“${quote.slice(0, 32)}”` : '段落批注'}
          </span>
          <span className="dsh-badge">
            {c.waitingOn === 'agent' ? '待 Agent' : '等你确认'}
          </span>
        </span>
        <span style={{ display: 'block', marginTop: 4 }}>{c.body}</span>
        {lastReply && (
          <span style={{ display: 'block', marginTop: 5, fontSize: 11, color: 'var(--dsh-muted)' }}>
            {lastReply.author === 'agent' ? 'Agent' : '你'}: {lastReply.body}
          </span>
        )}
      </button>
    );
  };

  return (
    <WhiteboardConfigProvider
      fontCssHref=""
      saveSnapshot={async (snapshot) => JSON.stringify(snapshot)}
    >
      <DshDocActionContext.Provider value={actionCallbacks}>
        <div className="dsh-embed-shell" data-theme={state.theme}>
          <div
            ref={scrollRef}
            className="dsh-doc-scroll"
            data-editing={Boolean(state.editing)}
            onScroll={handleScroll}
            onClick={dismissCommentsOnBlank}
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
              onEditorReady={(ed) => {
                editorRef.current = ed;
                if (ed && initializedEditor.current !== ed) {
                  ed.setEditable(Boolean(state.editing));
                  initializedEditor.current = ed;
                }
                setActiveEditor(ed);
              }}
              header={
                <div className="dsh-embed-topbar">
                  <div className="dsh-embed-toolbar-slot" inert={!state.editing}>
                    <ToolbarPlugin />
                  </div>
                </div>
              }
            >
              {state.editing && editorRootReady && <BlockHandlePlugin />}
              {state.editing && <FloatingToolbarPlugin
                actions={commentSelection && (
                  <ActionButton
                    type="button"
                    variant="ghost"
                    size="sm"
                    icon
                    aria-label="批注选中文字"
                    title="评论"
                    data-comment-action
                    data-selection-toolbar-comment
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={commentOnSelection}
                  >
                    <MessageSquare size={16} />
                  </ActionButton>
                )}
              />}
              {state.editing && <SlashMenuPlugin />}
              {state.editing && <FloatingLinkEditorPlugin />}
              <WhiteboardPlugin />

              <nav className="dsh-doc-toc" aria-label="目录">
                {headings.map((h) => (
                  <button
                    key={h.blockId}
                    type="button"
                    className="dsh-toc-line"
                    data-level={Math.min(Math.max(h.level, 1), 4)}
                    aria-current={(activeHeadingId ?? headings[0]?.blockId) === h.blockId ? 'location' : undefined}
                    aria-label={h.text}
                    onClick={() => {
                      scrollToBlock(h.blockId);
                      postToParent({ source: 'dsh-craft-embed', type: 'DOC_FOCUS_BLOCK', blockId: h.blockId });
                    }}
                    title={h.text}
                  >
                    <span className="dsh-toc-bar" />
                    <span className="dsh-toc-label">{h.text}</span>
                  </button>
                ))}
              </nav>

              {blockComments.length > 0 && (
                <aside ref={railRef} className="dsh-doc-rail" aria-label="文档批注">
                  {blockComments.map((c) => {
                    const resolved = c.status === 'resolved';
                    const expanded = expandedResolved.has(c.id);
                    const quote =
                      'quote' in c.anchor && typeof c.anchor.quote === 'string'
                        ? c.anchor.quote
                        : '';
                    return (
                      <div
                        key={c.id}
                        className="dsh-doc-thread"
                        data-thread-id={c.id}
                        data-focused={focusedComment?.id === c.id}
                      >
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

            {hoverBtn && !commentSelection && (
              <button
                type="button"
                className="dsh-hover-comment-btn"
                style={{ top: hoverBtn.top, left: hoverBtn.left }}
                title="对该段落添加批注"
                aria-label="对该段落添加批注"
                data-comment-action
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

            {commentSelection && (
              <div
                className="dsh-selection-menu"
                role="group"
                aria-label="选区操作"
                style={{
                  top: Math.min(window.innerHeight - 40, Math.max(44, commentSelection.rect.bottom + 6)),
                  left: Math.max(6, Math.min(window.innerWidth - 126, commentSelection.rect.left)),
                }}
                data-comment-action
                onMouseDown={(event) => event.preventDefault()}
              >
                <button type="button" aria-label="批注选中文字" onClick={commentOnSelection}>评论</button>
                <button type="button" onClick={() => void copySelection()}>
                  {copyStatus === 'copied' ? '已复制' : copyStatus === 'failed' ? '复制失败' : '复制'}
                </button>
              </div>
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
        </div>
      </DshDocActionContext.Provider>
    </WhiteboardConfigProvider>
  );
};
