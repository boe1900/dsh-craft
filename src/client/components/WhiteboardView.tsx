import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { UserEditOperation } from '../../shared/protocol.js';
import type {
  Artifact,
  CommentAnchor,
  WhiteboardPage,
  WhiteboardPayload,
} from '../../shared/schema.js';
import { IconClose, IconDownload, IconPin } from './CraftIcons.js';
import {
  computeExcalidrawBounds,
  ExcalidrawSvgLayers,
  extractExcalidrawElements,
  type ExcalidrawElementLike,
} from './ExcalidrawSvg.js';

interface WhiteboardViewProps {
  artifact: Artifact;
  payload: WhiteboardPayload;
  pinMode: boolean;
  onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
  onRequestComment: (anchor: CommentAnchor) => void;
}

type ToolKind = 'select' | 'hand' | 'rectangle' | 'ellipse' | 'diamond' | 'arrow' | 'frame' | 'text';

const SWATCHES: Array<{ label: string; stroke: string; fill: string }> = [
  { label: 'Teal', stroke: '#0f766e', fill: '#ccfbf1' },
  { label: 'Sky', stroke: '#0369a1', fill: '#e0f2fe' },
  { label: 'Amber', stroke: '#b45309', fill: '#fef3c7' },
  { label: 'Rose', stroke: '#b91c1c', fill: '#fee2e2' },
  { label: 'Slate', stroke: '#334155', fill: '#f1f5f9' },
];

