import React, { useEffect, useMemo, useRef } from 'react';
import {
  convertSkeletons,
  createWhiteboardStore,
  exportToSvg,
  getElementBounds,
  hitTestElement,
  sceneToScreen,
  screenToScene,
  useStore,
  type ExcalidrawElement,
  type SkeletonElement,
  WhiteboardEditor,
} from '@haklex/rich-ext-whiteboard/editor';
import { WhiteboardConfigProvider } from '@haklex/rich-ext-whiteboard';
import { Download, MessageSquare, Plus } from 'lucide-react';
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
    () => createWhiteboardStore(normalizedActiveScene, { sync: false }),
    // Re-create store cleanly when active artifact or page switches.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.artifactId, activePage.id],
  );
  const viewport = useStore(store, (s) => s.viewport);
  const elements = useStore(store, (s) => s.elements);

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
    const unsubscribe = store.subscribe(() => {
      if (store.isTransient()) return;
      const current = store.getState();
      if (current.elements === saved.elements && current.files === saved.files) return;
      saved = current;
      if (applyingRemoteRef.current) return;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        saveTimerRef.current = null;
        const scene = store.getScene() as Record<string, unknown>;
        const nextJson = JSON.stringify(scene);
        if (nextJson === lastRemoteSceneRef.current.json) return;
        lastRemoteSceneRef.current = { store, json: nextJson };
        postToParent({
          source: 'dsh-craft-embed',
          type: 'WHITEBOARD_SCENE_UPDATE',
          pageId: activePage.id,
          scene,
        });
      }, 360);
    });
    return () => {
      unsubscribe();
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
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
        <div className="dsh-embed-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <div className="dsh-seg">
              {pages.map((pg) => (
                <button
                  key={pg.id}
                  type="button"
                  className="dsh-seg-btn"
                  data-active={pg.id === activePage.id}
                  onClick={() =>
                    postToParent({
                      source: 'dsh-craft-embed',
                      type: 'WHITEBOARD_SELECT_PAGE',
                      pageId: pg.id,
                    })
                  }
                >
                  {pg.name}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="dsh-btn"
              onClick={() =>
                postToParent({
                  source: 'dsh-craft-embed',
                  type: 'WHITEBOARD_ADD_PAGE',
                  pageId: `page-${pages.length + 1}`,
                  name: `画布 ${pages.length + 1}`,
                })
              }
            >
              <Plus size={12} />
              新页
            </button>
          </div>

          <div className="dsh-embed-actions">
            <button type="button" className="dsh-btn" onClick={handleExportExcalidraw}>
              <Download size={12} />
              .excalidraw
            </button>
            <button type="button" className="dsh-btn" onClick={() => void handleExportSvg()}>
              <Download size={12} />
              SVG
            </button>
            <button
              type="button"
              className={`dsh-btn ${state.pinMode ? 'dsh-btn-primary' : ''}`}
              title="点击画布元素或空白处添加批注"
              onClick={() =>
                postToParent({ source: 'dsh-craft-embed', type: 'WHITEBOARD_TOGGLE_PIN' })
              }
            >
              <MessageSquare size={12} />
              {state.pinMode ? '退出批注' : '批注'}
            </button>
          </div>
        </div>

        <div className="dsh-wb-stage">
          <WhiteboardEditor
            key={activePage.id}
            store={store}
            theme={state.theme}
            toolbar="inline"
            initialFit
            chrome={{
              contextMenu: true,
              mobileDock: true,
              stylePanel: true,
              toolbar: true,
              zoom: true,
            }}
          />

          {!state.pinMode && state.comments.map((comment) => {
            const anchor = comment.anchor;
            if (comment.status !== 'open' || anchor.kind !== 'whiteboard_node' || anchor.pageId !== activePage.id) return null;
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
