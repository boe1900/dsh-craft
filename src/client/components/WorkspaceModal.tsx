import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getDocumentCommentBlockIds } from '../../shared/document-comments.js';
import type { Artifact, CommentAnchor } from '../../shared/schema.js';
import { resolveTweakValues } from '../../shared/tweaks.js';
import type { CraftClientApi } from '../hooks/useArtifactSync.js';
import { useArtifactSync } from '../hooks/useArtifactSync.js';
import { exportDocumentPdf } from '../utils/exportDocumentPdf.js';
import { renderBodyPortal } from '../utils/portal.js';
import {
  IconArrowUpRight,
  IconCheck,
  IconChevronLeft,
  IconClose,
  IconComment,
  IconDownload,
  IconExpand,
  IconSliders,
  KindGlyph,
} from './CraftIcons.js';
import { DocumentView, type DocumentCommentPosition } from './DocumentView.js';
import { DocumentCommentConnector } from './DocumentCommentConnector.js';
import { HtmlBenchView } from './HtmlBenchView.js';
import { PinOverlay } from './PinOverlay.js';
import { SlidesView } from './SlidesView.js';
import { HtmlTweaksPanel, SlideLookPanel } from './TweakPanel.js';
import { PresenterView } from './PresenterView.js';
import { WhiteboardView } from './WhiteboardView.js';

export interface WorkspaceSurfaceProps {
  client: CraftClientApi;
  artifactId: string;
  compact?: boolean;
  standalone?: boolean;
  audienceSlideIndex?: number;
  whiteboardFrameId?: string;
  onClose?: () => void;
  onExpandModal?: () => void;
}

