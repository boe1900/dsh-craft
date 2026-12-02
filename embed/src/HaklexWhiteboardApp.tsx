import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  convertSkeletons,
  createWhiteboardStore,
  exportToSvg,
  type ExcalidrawElement,
  type SkeletonElement,
  WhiteboardEditor,
} from '@haklex/rich-ext-whiteboard/editor';
import { WhiteboardConfigProvider } from '@haklex/rich-ext-whiteboard';
import { Download, FileUp, MessageSquare, Plus } from 'lucide-react';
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

  const [notice, setNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRemoteSceneJsonRef = useRef<string>(JSON.stringify(activePage.scene ?? {}));

  useEffect(() => {
    const incomingJson = JSON.stringify(activePage.scene ?? {});
    if (incomingJson === lastRemoteSceneJsonRef.current) return;
    lastRemoteSceneJsonRef.current = incomingJson;
    const rawElements = Array.isArray((normalizedActiveScene as { elements?: unknown[] }).elements)
      ? ((normalizedActiveScene as { elements: ExcalidrawElement[] }).elements)
      : [];
    store.applyRemote({ elements: rawElements });
  }, [activePage.scene, normalizedActiveScene, store]);

  useEffect(() => {
    const unsubscribe = store.subscribe(() => {
      if (store.isTransient()) return;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        const scene = store.getScene() as Record<string, unknown>;
        const nextJson = JSON.stringify(scene);
        if (nextJson === lastRemoteSceneJsonRef.current) return;
        lastRemoteSceneJsonRef.current = nextJson;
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

  const handleImportFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const imported: EmbedWhiteboardPage[] = [];
    for (const f of files) {
      try {
        const parsed = JSON.parse(await f.text()) as Record<string, unknown>;
        const base = f.name.replace(/\.(excalidraw|json)$/i, '') || `page-${imported.length + 1}`;
        imported.push({
          id: base.toLowerCase().replace(/[^a-z0-9_-]/g, '-'),
          name: base,
          scene: parsed,
        });
      } catch (err) {
        setNotice(`导入 ${f.name} 失败: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    if (imported.length > 0) {
      postToParent({
        source: 'dsh-craft-embed',
        type: 'WHITEBOARD_IMPORT_FILES',
        pages: imported,
      });
      setNotice(`已导入 ${imported.length} 页`);
    }
  };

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
            {notice && <span className="dsh-badge">{notice}</span>}
          </div>

          <div className="dsh-embed-actions">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".excalidraw,.json,application/json"
              style={{ display: 'none' }}
              onChange={(e) => void handleImportFiles(e)}
            />
            <button type="button" className="dsh-btn" onClick={() => fileInputRef.current?.click()}>
              <FileUp size={12} />
              导入 .excalidraw
            </button>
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

          {state.pinMode && (
            <div
              className="dsh-wb-pin-overlay"
              title="点击画布位置添加批注"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const selectedIds = Array.from(store.getState().selectedIds);
                postToParent({
                  source: 'dsh-craft-embed',
                  type: 'REQUEST_COMMENT',
                  anchor: {
                    kind: 'whiteboard',
                    pageId: activePage.id,
                    elementId: selectedIds[0],
                    xRatio: Number(((e.clientX - rect.left) / Math.max(rect.width, 1)).toFixed(4)),
                    yRatio: Number(((e.clientY - rect.top) / Math.max(rect.height, 1)).toFixed(4)),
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
