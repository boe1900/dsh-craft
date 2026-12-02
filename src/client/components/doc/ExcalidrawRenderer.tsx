import React, { useMemo, useState } from 'react';
import { IconArrowUpRight, IconComment, IconExpand } from '../CraftIcons.js';
import {
  computeExcalidrawBounds,
  ExcalidrawSvgLayers,
  extractExcalidrawElements,
} from '../ExcalidrawSvg.js';

export const ExcalidrawRenderer: React.FC<{
  scene: Record<string, unknown>;
  frameId?: string;
  title?: string;
  controls?: boolean;
  onOpenFull?: () => void;
  onCommentElement?: (id: string, label: string) => void;
  commentedElementIds?: ReadonlySet<string>;
}> = ({ scene, frameId, title, controls = true, onOpenFull, onCommentElement, commentedElementIds }) => {
  const [commentMode, setCommentMode] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const visible = useMemo(
    () => extractExcalidrawElements(scene, frameId),
    [scene, frameId],
  );
  const { vbX, vbY, vbW, vbH } = useMemo(
    () => computeExcalidrawBounds(visible),
    [visible],
  );

  if (visible.length === 0) {
    return (
      <div className="adk-doc-card" style={{ padding: 14, color: 'var(--adk-muted)', fontSize: 12 }}>
        白板内容为空
      </div>
    );
  }

  return (
    <div className="adk-doc-card" style={{ padding: '12px 14px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--adk-ink-2)' }}>
          {title ?? 'Whiteboard'}
          {frameId && <span className="adk-badge" style={{ marginLeft: 8 }}>{frameId}</span>}
        </span>
        {controls && <div style={{ display: 'flex', gap: 4 }}>
          {onCommentElement && (
            <button
              type="button"
              className="adk-tool-btn"
              title="批注白板元素"
              aria-pressed={commentMode}
              data-active={commentMode}
              onClick={() => setCommentMode((enabled) => !enabled)}
            ><IconComment size={14} /></button>
          )}
          {onOpenFull && (
            <button
              type="button"
              className="adk-btn adk-btn-ghost adk-btn-sm"
              onClick={onOpenFull}
            >
              <IconArrowUpRight size={12} />
              打开白板
            </button>
          )}
          <button
            type="button"
            className="adk-btn adk-btn-ghost adk-btn-sm"
            onClick={() => setExpanded((v) => !v)}
          >
            <IconExpand size={12} />
            {expanded ? '收起高度' : '放大查看'}
          </button>
        </div>}
      </div>
      <div
        style={{
          borderRadius: 8,
          background: '#fafaf9',
          border: '1px solid var(--adk-border)',
          padding: 8,
          overflowX: 'auto',
        }}
      >
        <svg
          viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
          style={{ width: '100%', maxHeight: expanded ? 640 : 320, height: 'auto', display: 'block' }}
        >
          <ExcalidrawSvgLayers
            elements={visible}
            onCommentElement={commentMode ? onCommentElement : undefined}
            commentedElementIds={commentedElementIds}
            markerId={`adk-ex-doc-${frameId ?? 'all'}`}
          />
        </svg>
      </div>
    </div>
  );
};
