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
import { CodeSnippetEditNode } from '@haklex/rich-ext-code-snippet/edit';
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
import { BannerRenderer } from '@haklex/rich-renderer-banner/static';
import { CodeBlockEditRenderer } from '@haklex/rich-renderer-codeblock';
import { ImageEditRenderer } from '@haklex/rich-renderer-image';
import { HaklexMermaidDiagram } from './HaklexMermaidDiagram';
import { getDocumentCommentBlockIds } from '../../src/shared/document-comments.js';
import { normalizeDocCalloutType, normalizeXmlForLitexml, preserveUneditedDocXml } from '../../src/shared/doc-xml.js';
import type { BannerRendererProps, MermaidRendererProps } from '@haklex/rich-editor/renderers';
import { MessageSquare, MessageSquarePlus, RotateCcw } from 'lucide-react';
import {
  type DocumentEmbedState,
  type DocumentCommentLocation,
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
const COMMENT_BUTTON_SIZE = 30;
const COMMENT_BUTTON_GAP = 8;
const HEADING_SCROLL_GAP = 12;
const DOC_ZOOM_MIN = 80;
const DOC_ZOOM_MAX = 200;
const DOC_ZOOM_STEP = 10;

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

  if (headings[0]?.level === 1) headings.shift();
  return { headings, unansweredAsks };
}