export const WorkspaceSurface: React.FC<WorkspaceSurfaceProps> = ({
  client,
  artifactId: initialArtifactId,
  compact = false,
  standalone = false,
  audienceSlideIndex,
  whiteboardFrameId,
  onClose,
  onExpandModal,
}) => {
  const [activeArtifactId, setActiveArtifactId] = useState(initialArtifactId);
  const [history, setHistory] = useState<string[]>([]);
  const [autoWhiteboards, setAutoWhiteboards] = useState<Record<string, unknown>>({});
  const [linkedWhiteboard, setLinkedWhiteboard] = useState<{ id: string; frameId?: string }>();
  const linkedWhiteboardDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = linkedWhiteboardDialog.current;
    if (linkedWhiteboard && dialog && !dialog.open) dialog.showModal();
  }, [linkedWhiteboard]);

  useEffect(() => {
    setActiveArtifactId(initialArtifactId);
    setHistory([]);
  }, [initialArtifactId]);

  const {
    artifact,
    loading,
    error,
    conflictNotice,
    commitEdit,
    addComment,
    replyComment,
    deleteComment,
    submitFeedback,
    reportDiagnostics,
  } = useArtifactSync(client, activeArtifactId);

  useEffect(() => {
    if (artifact?.payload.kind !== 'document' && artifact?.payload.kind !== 'slides') return;
    let cancelled = false;
    void client
      .listArtifacts({ all: true })
      .then((list) => {
        if (cancelled) return;
        const map: Record<string, unknown> = {};
        for (const item of list) {
          const wb = item.payload;
          if (wb.kind === 'whiteboard') {
            const activePg =
              wb.pages.find((p) => p.id === wb.activePageId) ?? wb.pages[0];
            const scene = activePg?.scene ?? wb.scene;
            if (scene) map[item.id] = scene;
          }
        }
        setAutoWhiteboards(map);
      })
      .catch(() => {
        // Optional cross-artifact whiteboard lookup.
      });
    return () => {
      cancelled = true;
    };
  }, [artifact?.id, artifact?.payload.kind, client]);

  const navigateToArtifact = (nextId: string) => {
    if (nextId === activeArtifactId) return;
    setHistory((prev) => [...prev, activeArtifactId]);
    setActiveArtifactId(nextId);
  };

  const referenceRequest = useRef(0);
  useEffect(() => {
    setLinkedWhiteboard(undefined);
    return () => { referenceRequest.current += 1; };
  }, [activeArtifactId, client]);

  const openDocumentReference = async (ids: string[], kind: Artifact['payload']['kind'], frameId?: string) => {
    const request = ++referenceRequest.current;
    for (const id of ids) {
      try {
        const target = await client.getArtifact(id);
        if (request !== referenceRequest.current) return true;
        if (target.payload.kind === kind) {
          if (kind === 'whiteboard') {
            setLinkedWhiteboard({ id: target.id, frameId });
          } else {
            navigateToArtifact(target.id);
          }
          return true;
        }
      } catch {
        if (request !== referenceRequest.current) return true;
      }
    }
    return false;
  };

  const [pinMode, setPinMode] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<'comments' | 'tweaks'>('comments');
  const [pendingAnchor, setPendingAnchor] = useState<CommentAnchor | null>(null);
  const [focusedCommentId, setFocusedCommentId] = useState<string>();
  const [focusedCommentBlockId, setFocusedCommentBlockId] = useState<string>();
  const [revealComment, setRevealComment] = useState<{ id: string }>();
  const scopedComments = useMemo(() => focusedCommentBlockId ? artifact?.comments.filter((comment) =>
    !comment.orphan && getDocumentCommentBlockIds(comment.anchor).includes(focusedCommentBlockId)) : undefined,
  [artifact?.comments, focusedCommentBlockId]);
  const [commentPosition, setCommentPosition] = useState<DocumentCommentPosition>();
  const documentFrameRef = useRef<HTMLIFrameElement>(null);
  const workspaceBodyRef = useRef<HTMLDivElement>(null);
  const htmlFrameRef = useRef<HTMLIFrameElement>(null);
  const [whiteboardLocation, setWhiteboardLocation] = useState<{ pageId: string; commentId: string }>();
  const [selectedSlideId, setSelectedSlideId] = useState<string | null>(() => standalone ? new URLSearchParams(window.location.search).get('page') : null);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [showDocumentExport, setShowDocumentExport] = useState(false);
  const [preparingDocumentPdf, setPreparingDocumentPdf] = useState(false);
  const [documentExportError, setDocumentExportError] = useState<string>();
  const urlParams = new URLSearchParams(typeof window === 'undefined' ? '' : window.location.search);
  const isDesktop = (typeof window !== 'undefined' && window.location.protocol === 'dsh-app:') ||
    urlParams.has('dsh-desktop-mode') ||
    (typeof document !== 'undefined' && document.body?.hasAttribute('data-dsh-desktop-mode'));
  const returnToWorkspace = standalone && urlParams.get('craft-back') === '1';
  const artifactLink = artifact && !standalone && !isDesktop
    ? `/${artifact.payload.kind}/${encodeURIComponent(artifact.id)}`
    : undefined;

  useEffect(() => {
    if (!standalone || !artifact || typeof window === 'undefined') return;
    document.title = `${artifact.title || artifact.id} · DSH Craft`;
    const nextPath = `/${artifact.payload.kind}/${encodeURIComponent(artifact.id)}`;
    if (window.location.pathname !== nextPath) {
      const url = new URL(window.location.href);
      url.pathname = nextPath;
      window.history.replaceState(null, '', url);
    }
  }, [standalone, artifact?.id, artifact?.title, artifact?.payload.kind]);

  // so every artifact opens in Artideck's clean full-width layout; auto-open Parameters on HTML when tweaks exist.
  useEffect(() => {
    setPinMode(false);
    setPendingAnchor(null);
    setFocusedCommentId(undefined);
    setFocusedCommentBlockId(undefined);
    setRevealComment(undefined);
    setCommentPosition(undefined);
    setWhiteboardLocation(undefined);
    setShowDocumentExport(false);
    setDocumentExportError(undefined);
    if (artifact?.payload.kind === 'html') {
      const hasTweaks = Object.keys(artifact.payload.tweakSchema ?? {}).length > 0;
      const openComments = artifact.comments.filter((c) => c.status === 'open').length;
      if (hasTweaks && openComments === 0) {
        setSidebarTab('tweaks');
        setDrawerOpen(!compact);
        return;
      }
    }
    setDrawerOpen(false);
  }, [artifact?.id, artifact?.payload.kind, compact]);

  const handleRequestComment = (anchor: CommentAnchor) => {
    if (anchor.kind === 'whiteboard_node' || anchor.kind === 'slide_block') setPinMode(false);
    setPendingAnchor(anchor);
    setFocusedCommentId(undefined);
    setFocusedCommentBlockId(undefined);
    setRevealComment(undefined);
    setSidebarTab('comments');
    setDrawerOpen(true);
  };

  const handleSubmitFeedback = async (expectedRev?: number) => {
    if (!artifact || submitting) return;
    setSubmitting(true);
    setSubmitMessage(null);
    try {
      const res = await submitFeedback({ action: 'submit' }, expectedRev);
      if (res?.wake.delivered) {
        setSubmitMessage(`已提交反馈并唤醒 Agent (${res.wake.mode})`);
      } else {
        setSubmitMessage('已保存反馈到本地 Artifact');
      }
    } catch (err) {
      setSubmitMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const openComment = (id: string, blockId?: string) => {
    setFocusedCommentId(id);
    setFocusedCommentBlockId(blockId);
    setRevealComment({ id });
    setSidebarTab('comments');
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setFocusedCommentId(undefined);
    setFocusedCommentBlockId(undefined);
    setRevealComment(undefined);
    setCommentPosition(undefined);
  };

  const selectSlide = (id: string) => {
    setSelectedSlideId(id);
    setSelectedBlockId(null);
    if (standalone) {
      const url = new URL(window.location.href);
      url.searchParams.set('page', id);
      window.history.replaceState(null, '', url);
    }
  };

  const toggleCommentList = () => {
    setDrawerOpen(sidebarTab !== 'comments' || !drawerOpen);
    setSidebarTab('comments');
  };

  const renderMainContent = (art: Artifact) => {
    switch (art.payload.kind) {
      case 'slides':
        return (
          <SlidesView
            artifact={art}
            payload={art.payload}
            standalone={standalone}
            onOpenComments={toggleCommentList}
            onEnterPlayback={() => setDrawerOpen(false)}
            onToggleAdjustments={() => {
              setDrawerOpen(sidebarTab !== 'tweaks' || !drawerOpen);
              setSidebarTab('tweaks');
            }}
            autoWhiteboards={autoWhiteboards}
            selectedSlideId={selectedSlideId ?? art.payload.slides[0]?.slideId ?? null}
            selectedBlockId={selectedBlockId}
            onSelectSlide={selectSlide}
            onSelectBlock={(id) => setSelectedBlockId(id)}
            onCommitEdit={commitEdit}
            onRequestComment={handleRequestComment}
            onReportDiagnostics={reportDiagnostics}
            onExportPptMaster={client.exportPptMaster}
            onOpenReferencedArtifact={navigateToArtifact}
          />
        );
      case 'html':
        return (
          <HtmlBenchView
            key={art.id}
            artifact={art}
            payload={art.payload}
            pinMode={pinMode}
            onCommitEdit={commitEdit}
            frameRef={htmlFrameRef}
            onTogglePick={() => setPinMode((enabled) => !enabled)}
            onToggleComments={toggleCommentList}
            onAddFeedback={addComment}
            onSubmitFeedback={handleSubmitFeedback}
            onReportDiagnostics={reportDiagnostics}
          />
        );
      case 'document':
        return (
          <DocumentView
            standalone={standalone}
            commentPanelOpen={drawerOpen && sidebarTab === 'comments'}
            focusedCommentId={focusedCommentId}
            focusedCommentBlockId={focusedCommentBlockId}
            artifact={art}
            payload={art.payload}
            frameRef={documentFrameRef}
            autoWhiteboards={autoWhiteboards}
            onCommitEdit={commitEdit}
            onRequestComment={handleRequestComment}
            onOpenComment={openComment}
            onCommentPosition={setCommentPosition}
            onDismissComments={() => {
              if (sidebarTab === 'comments') closeDrawer();
            }}
            onOpenReferencedArtifact={openDocumentReference}
          />
        );
      case 'whiteboard':
        return (
          <WhiteboardView
            key={art.id}
            artifact={art}
            location={whiteboardLocation}
            focusFrameId={whiteboardFrameId}
            onChangePage={() => setWhiteboardLocation(undefined)}
            onToggleComments={toggleCommentList}
            payload={art.payload}
            pinMode={pinMode}
            onCommitEdit={commitEdit}
            onRequestComment={handleRequestComment}
            onOpenComment={openComment}
            onTogglePinMode={() => setPinMode((enabled) => !enabled)}
          />
        );
      default:
        return <div className="adk-scroll-area">此产物类型已暂停。</div>;
    }
  };

  const slidesPayload = artifact?.payload.kind === 'slides' ? artifact.payload : null;
  const selectedSlideBlock =
    slidesPayload && selectedBlockId
      ? (slidesPayload.slides.find(
          (s) => s.slideId === (selectedSlideId ?? slidesPayload.slides[0]?.slideId),
        )?.blocks.find((b) => b.blockId === selectedBlockId) ?? null)
      : null;

  const totalDiagnostics =
    (artifact?.diagnostics.staticIssues.length ?? 0) +
    (artifact?.diagnostics.runtimeIssues.length ?? 0);
  const openCommentsCount = artifact?.comments.filter((c) => c.status === 'open').length ?? 0;
  const isDocument = artifact?.payload.kind === 'document';
  const isHtml = artifact?.payload.kind === 'html';
  const isWhiteboard = artifact?.payload.kind === 'whiteboard';
  const supportsTweaks =
    artifact?.payload.kind === 'slides' || artifact?.payload.kind === 'html';
  const runDocumentExport = async () => {
    if (artifact?.payload.kind !== 'document') return;
    setShowDocumentExport(false);
    setDocumentExportError(undefined);
    setPreparingDocumentPdf(true);
    try {
      await exportDocumentPdf(documentFrameRef.current, artifact.title, artifact.payload.xml);
    } catch (error) {
      setDocumentExportError(error instanceof Error ? error.message : String(error));
    } finally {
      setPreparingDocumentPdf(false);
    }
  };
  const submitButton = (
    <button
      type="button"
      className="adk-btn adk-btn-primary adk-btn-sm"
      disabled={!artifact || submitting}
      title={submitMessage ?? undefined}
      onClick={() => void handleSubmitFeedback()}
    >
      <IconCheck size={12} />
      {submitting ? '提交中...' : '提交反馈'}
    </button>
  );

  if (audienceSlideIndex !== undefined) {
    if (artifact?.payload.kind === 'slides') {
      return <PresenterView artifactId={artifact.id} title={artifact.title} payload={artifact.payload}
        autoWhiteboards={autoWhiteboards} role="audience" mirror initialSlideIndex={audienceSlideIndex}
        onClose={() => window.close()} />;
    }
    return renderBodyPortal(
      <div className="adk-audience-stage">
        <div className="adk-present-message" role="status">
          {error ? `放映加载失败：${error}` : artifact ? '没有可放映的幻灯片' : '正在加载放映页面…'}
          {(error || artifact) && <button type="button" className="adk-btn adk-btn-sm"
            onClick={() => window.location.reload()}>重新加载</button>}
        </div>
      </div>,
    );
  }

  return (
    <div
      className={compact ? 'adk-workspace-embedded' : 'adk-workspace-embedded adk-workspace-full'}
      data-document={isDocument ? '' : undefined}
      data-artifact-kind={artifact?.payload.kind}
      style={
        standalone
          ? { height: '100vh', width: '100vw', display: 'flex', flexDirection: 'column' }
          : undefined
      }
    >
      <div className={compact ? 'adk-modal-header adk-modal-header-compact' : 'adk-modal-header'}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          {(history.length > 0 || returnToWorkspace) && (
            <button
              type="button"
              className="adk-btn adk-btn-ghost adk-btn-sm"
              style={{ padding: '0 6px' }}
              onClick={() => {
                if (!history.length) {
                  window.history.back();
                  return;
                }
                const prev = history[history.length - 1]!;
                setHistory((h) => h.slice(0, -1));
                setActiveArtifactId(prev);
              }}
              title={history.length > 0 ? '返回上一个产物' : '返回工作区'}
            >
              <IconChevronLeft size={13} />
              返回
            </button>
          )}
          {artifact && (
            <span style={{ color: 'var(--adk-accent)', display: 'inline-flex', alignItems: 'center' }}>
              <KindGlyph kind={artifact.payload.kind} size={15} />
            </span>
          )}
          <span className="adk-modal-title">{artifact?.title ?? activeArtifactId}</span>
          {artifact && (
            <span className="adk-badge adk-tabular">v{artifact.rev}</span>
          )}
          {totalDiagnostics > 0 && (
            <span className="adk-badge adk-badge-warn">{totalDiagnostics} 提示</span>
          )}
          {conflictNotice && (
            <span className="adk-badge adk-badge-warn">{conflictNotice}</span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>

          <button
            type="button"
            className={`adk-btn adk-btn-sm ${drawerOpen ? 'adk-btn-primary' : ''}`}
            onClick={() => drawerOpen ? closeDrawer() : setDrawerOpen(true)}
            title="打开批注与参数面板"
          >
            {supportsTweaks ? <IconSliders size={12} /> : <IconComment size={12} />}
            <span className="adk-tabular">
              {openCommentsCount > 0 ? openCommentsCount : supportsTweaks ? '面板' : '批注'}
            </span>
          </button>

          {(slidesPayload || isDocument || isWhiteboard) && submitButton}

          {isDocument && (
            <div className="adk-document-export"
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setShowDocumentExport(false);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && showDocumentExport) {
                  event.stopPropagation();
                  event.currentTarget.querySelector('button')?.focus();
                  setShowDocumentExport(false);
                }
              }}>
              <button type="button" className="adk-btn adk-btn-sm" aria-expanded={showDocumentExport}
                disabled={preparingDocumentPdf} onClick={() => setShowDocumentExport((open) => !open)}>
                <IconDownload size={12} />
                {preparingDocumentPdf ? '正在准备 PDF…' : '导出'}
              </button>
              {showDocumentExport && (
                <div className="adk-doc-card adk-doc-menu">
                  <button type="button" className="adk-btn adk-btn-ghost adk-btn-sm" onClick={() => void runDocumentExport()}>
                    PDF 文档
                  </button>
                </div>
              )}
            </div>
          )}

          {artifactLink && (
            <a
              href={artifactLink}
              target="_blank"
              rel="noopener noreferrer"
              className="adk-btn adk-btn-ghost adk-btn-icon adk-btn-sm"
              title="在新标签页打开独立页面"
            >
              <IconArrowUpRight size={13} />
            </a>
          )}
          {onExpandModal && (
            <button
              type="button"
              className="adk-btn adk-btn-ghost adk-btn-icon adk-btn-sm"
              onClick={onExpandModal}
              title="全屏窗口"
            >
              <IconExpand size={13} />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              className="adk-btn adk-btn-ghost adk-btn-icon adk-btn-sm"
              onClick={onClose}
              title="关闭"
            >
              <IconClose size={13} />
            </button>
          )}
        </div>
      </div>

      <div ref={workspaceBodyRef} className="adk-modal-body">
        <div className="adk-modal-main">
          {loading && !artifact ? (
            <div style={{ padding: 32, color: 'var(--adk-muted)', fontSize: 13 }}>
              正在加载 Artifact...
            </div>
          ) : error && !artifact ? (
            <div style={{ padding: 32, color: 'var(--adk-err)', fontSize: 13 }}>
              加载失败：{error}
            </div>
          ) : artifact ? (
            renderMainContent(artifact)
          ) : null}
        </div>

        {artifact && (
          <div hidden={!drawerOpen} className={compact ? 'adk-modal-sidebar adk-modal-sidebar-compact' : 'adk-modal-sidebar'}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderBottom: '1px solid var(--adk-border)',
                padding: '7px 10px',
                gap: 6,
              }}
            >
              <div className="adk-seg" style={{ flex: 1 }}>
                <button
                  type="button"
                  className="adk-seg-btn"
                  data-active={sidebarTab === 'comments'}
                  style={{ flex: 1, justifyContent: 'center' }}
                  onClick={() => setSidebarTab('comments')}
                >
                  <IconComment size={12} />
                  批注 ({openCommentsCount})
                </button>
                {supportsTweaks && (
                  <button
                    type="button"
                    className="adk-seg-btn"
                    data-active={sidebarTab === 'tweaks'}
                    style={{ flex: 1, justifyContent: 'center' }}
                    onClick={() => setSidebarTab('tweaks')}
                  >
                    <IconSliders size={12} />
                    调参
                  </button>
                )}
              </div>
              {(compact || isDocument || isHtml || isWhiteboard) && (
                <button
                  type="button"
                  className="adk-btn adk-btn-ghost adk-btn-icon adk-btn-sm"
                  onClick={closeDrawer}
                  title="收起抽屉"
                >
                  <IconClose size={12} />
                </button>
              )}
            </div>

            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
              {sidebarTab === 'comments' ? (
                <PinOverlay
                  key={artifact.id}
                  comments={isDocument && scopedComments && scopedComments.length > 1 ? scopedComments : artifact.comments}
                  onShowAllComments={isDocument && scopedComments && scopedComments.length > 1 ? () => {
                    setFocusedCommentBlockId(undefined);
                    if (focusedCommentId) setRevealComment({ id: focusedCommentId });
                  } : undefined}
                  pendingAnchor={pendingAnchor}
                  focusedCommentId={focusedCommentId}
                  revealComment={revealComment}
                  onLocateComment={({ id, anchor }) => {
                    if (anchor.kind === 'block' && isDocument) {
                      setFocusedCommentId(id);
                      setRevealComment(undefined);
                      if ((workspaceBodyRef.current?.clientWidth ?? 0) < 1100) setDrawerOpen(false);
                      documentFrameRef.current?.contentWindow?.postMessage(
                        { source: 'dsh-craft-parent', type: 'LOCATE_DOC_COMMENT', comment: { id, anchor, blockId: focusedCommentBlockId } },
                        window.location.origin,
                      );
                    } else if (anchor.kind === 'slide_block') {
                      selectSlide(anchor.slideId);
                      setSelectedBlockId(anchor.blockIds[0] ?? null);
                      if (compact) setDrawerOpen(false);
                    } else if (anchor.kind === 'whiteboard_node') {
                      setWhiteboardLocation({ pageId: anchor.pageId, commentId: id });
                      if (compact) setDrawerOpen(false);
                    } else if (isHtml && (anchor.kind === 'element' || anchor.kind === 'html_page')) {
                      if (compact) setDrawerOpen(false);
                      htmlFrameRef.current?.contentWindow?.postMessage({
                        target: 'dsh-craft-iframe', type: 'LOCATE_HTML_COMMENT',
                        selector: anchor.kind === 'element' ? anchor.selector : undefined,
                      }, '*');
                    }
                  }}
                  onCancelPending={() => setPendingAnchor(null)}
                  onCreateComment={async (anchor, body) => Boolean(await addComment(anchor, body))}
                  onReplyComment={async (commentId, body) => Boolean(await replyComment(commentId, body))}
                  onDeleteComment={async (commentId) => Boolean(await deleteComment(commentId))}
                />
              ) : slidesPayload ? (
                <SlideLookPanel
                  block={selectedSlideBlock}
                  onChangeStyle={(stylePatch) => {
                    if (!selectedSlideBlock) return;
                    const slideId =
                      selectedSlideId ?? slidesPayload.slides[0]!.slideId;
                    void commitEdit({
                      kind: 'slides_block_edit',
                      slideId,
                      blockId: selectedSlideBlock.blockId,
                      patch: { style: stylePatch },
                    });
                  }}
                />
              ) : artifact.payload.kind === 'html' ? (
                <HtmlTweaksPanel
                  schema={artifact.payload.tweakSchema ?? {}}
                  values={artifact.payload.tweakValues}
                  onChange={(nextValues) =>
                    void commitEdit({ kind: 'html_tweak_values', tweakValues: nextValues })
                  }
                  onReset={() => {
                    if (artifact.payload.kind !== 'html') return;
                    const reset = resolveTweakValues(artifact.payload.tweakSchema, {});
                    void commitEdit({ kind: 'html_tweak_values', tweakValues: reset });
                  }}
                />
              ) : null}
            </div>
          </div>
        )}
        {isDocument && drawerOpen && commentPosition?.point && commentPosition.commentId === focusedCommentId
          && artifact?.comments.some(({ id }) => id === focusedCommentId) && (
          <DocumentCommentConnector frameRef={documentFrameRef} position={commentPosition} />
        )}
      </div>

      {submitMessage && <div role="status" className="adk-slides-feedback-status">{submitMessage}</div>}
      {isDocument && documentExportError && (
        <div role="alert" className="adk-slides-feedback-status">{documentExportError}</div>
      )}

      {linkedWhiteboard && (
        <dialog
          ref={linkedWhiteboardDialog}
          className="adk-modal-window adk-linked-whiteboard"
          aria-label="引用白板"
          onClose={() => setLinkedWhiteboard(undefined)}
          onClick={(event) => {
            if (event.target === event.currentTarget) event.currentTarget.close();
          }}
        >
          <WorkspaceSurface
            key={`${linkedWhiteboard.id}:${linkedWhiteboard.frameId ?? ''}`}
            client={client}
            artifactId={linkedWhiteboard.id}
            whiteboardFrameId={linkedWhiteboard.frameId}
            onClose={() => linkedWhiteboardDialog.current?.close()}
          />
        </dialog>
      )}

    </div>
  );
};

interface WorkspaceModalProps {
  client: CraftClientApi;
  artifactId: string;
  onClose: () => void;
}

export const WorkspaceModal: React.FC<WorkspaceModalProps> = ({
  client,
  artifactId,
  onClose,
}) =>
  renderBodyPortal(
    <div className="adk-modal-backdrop" onClick={onClose}>
      <div className="adk-modal-window" onClick={(e) => e.stopPropagation()}>
        <WorkspaceSurface
          client={client}
          artifactId={artifactId}
          onClose={onClose}
        />
      </div>
    </div>,
  );