export const WhiteboardView: React.FC<WhiteboardViewProps> = ({
  artifact,
  payload,
  pinMode,
  onCommitEdit,
  onRequestComment,
}) => {
  const pages: WhiteboardPage[] = useMemo(() => {
    if (payload.pages.length > 0) return payload.pages;
    return [
      {
        id: 'main',
        name: '主画布',
        scene: payload.scene ?? { type: 'excalidraw', version: 2, elements: [] },
      },
    ];
  }, [payload.pages, payload.scene]);

  const activePage =
    pages.find((p) => p.id === payload.activePageId) ?? pages[0]!;

  const serverElements = useMemo(
    () => extractExcalidrawElements(activePage.scene),
    [activePage.scene],
  );

  const [localElements, setLocalElements] = useState<ExcalidrawElementLike[]>(serverElements);
  useEffect(() => {
    setLocalElements(serverElements);
  }, [activePage.id, serverElements]);

  const [tool, setTool] = useState<ToolKind>('select');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [swatchIdx, setSwatchIdx] = useState(0);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [draftLabel, setDraftLabel] = useState('');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [toast, setToast] = useState<string | null>(null);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const interactionRef = useRef<
    | { kind: 'pan'; startX: number; startY: number; origPanX: number; origPanY: number }
    | {
        kind: 'move';
        elId: string;
        boundTextIds: string[];
        startX: number;
        startY: number;
        origPositions: Map<string, { x: number; y: number }>;
      }
    | { kind: 'draw'; shapeType: ToolKind; elId: string; startX: number; startY: number }
    | null
  >(null);

  const baseBounds = useMemo(
    () => computeExcalidrawBounds(localElements),
    [localElements],
  );

  const viewBox = useMemo(() => {
    const w = baseBounds.vbW / zoom;
    const h = baseBounds.vbH / zoom;
    const cx = baseBounds.vbX + baseBounds.vbW / 2 - pan.x;
    const cy = baseBounds.vbY + baseBounds.vbH / 2 - pan.y;
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  }, [baseBounds, zoom, pan]);

  const clientToScene = (clientX: number, clientY: number): { x: number; y: number } => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: 0, y: 0 };
    return {
      x: viewBox.x + ((clientX - rect.left) / rect.width) * viewBox.w,
      y: viewBox.y + ((clientY - rect.top) / rect.height) * viewBox.h,
    };
  };

  const persistElements = async (nextEls: ExcalidrawElementLike[]) => {
    const baseScene = (activePage.scene ?? { type: 'excalidraw', version: 2 }) as Record<
      string,
      unknown
    >;
    await onCommitEdit({
      kind: 'whiteboard_scene_update',
      pageId: activePage.id,
      scene: {
        ...baseScene,
        type: 'excalidraw',
        version: 2,
        elements: nextEls,
      },
    });
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    const next = localElements.filter(
      (e) => e.id !== selectedId && e.containerId !== selectedId,
    );
    setLocalElements(next);
    setSelectedId(null);
    void persistElements(next);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (editingTextId) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault();
        deleteSelected();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const startLabelEdit = (el: ExcalidrawElementLike) => {
    if (el.type === 'text') {
      setEditingTextId(el.id);
      setDraftLabel(el.text ?? '');
      return;
    }
    const existingText = localElements.find(
      (t) => t.type === 'text' && t.containerId === el.id,
    );
    setSelectedId(el.id);
    setEditingTextId(el.id);
    setDraftLabel(existingText?.text ?? el.name ?? '');
  };

  const commitLabelEdit = () => {
    if (!editingTextId) return;
    const target = localElements.find((e) => e.id === editingTextId);
    const val = draftLabel.trim();
    setEditingTextId(null);
    if (!target) return;

    let next = [...localElements];
    if (target.type === 'text') {
      next = next.map((e) => (e.id === target.id ? { ...e, text: val || 'Text' } : e));
    } else if (target.type === 'frame') {
      next = next.map((e) => (e.id === target.id ? { ...e, name: val || 'Frame' } : e));
    } else {
      const bound = next.find((e) => e.type === 'text' && e.containerId === target.id);
      if (bound) {
        next = next.map((e) => (e.id === bound.id ? { ...e, text: val } : e));
      } else if (val) {
        next.push({
          id: `txt_${Date.now().toString(36)}`,
          type: 'text',
          x: target.x + 12,
          y: target.y + ((target.height ?? 60) / 2 - 12),
          width: Math.max(40, (target.width ?? 140) - 24),
          height: 24,
          strokeColor: target.strokeColor ?? '#1e1e1e',
          fontSize: 16,
          containerId: target.id,
          text: val,
        });
      }
    }
    setLocalElements(next);
    void persistElements(next);
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    const pt = clientToScene(e.clientX, e.clientY);

    if (pinMode) {
      onRequestComment({
        kind: 'whiteboard_node',
        pageId: activePage.id,
        x: Math.round(pt.x),
        y: Math.round(pt.y),
        quote: `${activePage.name} (${Math.round(pt.x)}, ${Math.round(pt.y)})`,
      });
      return;
    }

    if (tool === 'hand' || e.button === 1) {
      interactionRef.current = {
        kind: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      };
      return;
    }

    if (tool === 'select') {
      setSelectedId(null);
      return;
    }

    if (tool === 'text') {
      const id = `txt_${Date.now().toString(36)}`;
      const swatch = SWATCHES[swatchIdx]!;
      const el: ExcalidrawElementLike = {
        id,
        type: 'text',
        x: Math.round(pt.x),
        y: Math.round(pt.y),
        width: 140,
        height: 28,
        strokeColor: swatch.stroke,
        fontSize: 18,
        text: '新建文本',
      };
      const next = [...localElements, el];
      setLocalElements(next);
      setSelectedId(id);
      setEditingTextId(id);
      setDraftLabel('新建文本');
      setTool('select');
      void persistElements(next);
      return;
    }

    const id = `wb_${Date.now().toString(36)}`;
    const swatch = SWATCHES[swatchIdx]!;
    const newEl: ExcalidrawElementLike =
      tool === 'arrow'
        ? {
            id,
            type: 'arrow',
            x: Math.round(pt.x),
            y: Math.round(pt.y),
            width: 0,
            height: 0,
            strokeColor: swatch.stroke,
            strokeWidth: 2,
            points: [
              [0, 0],
              [1, 0],
            ],
            endArrowhead: 'arrow',
          }
        : {
            id,
            type: tool,
            x: Math.round(pt.x),
            y: Math.round(pt.y),
            width: 10,
            height: 10,
            strokeColor: swatch.stroke,
            backgroundColor: tool === 'frame' ? 'transparent' : swatch.fill,
            strokeWidth: 2,
            ...(tool === 'frame' ? { name: 'New Frame' } : {}),
          };

    setLocalElements((prev) => [...prev, newEl]);
    setSelectedId(id);
    interactionRef.current = {
      kind: 'draw',
      shapeType: tool,
      elId: id,
      startX: pt.x,
      startY: pt.y,
    };
  };

  const handleElementMouseDown = (e: React.MouseEvent, el: ExcalidrawElementLike) => {
    e.stopPropagation();
    const pt = clientToScene(e.clientX, e.clientY);

    if (pinMode) {
      const boundText = localElements.find(
        (t) => t.type === 'text' && t.containerId === el.id,
      );
      onRequestComment({
        kind: 'whiteboard_node',
        pageId: activePage.id,
        elementId: el.id,
        x: Math.round(el.x),
        y: Math.round(el.y),
        quote: boundText?.text ?? el.text ?? el.name ?? el.id,
      });
      return;
    }

    if (tool !== 'select') return;
    setSelectedId(el.id);

    const boundTextIds = localElements
      .filter((t) => t.type === 'text' && t.containerId === el.id)
      .map((t) => t.id);
    const origPositions = new Map<string, { x: number; y: number }>();
    origPositions.set(el.id, { x: el.x, y: el.y });
    for (const bid of boundTextIds) {
      const b = localElements.find((t) => t.id === bid);
      if (b) origPositions.set(bid, { x: b.x, y: b.y });
    }

    interactionRef.current = {
      kind: 'move',
      elId: el.id,
      boundTextIds,
      startX: pt.x,
      startY: pt.y,
      origPositions,
    };
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const act = interactionRef.current;
    if (!act) return;

    if (act.kind === 'pan') {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const dx = ((e.clientX - act.startX) / rect.width) * viewBox.w;
      const dy = ((e.clientY - act.startY) / rect.height) * viewBox.h;
      setPan({ x: act.origPanX + dx, y: act.origPanY + dy });
      return;
    }

    const pt = clientToScene(e.clientX, e.clientY);

    if (act.kind === 'move') {
      const dx = Math.round(pt.x - act.startX);
      const dy = Math.round(pt.y - act.startY);
      setLocalElements((prev) =>
        prev.map((item) => {
          const orig = act.origPositions.get(item.id);
          if (!orig) return item;
          return { ...item, x: orig.x + dx, y: orig.y + dy };
        }),
      );
      return;
    }

    if (act.kind === 'draw') {
      const dx = pt.x - act.startX;
      const dy = pt.y - act.startY;
      setLocalElements((prev) =>
        prev.map((item) => {
          if (item.id !== act.elId) return item;
          if (act.shapeType === 'arrow') {
            return {
              ...item,
              width: Math.abs(Math.round(dx)),
              height: Math.abs(Math.round(dy)),
              points: [
                [0, 0],
                [Math.round(dx), Math.round(dy)],
              ],
            };
          }
          return {
            ...item,
            x: Math.round(Math.min(act.startX, pt.x)),
            y: Math.round(Math.min(act.startY, pt.y)),
            width: Math.max(20, Math.round(Math.abs(dx))),
            height: Math.max(20, Math.round(Math.abs(dy))),
          };
        }),
      );
    }
  };

  const handleCanvasMouseUp = () => {
    const act = interactionRef.current;
    interactionRef.current = null;
    if (!act) return;
    if (act.kind === 'move' || act.kind === 'draw') {
      if (act.kind === 'draw') setTool('select');
      void persistElements(localElements);
    }
  };

  const handleImportFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    try {
      const importedPages: Array<{ id: string; name: string; scene: Record<string, unknown> }> = [];
      for (const f of files) {
        const scene = JSON.parse(await f.text()) as Record<string, unknown>;
        const id = f.name
          .replace(/\.excalidraw$/i, '')
          .replace(/[^a-zA-Z0-9_-]/g, '-');
        importedPages.push({
          id: id === 'scene' ? 'main' : id,
          name: id === 'scene' ? '主画布' : id,
          scene,
        });
      }
      await onCommitEdit({ kind: 'whiteboard_import_files', pages: importedPages });
      setPan({ x: 0, y: 0 });
      setZoom(1);
      setToast(`已导入 ${importedPages.length} 页白板`);
      setTimeout(() => setToast(null), 2400);
    } catch (err) {
      setToast(err instanceof Error ? err.message : String(err));
    }
  };

  const exportCurrentExcalidraw = () => {
    const blob = new Blob(
      [JSON.stringify({ type: 'excalidraw', version: 2, elements: localElements }, null, 2)],
      { type: 'application/json' },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${artifact.id}-${activePage.id}.excalidraw`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openPageComments = artifact.comments.filter(
    (c) =>
      c.status === 'open' &&
      c.anchor.kind === 'whiteboard_node' &&
      c.anchor.pageId === activePage.id,
  );

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        minHeight: 0,
        position: 'relative',
        background: 'var(--adk-canvas)',
      }}
    >
      <div className="adk-slides-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <div className="adk-seg">
            {pages.map((pg) => (
              <button
                key={pg.id}
                type="button"
                className="adk-seg-btn"
                data-active={pg.id === activePage.id}
                onClick={() => {
                  setSelectedId(null);
                  setPan({ x: 0, y: 0 });
                  setZoom(1);
                  void onCommitEdit({ kind: 'whiteboard_select_page', pageId: pg.id });
                }}
              >
                {pg.name}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="adk-btn adk-btn-ghost adk-btn-sm"
            onClick={() =>
              void onCommitEdit({
                kind: 'whiteboard_add_page',
                pageId: `page-${pages.length + 1}`,
                name: `画布 ${pages.length + 1}`,
              })
            }
          >
            + 新页
          </button>
          {toast && <span className="adk-badge adk-badge-accent">{toast}</span>}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <div className="adk-seg adk-tabular">
            <button
              type="button"
              className="adk-seg-btn"
              onClick={() => setZoom((z) => Math.max(0.3, Number((z - 0.15).toFixed(2))))}
            >
              −
            </button>
            <button
              type="button"
              className="adk-seg-btn"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              className="adk-seg-btn"
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))))}
            >
              +
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".excalidraw,.json,application/json"
            style={{ display: 'none' }}
            onChange={(e) => void handleImportFiles(e)}
          />
          <button
            type="button"
            className="adk-btn adk-btn-sm"
            onClick={() => fileInputRef.current?.click()}
          >
            导入 .excalidraw
          </button>
          <button type="button" className="adk-btn adk-btn-sm" onClick={exportCurrentExcalidraw}>
            <IconDownload size={12} />
            导出
          </button>
        </div>
      </div>

      <div
        className="adk-dot-canvas"
        style={{
          flex: 1,
          minHeight: 0,
          position: 'relative',
          overflow: 'hidden',
          cursor: pinMode ? 'crosshair' : tool === 'hand' ? 'grab' : tool === 'select' ? 'default' : 'crosshair',
        }}
      >
        {/* Artideck Floating Top Draw Toolbar */}
        <div
          style={{
            position: 'absolute',
            top: 12,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 15,
          }}
        >
          <div className="adk-floating-dock" style={{ padding: '4px 10px', gap: 6 }}>
            <div className="adk-seg">
              {(
                [
                  ['select', '选择'],
                  ['hand', '抓手'],
                  ['rectangle', '矩形'],
                  ['ellipse', '椭圆'],
                  ['diamond', '菱形'],
                  ['arrow', '箭头'],
                  ['text', '文字'],
                  ['frame', '框选'],
                ] as const
              ).map(([t, label]) => (
                <button
                  key={t}
                  type="button"
                  className="adk-seg-btn"
                  data-active={!pinMode && tool === t}
                  style={{ height: 22, fontSize: 11, padding: '0 7px' }}
                  onClick={() => setTool(t)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              {SWATCHES.map((s, idx) => (
                <button
                  key={s.label}
                  type="button"
                  title={s.label}
                  onClick={() => {
                    setSwatchIdx(idx);
                    if (selectedId) {
                      const next = localElements.map((el) =>
                        el.id === selectedId
                          ? {
                              ...el,
                              strokeColor: s.stroke,
                              backgroundColor: el.type === 'frame' || el.type === 'arrow' ? 'transparent' : s.fill,
                            }
                          : el,
                      );
                      setLocalElements(next);
                      void persistElements(next);
                    }
                  }}
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: '50%',
                    border: idx === swatchIdx ? '2px solid var(--adk-ink)' : '1px solid var(--adk-border-strong)',
                    background: s.fill,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                />
              ))}
            </div>

            {selectedId && (
              <button
                type="button"
                className="adk-btn adk-btn-ghost adk-btn-icon adk-btn-sm"
                title="删除选中图形 (Delete)"
                onClick={deleteSelected}
              >
                <IconClose size={12} />
              </button>
            )}
          </div>
        </div>

        <svg
          ref={svgRef}
          viewBox={`${viewBox.x} ${viewBox.y} ${viewBox.w} ${viewBox.h}`}
          style={{ width: '100%', height: '100%', display: 'block', userSelect: 'none' }}
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              const factor = e.deltaY < 0 ? 1.08 : 0.92;
              setZoom((z) => Math.min(3, Math.max(0.25, Number((z * factor).toFixed(2)))));
            }
          }}
          onMouseDown={handleCanvasMouseDown}
          onMouseMove={handleCanvasMouseMove}
          onMouseUp={handleCanvasMouseUp}
        >
          <ExcalidrawSvgLayers
            elements={localElements}
            selectedId={selectedId}
            markerId={`adk-wb-${activePage.id}`}
            onElementMouseDown={handleElementMouseDown}
            onElementDoubleClick={(_e, el) => startLabelEdit(el)}
          />

          {openPageComments.map((c) => {
            if (c.anchor.kind !== 'whiteboard_node') return null;
            const px = c.anchor.x ?? viewBox.x + 60;
            const py = c.anchor.y ?? viewBox.y + 60;
            return (
              <g key={c.id} transform={`translate(${px}, ${py})`}>
                <circle r={11} fill="var(--adk-accent)" stroke="#ffffff" strokeWidth={2} />
                <text y={4} textAnchor="middle" fontSize={11} fontWeight={700} fill="#ffffff">
                  💬
                </text>
              </g>
            );
          })}
        </svg>

        {editingTextId && (
          <div
            className="adk-floating-dock"
            style={{
              position: 'absolute',
              bottom: 14,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 20,
            }}
          >
            <span style={{ fontSize: 11.5, color: 'var(--adk-muted)' }}>标签文本</span>
            <input
              type="text"
              className="adk-input"
              style={{ width: 220 }}
              autoFocus
              value={draftLabel}
              onChange={(e) => setDraftLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitLabelEdit();
                if (e.key === 'Escape') setEditingTextId(null);
              }}
            />
            <button type="button" className="adk-btn adk-btn-primary adk-btn-sm" onClick={commitLabelEdit}>
              确定
            </button>
          </div>
        )}

        {pinMode && (
          <div
            className="adk-badge adk-badge-accent"
            style={{ position: 'absolute', bottom: 14, left: 14 }}
          >
            <IconPin size={11} />
            批注模式：点击任意节点或画布位置添加批注
          </div>
        )}
      </div>
    </div>
  );
};