export const HaklexDocumentApp: React.FC<{
  state: DocumentEmbedState;
  commentToLocate: DocumentCommentLocation | null;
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
  const [viewZoom, setViewZoom] = useState(100);
  const [hoverBtn, setHoverBtn] = useState<{
    blockId: string; top: number; left: number; gutterLeft: number; gutterTop: number; gutterBottom: number;
  } | null>(null);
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
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const zoomAnchor = useRef<{ block: Element; y: number; offset: number } | null>(null);
  const headingJumpScrollY = useRef<number | null>(null);
  const markersRef = useRef<HTMLDivElement>(null);
  const lastCommittedXmlRef = useRef(state.xml);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const beforeEditXml = useRef<string | undefined>(undefined);
  const outlineBaseLevel = headings.reduce((level, heading) => Math.min(level, heading.level), 6);
  const blockComments = useMemo(() => state.comments.filter((c) => c.anchor.kind === 'block'), [state.comments]);
  const focusedComment = blockComments.find((comment) => comment.id === state.focusedCommentId);
  const anchoredComments = useMemo(() => blockComments.filter((comment) => !comment.orphan)
    .sort((a, b) => Number(a.status === 'resolved') - Number(b.status === 'resolved')
      || (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)), [blockComments]);
  const markers = useMemo(() => {
    const byBlock = new Map<string, EmbedCommentPin[]>();
    for (const comment of anchoredComments) {
      for (const blockId of getDocumentCommentBlockIds(comment.anchor)) {
        const group = byBlock.get(blockId);
        if (group) group.push(comment);
        else byBlock.set(blockId, [comment]);
      }
    }
    return byBlock;
  }, [anchoredComments]);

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

  const findDocumentBlock = useCallback((blockId: string) =>
    editorRef.current?.getRootElement()?.querySelector(`[data-block-id="${CSS.escape(blockId)}"]`), []);

  const scrollToBlock = useCallback((blockId: string) => {
    const block = findDocumentBlock(blockId);
    if (!block) return false;
    const toolbarBottom = toolbarRef.current?.getBoundingClientRect().bottom ?? 0;
    window.scrollBy({ top: block.getBoundingClientRect().top - toolbarBottom - HEADING_SCROLL_GAP, behavior: 'instant' });
    headingJumpScrollY.current = null;
    if (block.matches('h1, h2, h3, h4, h5, h6')) {
      headingJumpScrollY.current = window.scrollY;
      setActiveHeadingId(blockId);
    }
    return true;
  }, [findDocumentBlock]);

  useEffect(() => {
    if (state.fragment && editorRootReady) scrollToBlock(state.fragment);
  }, [state.fragment, editorRootReady, scrollToBlock]);

  const changeViewZoom = useCallback((value: number, wheel?: WheelEvent) => {
    const zoom = Math.min(DOC_ZOOM_MAX, Math.max(DOC_ZOOM_MIN, value));
    if (zoom === viewZoom) return;
    const root = editorRef.current?.getRootElement();
    const readingLine = (toolbarRef.current?.getBoundingClientRect().bottom ?? 0) + HEADING_SCROLL_GAP;
    const block = root && (findCommentBlock(root, wheel?.target instanceof Node ? wheel.target : null)
      ?? (window.scrollY > 0 ? Array.from(root.children).find((el) => el.getBoundingClientRect().bottom > readingLine) : null));
    const rect = block?.getBoundingClientRect();
    if (block && rect?.height) {
      const y = Math.max(rect.top, Math.min(rect.bottom, wheel?.clientY ?? readingLine));
      zoomAnchor.current = { block, y, offset: (y - rect.top) / rect.height };
    }
    setHoverBtn(null);
    setViewZoom(zoom);
  }, [viewZoom]);

  useLayoutEffect(() => {
    const anchor = zoomAnchor.current;
    zoomAnchor.current = null;
    if (!anchor?.block.isConnected) return;
    const rect = anchor.block.getBoundingClientRect();
    window.scrollBy({ top: rect.top + rect.height * anchor.offset - anchor.y, behavior: 'instant' });
  }, [viewZoom]);

  useEffect(() => {
    const scroller = scrollRef.current;
    if (!scroller) return;
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey || event.defaultPrevented || !event.deltaY || !(event.target instanceof Element)) return;
      if (!event.target.closest('.rich-editor__content-wrapper') || event.target.closest('dialog[open]')) return;
      event.preventDefault();
      changeViewZoom(viewZoom - Math.sign(event.deltaY) * DOC_ZOOM_STEP, event);
    };
    scroller.addEventListener('wheel', onWheel, { passive: false });
    return () => scroller.removeEventListener('wheel', onWheel);
  }, [changeViewZoom, viewZoom]);

  useEffect(() => {
    const root = activeEditor?.getRootElement();
    const target = root && commentToLocate && findCommentTarget(root, commentToLocate.anchor, commentToLocate.blockId);
    if (!target) return;
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
    const rect = (target.element ?? target.range)?.getBoundingClientRect();
    if (rect?.height) {
      window.scrollBy({ top: rect.top + (rect.height - window.innerHeight) / 2, behavior });
    } else {
      target.block.scrollIntoView({ behavior, block: 'center' });
    }
  }, [activeEditor, editorRootReady, commentToLocate]);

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
      root.querySelectorAll('[data-focused-comment]').forEach((el) => el.removeAttribute('data-focused-comment'));
      root.querySelectorAll('[data-commented-diagram], [data-focused-diagram]').forEach((el) => {
        el.removeAttribute('data-commented-diagram');
        el.removeAttribute('data-comment-status');
        el.removeAttribute('data-focused-diagram');
      });
      const ranges: Record<EmbedCommentPin['status'], Range[]> = { open: [], resolved: [] };
      for (const { id, anchor, status } of anchoredComments) {
        const target = findCommentTarget(root, anchor);
        if (!target) continue;
        if (target.element) {
          if (!target.element.hasAttribute('data-commented-diagram')) {
            target.element.setAttribute('data-commented-diagram', id);
            target.element.setAttribute('data-comment-status', status);
          }
        } else if (target.range && supportsHighlight) {
          ranges[status].push(...target.ranges);
        }
      }
      const focused = focusedComment && findCommentTarget(root, focusedComment.anchor);
      if (focused && focused.element) {
        focused.element.setAttribute('data-focused-diagram', 'true');
      } else if (focused && (!focused.range || !supportsHighlight)) {
        focused.block.setAttribute('data-focused-comment', 'true');
      }
      if (supportsHighlight) {
        CSS.highlights.set('craft-comment-resolved', new Highlight(...ranges.resolved));
        const open = new Highlight(...ranges.open);
        open.priority = 1;
        CSS.highlights.set('craft-comment', open);
        if (focused && focused.range) {
          const highlight = new Highlight(...focused.ranges);
          highlight.priority = 2;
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
      CSS.highlights?.delete('craft-comment-resolved');
      CSS.highlights?.delete('craft-comment-focus');
    };
  }, [activeEditor, anchoredComments, editorRootReady, focusedComment]);

  useLayoutEffect(() => {
    const root = activeEditor?.getRootElement();
    const layer = markersRef.current;
    if (!root || !layer) return;
    const buttons = [...layer.querySelectorAll<HTMLButtonElement>('[data-block-marker]')];
    let frame = 0;
    const reportPosition = () => {
      if (!focusedComment || !state.commentPanelOpen) return;
      const target = findCommentTarget(root, focusedComment.anchor, state.focusedCommentBlockId);
      const top = Math.max(0, toolbarRef.current?.getBoundingClientRect().bottom ?? 0);
      const bottom = document.documentElement.clientHeight;
      const rects = target?.element ? [target.element.getBoundingClientRect()]
        : target?.ranges.length ? target.ranges.flatMap((range) => [...range.getClientRects()])
        : target ? [target.block.getBoundingClientRect()] : [];
      const visible = rects.find((rect) => rect.bottom > top && rect.top < bottom && rect.width > 0);
      postToParent({ source: 'dsh-craft-embed', type: 'DOC_COMMENT_POSITION', commentId: focusedComment.id,
        point: visible ? {
          x: root.getBoundingClientRect().right + 3,
          y: (Math.max(visible.top, top) + Math.min(visible.bottom, bottom)) / 2,
        } : null });
    };
    const schedulePosition = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(reportPosition);
    };
    const layout = () => {
      const origin = layer.getBoundingClientRect();
      for (const button of buttons) {
        const block = root.querySelector(`[data-block-id="${CSS.escape(button.dataset.blockMarker!)}"]`);
        const rect = block?.getBoundingClientRect();
        button.hidden = !rect;
        if (!rect) continue;
        const left = Math.min(rect.right + 3, document.documentElement.clientWidth - button.offsetWidth - 1);
        button.style.left = `${left - origin.left}px`;
        button.style.top = `${rect.top + Math.min(12, rect.height / 2) - origin.top}px`;
      }
      schedulePosition();
    };
    const sizes = new ResizeObserver(layout);
    sizes.observe(root);
    const edits = new MutationObserver(layout);
    edits.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['data-block-id'] });
    window.addEventListener('scroll', schedulePosition, { passive: true, capture: true });
    window.addEventListener('resize', layout);
    layout();
    return () => {
      sizes.disconnect();
      edits.disconnect();
      window.removeEventListener('scroll', schedulePosition, true);
      window.removeEventListener('resize', layout);
      cancelAnimationFrame(frame);
    };
  }, [activeEditor, markers, editorRootReady, focusedComment, state.commentPanelOpen, state.focusedCommentBlockId, viewZoom]);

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
    setHeadings(extractHeadingsAndAsks(activeEditor.getEditorState().toJSON()).headings);
    const unregister = activeEditor.registerUpdateListener(({ editorState, prevEditorState, dirtyElements, dirtyLeaves, tags }) => {
      if (tags.has(BLOCK_ID_NORMALIZATION_TAG)) {
        setHeadings(extractHeadingsAndAsks(editorState.toJSON()).headings);
        return;
      }
      if (
        tags.has(REMOTE_DOC_TAG) ||
        (dirtyElements.size === 0 && dirtyLeaves.size === 0)
      ) return;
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

  const navigateToBlock = (blockId: string) => {
    if (!scrollToBlock(blockId)) return false;
    postToParent({ source: 'dsh-craft-embed', type: 'DOC_FOCUS_BLOCK', blockId });
    return true;
  };

  const handleScroll = useCallback(() => {
    const scroller = scrollRef.current;
    if (!scroller || headings.length === 0) return;
    // A heading near the end of the document may never reach the toolbar.
    if (headingJumpScrollY.current === window.scrollY) return;
    headingJumpScrollY.current = null;
    const topThreshold = (toolbarRef.current?.getBoundingClientRect().bottom ?? 0) + HEADING_SCROLL_GAP + 1;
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
    const clearHover = () => setHoverBtn(null);
    window.addEventListener('scroll', clearHover, { passive: true });
    window.addEventListener('resize', clearHover);
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('scroll', clearHover);
      window.removeEventListener('resize', clearHover);
    };
  }, [handleScroll]);

  const handleMainMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('[data-comment-action]')) return;
    const root = editorRef.current?.getRootElement();
    const block = root && findCommentBlock(root, target);
    if (!block?.dataset.blockId) {
      const overButtonGap = hoverBtn
        && event.clientX >= hoverBtn.gutterLeft
        && event.clientX <= hoverBtn.left + COMMENT_BUTTON_SIZE + 4
        && event.clientY >= hoverBtn.gutterTop
        && event.clientY <= hoverBtn.gutterBottom;
      if (!overButtonGap) setHoverBtn(null);
      return;
    }
    const blockId = block.dataset.blockId;
    const rect = block.getBoundingClientRect();
    const top = Math.min(Math.max(48, rect.top) + (markers.has(blockId) ? 22 : 0),
      window.innerHeight - COMMENT_BUTTON_SIZE - COMMENT_BUTTON_GAP);
    const left = Math.min(rect.right + COMMENT_BUTTON_GAP,
      document.documentElement.clientWidth - COMMENT_BUTTON_SIZE - COMMENT_BUTTON_GAP);
    const gutterLeft = Math.min(rect.right, left) - 4;
    const gutterTop = Math.min(rect.top, top) - COMMENT_BUTTON_GAP;
    const gutterBottom = Math.max(rect.bottom, top + COMMENT_BUTTON_SIZE) + COMMENT_BUTTON_GAP;
    setHoverBtn((previous) =>
      previous?.blockId === blockId && previous.top === top && previous.left === left
        && previous.gutterLeft === gutterLeft && previous.gutterTop === gutterTop && previous.gutterBottom === gutterBottom
        ? previous
        : { blockId, top, left, gutterLeft, gutterTop, gutterBottom });
  };

  const handleDocumentClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target;
    if (!(target instanceof Element) || target.closest('button, a, input, textarea, select, [role="button"], [role="menu"]')) return;
    if (window.getSelection()?.isCollapsed === false) return;
    const root = editorRef.current?.getRootElement();
    const blockId = root && findCommentBlock(root, target)?.dataset.blockId;
    if (root && blockId) {
      const { clientX, clientY } = event;
      const match = markers.get(blockId)?.find(({ anchor }) => findCommentTarget(root, anchor)?.ranges.some((range) =>
        [...range.getClientRects()].some((rect) => clientX >= rect.left && clientX <= rect.right
          && clientY >= rect.top && clientY <= rect.bottom)));
      if (match) postToParent({ source: 'dsh-craft-embed', type: 'OPEN_COMMENT', commentId: match.id, blockId });
      return;
    }
    postToParent({ source: 'dsh-craft-embed', type: 'DISMISS_COMMENTS' });
  };

  const handleDocumentLink = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!(event.target instanceof Element) || window.getSelection()?.isCollapsed === false) return;
    const blockId = event.target.closest('a[href^="#"]')?.getAttribute('href')?.slice(1);
    if (!blockId || !findDocumentBlock(blockId)) return;
    event.preventDefault();
    event.stopPropagation();
    // Let the editor finish scrolling the clicked caret into view first.
    requestAnimationFrame(() => navigateToBlock(blockId));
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
      onOpenRef: (artifactId: string, targetKind?: string, frameId?: string) =>
        postToParent({ source: 'dsh-craft-embed', type: 'OPEN_REF', artifactId, targetKind, frameId }),
      onSelectAsk: (blockId: string, askId: string, chosenValue: string) =>
        postToParent({
          source: 'dsh-craft-embed',
          type: 'ASK_SELECT',
          blockId,
          askId,
          chosenValue,
        }),
      autoWhiteboards: state.autoWhiteboards,
      theme: state.theme,
    }),
    [state.autoWhiteboards, state.theme],
  );

  const extraNodes = useMemo(
    () => [ChartEditNode, CodeSnippetEditNode, StepsEditNode, WhiteboardEditNode, ...dshExtraNodes],
    [],
  );

  const rendererConfig = useMemo(
    () => ({
      Alert: AlertEditRenderer,
      Banner: ({ type }: BannerRendererProps) => <BannerRenderer type={normalizeDocCalloutType(type)} />,
      CodeBlock: CodeBlockEditRenderer,
      Footnote: FootnoteRenderer,
      Image: ImageEditRenderer,
      KaTeX: KaTeXRenderer,
      LinkCard: LinkCardRenderer,
      Mermaid: (props: MermaidRendererProps) => <HaklexMermaidDiagram {...props} />,
      Ruby: RubyRenderer,
      Chart: ChartBlockRenderer,
      Steps: StepsRenderer,
      Whiteboard: WhiteboardDisplayRenderer,
    }),
    [],
  );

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
            data-standalone={state.standalone}
            style={{ '--dsh-doc-zoom': viewZoom / 100 } as React.CSSProperties}
            onScroll={handleScroll}
            onClick={handleDocumentClick}
            onClickCapture={handleDocumentLink}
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
                setActiveEditor(ed);
              }}
              header={
                <div ref={toolbarRef} className="dsh-embed-topbar">
                  <div className="dsh-embed-toolbar-slot">
                    <ToolbarPlugin />
                  </div>
                </div>
              }
            >
              {editorRootReady && <BlockHandlePlugin />}
              <FloatingToolbarPlugin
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
              />
              <SlashMenuPlugin />
              <FloatingLinkEditorPlugin />
              <WhiteboardPlugin />

              {headings.length > 0 && <nav className="dsh-doc-toc" aria-label="目录">
                {headings.map((h) => (
                  <button
                    key={h.blockId}
                    type="button"
                    className="dsh-toc-line"
                    data-level={h.level}
                    aria-current={(activeHeadingId ?? headings[0]?.blockId) === h.blockId ? 'location' : undefined}
                    aria-label={h.text}
                    onClick={() => navigateToBlock(h.blockId)}
                    title={h.text}
                  >
                    <span className="dsh-toc-bar" />
                    <span className="dsh-toc-label" style={{ paddingInlineStart: (h.level - outlineBaseLevel) * 14 }}>{h.text}</span>
                  </button>
                ))}
              </nav>}
            </RichEditor>

            <div ref={markersRef} className="dsh-doc-markers">
              {[...markers].map(([blockId, group]) => {
                const first = group[0]!;
                const label = `查看此处 ${group.length} 条批注`;
                return (
                  <button key={blockId} type="button" data-comment-action data-block-marker={blockId}
                    data-comment-status={first.status} className="dsh-doc-marker" title={label} aria-label={label}
                    onClick={() => {
                      const selected = group.find(({ id }) => id === state.focusedCommentId) ?? first;
                      postToParent({ source: 'dsh-craft-embed', type: 'OPEN_COMMENT', commentId: selected.id, blockId });
                    }}>
                    <MessageSquare size={13} />
                    {group.length > 1 && <span className="dsh-doc-marker-count">{group.length > 99 ? '99+' : group.length}</span>}
                  </button>
                );
              })}
            </div>

            {hoverBtn && !commentSelection && (
              <div className="dsh-hover-comment-actions" data-comment-action style={{ top: hoverBtn.top, left: hoverBtn.left }}>
                <button type="button" className="dsh-hover-comment-btn"
                  title="对该段落添加批注" aria-label="对该段落添加批注"
                  onClick={() => postToParent({
                    source: 'dsh-craft-embed',
                    type: 'REQUEST_COMMENT',
                    anchor: { kind: 'block', blockId: hoverBtn.blockId },
                  })}
                >
                  <MessageSquarePlus size={14} />
                </button>
              </div>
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
          {viewZoom !== 100 && (
            <button type="button" className="dsh-btn dsh-doc-zoom"
              aria-label={`当前 ${viewZoom}%，恢复到 100%`} title="恢复到 100%"
              onClick={() => changeViewZoom(100)}>
              {viewZoom}%
              <RotateCcw size={12} aria-hidden="true" />
            </button>
          )}
        </div>
      </DshDocActionContext.Provider>
    </WhiteboardConfigProvider>
  );
};
