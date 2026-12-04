import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  convertSkeletons,
  createWhiteboardStore,
  exportToSvg,
  fitToContent,
  getElementBounds,
  hitTestElement,
  sceneToScreen,
  setTool,
  screenToScene,
  useStore,
  zoomAt,
  type ToolType,
  type ExcalidrawElement,
  type SkeletonElement,
  WhiteboardEditor,
} from '@haklex/rich-ext-whiteboard/editor';
import { WhiteboardConfigProvider } from '@haklex/rich-ext-whiteboard';
import { ArrowUpRight, Circle, Frame, Hand, MessageSquare, MessageSquarePlus, MousePointer2, PenLine, Square, StickyNote, Type } from 'lucide-react';

const tools = [
  ['selection', MousePointer2, '选择 (V)'],
  ['hand', Hand, '平移 (H)'],
  ['rectangle', Square, '矩形 (R)'],
  ['ellipse', Circle, '椭圆 (O)'],
  ['arrow', ArrowUpRight, '箭头 (A)'],
  ['text', Type, '文字 (T)'],
  ['card', StickyNote, '便签 (S)'],
  ['freedraw', PenLine, '画笔 (P)'],
  ['frame', Frame, 'Frame (F)'],
] as const;
import {
  type EmbedWhiteboardPage,
  postToParent,
  type WhiteboardEmbedState,
} from './bridge';

function normalizeSceneInput(scene: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!scene) return { type: 'excalidraw', version: 2, elements: [] };
  const rawList = Array.isArray((scene as { elements?: unknown[] }).elements)
    ? ((scene as { elements: Array<Record<string, unknown>> }).elements ?? [])
    : [];
  if (rawList.length === 0) return scene;

  const fullElements: ExcalidrawElement[] = [];
  const skeletonCandidates: SkeletonElement[] = [];

  for (const item of rawList) {
    const hasCoreMetrics =
      typeof item.seed === 'number' &&
      typeof item.strokeWidth === 'number' &&
      typeof item.roughness === 'number' &&
      typeof item.opacity === 'number' &&
      !(item.type !== 'text' && typeof item.text === 'string' && !Array.isArray(item.boundElements));

    if (hasCoreMetrics) {
      fullElements.push(item as unknown as ExcalidrawElement);
    } else {
      const skel: Record<string, unknown> = { ...item };
      if (skel.type !== 'text' && typeof skel.text === 'string' && !skel.label) {
        skel.label = { text: skel.text };
        delete skel.text;
      }
      skeletonCandidates.push(skel as unknown as SkeletonElement);
    }
  }

  if (skeletonCandidates.length === 0) {
    return scene;
  }

  const converted = convertSkeletons(skeletonCandidates, fullElements);
  return {
    ...scene,
    elements: [...fullElements, ...converted.created],
  };
}

