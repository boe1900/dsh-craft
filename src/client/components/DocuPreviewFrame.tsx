import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CRAFT_DOCUMD_VIEWER_PATH,
  CRAFT_DOCUMENT_ASSET_PATH,
} from '../../shared/protocol.js';
import type { Artifact, DocumentPayload } from '../../shared/schema.js';
import { IconDownload, IconExpand, IconGrid } from './CraftIcons.js';

interface DocuPreviewFrameProps {
  artifact: Artifact;
  payload: DocumentPayload;
  frameRef: { current: HTMLIFrameElement | null };
}

interface ViewerMessage {
  source?: string;
  type?: string;
  message?: string;
  artifactId?: string;
  format?: string;
  filename?: string;
  mimeType?: string;
  base64?: string;
  anchor?: string;
  phase?: string;
  headings?: ViewerHeading[];
  zoom?: number;
}

interface ViewerHeading {
  id: string;
  text: string;
  level: number;
}

function headingText(raw: string): string {
  return String(raw || '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]*>/g, '')
    .replace(/[\\`*_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function headingSlug(text: string): string {
  const slug = String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return slug || 'section';
}

function collectMarkdownHeadings(markdown: string): ViewerHeading[] {
  const lines = String(markdown || '').split(/\r?\n/);
  const headings: ViewerHeading[] = [];
  const used = new Set<string>();
  let inFence = false;
  let inFrontmatter = lines[0]?.trim() === '---';
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (inFrontmatter) {
      if (index > 0 && line.trim() === '---') inFrontmatter = false;
      continue;
    }
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const match = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (!match) continue;
    const text = headingText(match[2]);
    if (!text) continue;
    const baseId = headingSlug(text);
    let id = baseId;
    let suffix = 1;
    while (used.has(id)) id = `${baseId}-${suffix++}`;
    used.add(id);
    headings.push({ id, text, level: match[1].length });
  }
  return headings;
}

function targetOrigin(): string {
  return typeof window === 'undefined' ? '*' : window.location.origin;
}

function buildViewerState(artifact: Artifact, payload: DocumentPayload): Record<string, unknown> {
  const id = encodeURIComponent(artifact.id);
  const base = `${CRAFT_DOCUMENT_ASSET_PATH}/${id}/`;
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  return {
    artifactId: artifact.id,
    rev: artifact.rev,
    title: artifact.title || artifact.id,
    markdown: payload.markdown,
    filename: 'document.md',
    theme: 'default',
    documentBaseUrl: `${origin}${base}`,
    fileReadUrl: `${origin}${CRAFT_DOCUMENT_ASSET_PATH}/${id}/__file`,
    resourceBaseUrl: `${origin}${CRAFT_DOCUMD_VIEWER_PATH}/`,
  };
}

function downloadBase64File(filename: string, base64: string, mimeType: string): void {
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  const url = URL.createObjectURL(new Blob([bytes], { type: mimeType || 'application/octet-stream' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename || 'document';
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export const DocuPreviewFrame: React.FC<DocuPreviewFrameProps> = ({
  artifact,
  payload,
  frameRef,
}) => {
  const [ready, setReady] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [renderWarning, setRenderWarning] = useState<string | null>(null);
  const [rendering, setRendering] = useState(true);
  const [tocOpen, setTocOpen] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [activeHeadingId, setActiveHeadingId] = useState<string>();
  const [fullLayout, setFullLayout] = useState(false);
  const [sourceMode, setSourceMode] = useState(false);
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [downloadMenuStyle, setDownloadMenuStyle] = useState<React.CSSProperties>();
  const [exporting, setExporting] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const localFrameRef = useRef<HTMLIFrameElement | null>(null);
  const latestStateRef = useRef<Record<string, unknown>>(buildViewerState(artifact, payload));
  const lastArtifactIdRef = useRef<string | null>(null);
  const lastPostedStateRef = useRef<Record<string, unknown> | null>(null);
  const shellRef = useRef<HTMLDivElement | null>(null);
  const downloadButtonRef = useRef<HTMLButtonElement | null>(null);
  const [narrow, setNarrow] = useState(false);
  const markdownHeadings = useMemo(
    () => collectMarkdownHeadings(payload.markdown),
    [payload.markdown],
  );
  const [headings, setHeadings] = useState<ViewerHeading[]>(markdownHeadings);

  const attachFrame = useCallback((frame: HTMLIFrameElement | null) => {
    localFrameRef.current = frame;
    frameRef.current = frame;
  }, [frameRef]);

  const state = useMemo(() => buildViewerState(artifact, payload), [artifact.id, artifact.rev, artifact.title, payload.markdown]);
  latestStateRef.current = state;

  useEffect(() => {
    lastArtifactIdRef.current = null;
    lastPostedStateRef.current = null;
    setRendering(true);
    setRenderWarning(null);
    setHeadings(markdownHeadings);
    setActiveHeadingId(undefined);
    setZoom(1);
    setFullLayout(false);
    setSourceMode(false);
    setDownloadOpen(false);
    setExporting(null);
    setExportError(null);
    if (ready) {
      const frame = frameRef.current ?? localFrameRef.current;
      frame?.contentWindow?.postMessage(
        { source: 'dsh-craft-parent', type: 'OPEN_DOCUMENT', state },
        targetOrigin(),
      );
      lastPostedStateRef.current = state;
      lastArtifactIdRef.current = artifact.id;
    }
  }, [artifact.id, markdownHeadings]);

  useEffect(() => {
    const onMessage = (event: MessageEvent<ViewerMessage>) => {
      const frame = frameRef.current ?? localFrameRef.current;
      if (!frame?.contentWindow || event.source !== frame.contentWindow) return;
      const message = event.data;
      if (!message || message.source !== 'dsh-craft-documd') return;
      if (message.type === 'READY') {
        setReady(true);
        setRenderError(null);
        setRendering(true);
        const type = lastArtifactIdRef.current === artifact.id ? 'UPDATE_CONTENT' : 'OPEN_DOCUMENT';
        frame.contentWindow.postMessage(
          { source: 'dsh-craft-parent', type, state: latestStateRef.current },
          targetOrigin(),
        );
        lastPostedStateRef.current = latestStateRef.current;
        lastArtifactIdRef.current = artifact.id;
        return;
      }
      if (message.type === 'RENDERING') {
        setRendering(true);
        setRenderWarning(null);
        return;
      }
      if (message.type === 'RENDER_WARNING') {
        setRenderWarning(message.message || '部分异步内容处理较慢，已先显示正文。');
        return;
      }
      if (message.type === 'RENDERED') {
        setRenderError(null);
        setRendering(false);
        if (message.phase !== 'static') setRenderWarning(null);
        return;
      }
      if (message.type === 'HEADINGS') {
        if (message.artifactId && message.artifactId !== artifact.id) return;
        setHeadings(Array.isArray(message.headings) ? message.headings.filter((heading) => (
          Boolean(heading) && typeof heading.id === 'string' && typeof heading.text === 'string' &&
          Number.isInteger(heading.level)
        )) : []);
        return;
      }
      if (message.type === 'ZOOM_CHANGED' && typeof message.zoom === 'number') {
        setZoom(Math.max(0.75, Math.min(1.5, message.zoom)));
        return;
      }
      if (message.type === 'ANCHOR_CHANGED' && typeof message.anchor === 'string') {
        setActiveHeadingId(message.anchor.replace(/^#/, ''));
        return;
      }
      if (message.type === 'EXPORT_RESULT') {
        setExporting(null);
        setDownloadOpen(false);
        if (message.base64) {
          downloadBase64File(
            message.filename || `document.${message.format || 'bin'}`,
            message.base64,
            message.mimeType || 'application/octet-stream',
          );
        }
        return;
      }
      if (message.type === 'EXPORT_PRINT_READY') {
        setExporting(null);
        setDownloadOpen(false);
        return;
      }
      if (message.type === 'EXPORT_ERROR') {
        setExporting(null);
        setExportError(message.message || '导出失败');
        return;
      }
      if (message.type === 'RENDER_ERROR') {
        setRendering(false);
        setRenderError(message.message || 'docu.md Viewer 无法渲染此 Markdown。');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [artifact.id, frameRef]);

  useEffect(() => {
    if (!ready) return;
    if (lastPostedStateRef.current === state) return;
    setRenderError(null);
    setRendering(true);
    const frame = frameRef.current ?? localFrameRef.current;
    frame?.contentWindow?.postMessage(
      { source: 'dsh-craft-parent', type: 'UPDATE_CONTENT', state },
      targetOrigin(),
    );
    lastPostedStateRef.current = state;
  }, [artifact.rev, artifact.title, payload.markdown, ready, state, frameRef]);

  useEffect(() => {
    const node = shellRef.current;
    if (!node || typeof ResizeObserver === 'undefined') return;
    const update = () => setNarrow(node.getBoundingClientRect().width < 760);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (narrow) setTocOpen(false);
  }, [narrow]);

  useEffect(() => {
    if (!downloadOpen) return;
    const updateDownloadMenuPosition = () => {
      const button = downloadButtonRef.current;
      if (!button) return;
      const rect = button.getBoundingClientRect();
      const right = Math.max(8, window.innerWidth - rect.right);
      const menuHeightEstimate = 210;
      if (rect.bottom + 7 + menuHeightEstimate > window.innerHeight && rect.top > menuHeightEstimate) {
        setDownloadMenuStyle({
          position: 'fixed',
          right,
          top: 'auto',
          bottom: Math.max(8, window.innerHeight - rect.top + 7),
        });
      } else {
        setDownloadMenuStyle({
          position: 'fixed',
          right,
          top: rect.bottom + 7,
        });
      }
    };
    updateDownloadMenuPosition();
    window.addEventListener('resize', updateDownloadMenuPosition);
    window.addEventListener('scroll', updateDownloadMenuPosition, true);
    return () => {
      window.removeEventListener('resize', updateDownloadMenuPosition);
      window.removeEventListener('scroll', updateDownloadMenuPosition, true);
    };
  }, [downloadOpen]);

  const postToViewer = useCallback((message: Record<string, unknown>) => {
    const frame = frameRef.current ?? localFrameRef.current;
    frame?.contentWindow?.postMessage(
      { source: 'dsh-craft-parent', ...message },
      targetOrigin(),
    );
  }, [frameRef]);

  const changeZoom = (delta: number) => {
    postToViewer({ type: 'SET_ZOOM', zoom: Math.max(0.75, Math.min(1.5, zoom + delta)) });
  };

  const requestExport = (format: 'docx' | 'epub' | 'html' | 'pdf') => {
    setExportError(null);
    setExporting(format);
    setDownloadOpen(false);
    if (sourceMode) {
      setSourceMode(false);
      postToViewer({ type: 'SET_SOURCE_MODE', enabled: false });
    }
    postToViewer({ type: 'EXPORT_DOCUMENT', format, state: latestStateRef.current });
  };

  const toggleFullLayout = () => {
    const next = !fullLayout;
    setFullLayout(next);
    postToViewer({ type: 'SET_LAYOUT', full: next });
  };

  const toggleSourceMode = () => {
    const next = !sourceMode;
    setSourceMode(next);
    postToViewer({ type: 'SET_SOURCE_MODE', enabled: next });
  };

  const scrollToHeading = (heading: ViewerHeading) => {
    setActiveHeadingId(heading.id);
    postToViewer({ type: 'SCROLL_TO_ANCHOR', anchor: heading.id });
  };

  const markdownDownloadUrl = `${CRAFT_DOCUMENT_ASSET_PATH}/${encodeURIComponent(artifact.id)}/document.md`;

  return (
    <div ref={shellRef} className="adk-doc-viewer-shell" data-narrow={narrow ? 'true' : 'false'} data-full-layout={fullLayout ? 'true' : 'false'}>
      <div className="adk-doc-viewer-toolbar">
        <div className="adk-doc-viewer-toolbar-group">
          <button
            type="button"
            className="adk-doc-viewer-toolbar-btn"
            aria-label={tocOpen ? '隐藏目录' : '显示目录'}
            title={tocOpen ? '隐藏目录' : '显示目录'}
            onClick={() => setTocOpen((open) => !open)}
          >
            <IconGrid size={15} />
          </button>
          <span className="adk-doc-viewer-filename">document.md</span>
        </div>
        <div className="adk-doc-viewer-zoom" aria-label="文档缩放">
          <button type="button" className="adk-doc-viewer-toolbar-btn" onClick={() => changeZoom(-0.1)} title="缩小">−</button>
          <span>{Math.round(zoom * 100)}%</span>
          <button type="button" className="adk-doc-viewer-toolbar-btn" onClick={() => changeZoom(0.1)} title="放大">＋</button>
          <button
            type="button"
            className="adk-doc-viewer-toolbar-btn"
            data-active={fullLayout ? 'true' : 'false'}
            aria-label="满屏布局"
            aria-pressed={fullLayout}
            title="满屏布局"
            onClick={toggleFullLayout}
          >
            <IconExpand size={15} />
          </button>
          <button
            type="button"
            className="adk-doc-viewer-toolbar-btn adk-doc-viewer-source-btn"
            data-active={sourceMode ? 'true' : 'false'}
            aria-label="Source Mode"
            aria-pressed={sourceMode}
            title="Source Mode"
            onClick={toggleSourceMode}
          >
            &lt;&gt;
          </button>
        </div>
        <div className="adk-doc-viewer-toolbar-group">
          <div className="adk-doc-viewer-download-wrap">
            <button
              ref={downloadButtonRef}
              type="button"
              className="adk-doc-viewer-toolbar-btn adk-doc-viewer-download"
              title="下载"
              aria-label="下载"
              aria-expanded={downloadOpen}
              aria-busy={Boolean(exporting)}
              onClick={() => setDownloadOpen((open) => !open)}
            >
              <IconDownload size={15} />
            </button>
            {downloadOpen && (
              <div className="adk-doc-viewer-download-menu" role="menu" style={downloadMenuStyle}>
                <button type="button" role="menuitem" disabled={Boolean(exporting)} onClick={() => requestExport('docx')}>导出为 DOCX</button>
                <button type="button" role="menuitem" disabled={Boolean(exporting)} onClick={() => requestExport('epub')}>导出为 EPUB</button>
                <button type="button" role="menuitem" disabled={Boolean(exporting)} onClick={() => requestExport('html')}>导出为 HTML</button>
                <button type="button" role="menuitem" disabled={Boolean(exporting)} onClick={() => requestExport('pdf')}>打印为 PDF</button>
                <hr />
                <a href={markdownDownloadUrl} download="document.md" role="menuitem" onClick={() => setDownloadOpen(false)}>保存文件</a>
              </div>
            )}
          </div>
          {exporting && <span className="adk-doc-viewer-export-status">导出中…</span>}
          {exportError && <span className="adk-doc-viewer-export-status adk-doc-viewer-export-error" title={exportError}>导出失败</span>}
        </div>
      </div>
      <div className="adk-doc-viewer-layout">
        {tocOpen && (
          <aside className={`adk-doc-viewer-toc${narrow ? ' adk-doc-viewer-toc-overlay' : ''}`} aria-label="文档目录">
            <div className="adk-doc-viewer-toc-title">{artifact.title || 'document.md'}</div>
            <div className="adk-doc-viewer-toc-label">目录</div>
            <nav>
              {headings.length === 0 ? (
                <div className="adk-doc-viewer-toc-empty">正在生成目录…</div>
              ) : headings.map((heading) => (
                <button
                  type="button"
                  key={heading.id}
                  className="adk-doc-viewer-toc-item"
                  data-active={activeHeadingId === heading.id ? 'true' : 'false'}
                  style={{ paddingLeft: Math.max(12, 12 + (heading.level - 1) * 12) }}
                  onClick={() => scrollToHeading(heading)}
                  title={heading.text}
                >
                  {heading.text}
                </button>
              ))}
            </nav>
          </aside>
        )}
        <div className="adk-doc-viewer-frame-wrap">
          {rendering && <div className="adk-doc-viewer-rendering" role="status">正在渲染正文…</div>}
          {renderWarning && <div className="adk-doc-viewer-render-warning" role="status">{renderWarning}</div>}
          {renderError && (
            <div className="adk-doc-viewer-error" role="status">
              Markdown 预览失败：{renderError}
            </div>
          )}
          <iframe
            ref={attachFrame}
            title={artifact.title || 'Markdown preview'}
            src={`${CRAFT_DOCUMD_VIEWER_PATH}/viewer.html`}
            sandbox="allow-scripts allow-same-origin allow-forms allow-modals"
          />
        </div>
      </div>
    </div>
  );
};