export const HaklexWhiteboardApp: React.FC<{ state: WhiteboardEmbedState }> = ({ state }) => {
  const pages: EmbedWhiteboardPage[] = useMemo(() => {
    if (state.pages.length > 0) return state.pages;
    return [
      {
        id: 'main',
        name: '主画布',
        scene: state.scene ?? { type: 'excalidraw', version: 2, elements: [] },
      },
    ];
  }, [state.pages, state.scene]);

  const activePage = pages.find((p) => p.id === state.activePageId) ?? pages[0]!;
  const normalizedActiveScene = useMemo(
    () => normalizeSceneInput(activePage.scene),
    [activePage.scene],
  );

  const store = useMemo(
    // Haklex notifies the save subscriber at the end of a drag in sync mode.
    () => createWhiteboardStore(normalizedActiveScene, { sync: true }),
    // Re-create store cleanly when active artifact or page switches.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.artifactId, activePage.id],
  );
  const viewport = useStore(store, (s) => s.viewport);
  const elements = useStore(store, (s) => s.elements);
  const tool = useStore(store, (s) => s.tool);
  const stageRef = useRef<HTMLDivElement>(null);
  const [zoomOpen, setZoomOpen] = useState(false);
  const flushRef = useRef<() => void>(() => undefined);
  const togglePin = () => postToParent({ source: 'dsh-craft-embed', type: 'WHITEBOARD_TOGGLE_PIN' });

  const chooseTool = (id: ToolType) => {
    if (state.pinMode) togglePin();
    setTool(store, id);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey ||
        (target instanceof HTMLElement && (target.isContentEditable || target.matches('input, textarea, select')))) return;
      if (event.code === 'KeyC' || (event.key === 'Escape' && state.pinMode)) {
        event.preventDefault();
        togglePin();
      } else {
        const choice = tools.find(([, , label]) => label.endsWith(`(${event.key.toUpperCase()})`));
        if (!choice) return;
        event.preventDefault();
        chooseTool(choice[0]);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [store, state.pinMode]);

  useEffect(() => {
    flushRef.current();
    const host = stageRef.current;
    const location = state.location;
    if (!host || !location || location.pageId !== activePage.id) return;
    const anchor = state.comments.find((comment) => comment.id === location.commentId)?.anchor;
    if (anchor?.kind !== 'whiteboard_node') return;
    const raf = requestAnimationFrame(() => {
      const element = store.getState().elements.find((item) => item.id === anchor.elementId && !item.isDeleted);
      const bounds = element && getElementBounds(element);
      const x = bounds ? (bounds[0] + bounds[2]) / 2 : anchor.x;
      const y = bounds ? (bounds[1] + bounds[3]) / 2 : anchor.y;
      if (typeof x !== 'number' || typeof y !== 'number') return;
      const { zoom } = store.getState().viewport;
      store.setState({ viewport: { zoom, scrollX: host.clientWidth / (zoom * 2) - x, scrollY: host.clientHeight / (zoom * 2) - y } });
    });
    return () => cancelAnimationFrame(raf);
  }, [activePage.id, state.location, store]);

  const zoomBy = (factor: number) => {
    const { viewport, canvasSize } = store.getState();
    store.setState({ viewport: zoomAt(viewport, [canvasSize.width / 2, canvasSize.height / 2], viewport.zoom * factor) });
  };

  const fit = () => {
    const { elements, canvasSize } = store.getState();
    const bounds = elements.filter((item) => !item.isDeleted).map(getElementBounds);
    if (!bounds.length) return;
    store.setState({ viewport: fitToContent([
      Math.min(...bounds.map((b) => b[0])), Math.min(...bounds.map((b) => b[1])),
      Math.max(...bounds.map((b) => b[2])), Math.max(...bounds.map((b) => b[3])),
    ], canvasSize, 90) });
  };

  useEffect(() => {
    if (state.location?.pageId === activePage.id) return;
    const raf = requestAnimationFrame(fit);
    return () => cancelAnimationFrame(raf);
  }, [store]);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRemoteSceneRef = useRef({ store, json: JSON.stringify(activePage.scene) });
  const applyingRemoteRef = useRef(false);

  useEffect(() => {
    const incomingJson = JSON.stringify(activePage.scene);
    const previous = lastRemoteSceneRef.current;
    lastRemoteSceneRef.current = { store, json: incomingJson };
    if (previous.store !== store || incomingJson === previous.json) return;
    const rawElements = Array.isArray((normalizedActiveScene as { elements?: unknown[] }).elements)
      ? ((normalizedActiveScene as { elements: ExcalidrawElement[] }).elements)
      : [];
    applyingRemoteRef.current = true;
    try {
      store.applyRemote({ elements: rawElements });
    } finally {
      applyingRemoteRef.current = false;
    }
  }, [activePage.scene, normalizedActiveScene, store]);

  useEffect(() => {
    let saved = store.getState();
    const flush = () => {
      if (!saveTimerRef.current) return;
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
      const scene = { type: 'excalidraw', version: 2, ...store.getScene() };
      const nextJson = JSON.stringify(scene);
      if (nextJson === lastRemoteSceneRef.current.json) return;
      lastRemoteSceneRef.current = { store, json: nextJson };
      postToParent({ source: 'dsh-craft-embed', type: 'WHITEBOARD_SCENE_UPDATE', pageId: activePage.id, scene });
    };
    flushRef.current = flush;
    const unsubscribe = store.subscribe(() => {
      if (store.isTransient()) return;
      const current = store.getState();
      if (current.elements === saved.elements && current.files === saved.files) return;
      saved = current;
      if (applyingRemoteRef.current) return;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(flush, 360);
    });
    return () => {
      unsubscribe();
      flush();
    };
  }, [store, activePage.id]);

  const handleExportExcalidraw = () => {
    const scene = store.getScene();
    const blob = new Blob([JSON.stringify({ type: 'excalidraw', version: 2, ...scene }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activePage.name || state.title || 'whiteboard'}.excalidraw`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  };

  const handleExportSvg = async () => {
    const scene = store.getScene();
    const svgText = await exportToSvg(
      { elements: scene.elements, files: scene.files ?? {} },
      {
        background: state.theme === 'dark' ? '#121214' : '#ffffff',
        padding: 24,
      },
    );
    const blob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activePage.name || state.title || 'whiteboard'}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  };

  return (
    <WhiteboardConfigProvider fontCssHref="">
      <div className="dsh-embed-shell dsh-wb-shell" data-theme={state.theme}>
        <div ref={stageRef} className="dsh-wb-stage">
          <div className="dsh-wb-tools" role="toolbar" aria-label="白板工具">
            <span className="dsh-wb-name"><span>白板 / </span>{state.artifactId}</span>
            <select aria-label="切换页面" value={activePage.id} onChange={(event) => {
              flushRef.current();
              if (event.target.value === '+') {
                postToParent({
                  source: 'dsh-craft-embed', type: 'WHITEBOARD_ADD_PAGE',
                  pageId: `p-${crypto.randomUUID().slice(0, 8)}`, name: `画布 ${pages.length + 1}`,
                });
              } else {
                postToParent({ source: 'dsh-craft-embed', type: 'WHITEBOARD_SELECT_PAGE', pageId: event.target.value });
              }
            }}>
              {pages.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              <option value="+">＋ 新建页面</option>
            </select>
            <span className="dsh-wb-separator" />
            {tools.map(([id, Icon, label]) => (
              <button type="button" key={id} title={label} aria-label={label}
                aria-pressed={!state.pinMode && id === tool} onClick={() => chooseTool(id)}><Icon size={17} /></button>
            ))}
            <span className="dsh-wb-separator" />
            <button type="button" title="评论 (C)" aria-label="评论 (C)" aria-pressed={state.pinMode} onClick={togglePin}>
              <MessageSquarePlus size={17} />
            </button>
          </div>
          <div className="dsh-wb-utilities">
            <button type="button" aria-label="缩放" aria-expanded={zoomOpen}
              onClick={() => setZoomOpen(!zoomOpen)}>{Math.round(viewport.zoom * 100)}%</button>
            <span className="dsh-wb-separator" />
            <button type="button" aria-label="查看评论" onClick={() =>
              postToParent({ source: 'dsh-craft-embed', type: 'WHITEBOARD_TOGGLE_COMMENTS' })}>
              <MessageSquare size={14} /> {state.comments.filter((comment) => comment.status === 'open').length}
            </button>
            {zoomOpen && <div className="dsh-wb-zoom-menu">
              <button type="button" onClick={() => zoomBy(1.25)}>放大</button>
              <button type="button" onClick={() => zoomBy(0.8)}>缩小</button>
              <button type="button" onClick={() => { fit(); setZoomOpen(false); }}>适应画布</button>
              <button type="button" onClick={handleExportExcalidraw}>导出 Excalidraw</button>
              <button type="button" onClick={() => void handleExportSvg()}>导出 SVG</button>
            </div>}
          </div>
          <WhiteboardEditor
            key={activePage.id}
            store={store}
            theme={state.theme}
            toolbar="none"
            chrome={{
              contextMenu: true,
              mobileDock: true,
              stylePanel: true,
              toolbar: false,
              zoom: false,
            }}
          />

          {!state.pinMode && state.comments.map((comment) => {
            const anchor = comment.anchor;
            if ((comment.status !== 'open' && comment.id !== state.location?.commentId) || anchor.kind !== 'whiteboard_node' || anchor.pageId !== activePage.id) return null;
            const element = elements.find((item) => item.id === anchor.elementId && !item.isDeleted);
            const bounds = element && getElementBounds(element);
            const x = bounds?.[2] ?? anchor.x;
            const y = bounds?.[1] ?? anchor.y;
            if (typeof x !== 'number' || typeof y !== 'number') return null;
            const [left, top] = sceneToScreen([x, y], viewport);
            return (
              <button
                key={comment.id}
                type="button"
                className="dsh-wb-comment-pin"
                data-located={comment.id === state.location?.commentId}
                style={{ left, top }}
                aria-label={`批注：${comment.body}`}
                onClick={() => postToParent({ source: 'dsh-craft-embed', type: 'OPEN_COMMENT', commentId: comment.id })}
              >
                <MessageSquare size={13} />
              </button>
            );
          })}

          {state.pinMode && (
            <div
              className="dsh-wb-pin-overlay"
              title="点击画布位置添加批注"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const point = screenToScene([e.clientX - rect.left, e.clientY - rect.top], viewport);
                const element = [...elements].reverse().find(
                  (item) => !item.isDeleted && hitTestElement(item, point, 6 / viewport.zoom),
                );
                postToParent({
                  source: 'dsh-craft-embed',
                  type: 'REQUEST_COMMENT',
                  anchor: {
                    kind: 'whiteboard_node',
                    pageId: activePage.id,
                    elementId: element?.id,
                    revs: element ? { [element.id]: element.version } : {},
                    x: point[0],
                    y: point[1],
                  },
                });
              }}
            />
          )}
        </div>
      </div>
    </WhiteboardConfigProvider>
  );
};
