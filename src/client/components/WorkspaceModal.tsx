import React, { useEffect, useState } from 'react';
import { resolveTweakValues } from '../../shared/tweaks.js';
import type { Artifact, CommentAnchor } from '../../shared/schema.js';
import type { CraftClientApi } from '../hooks/useArtifactSync.js';
import { useArtifactSync } from '../hooks/useArtifactSync.js';
import { renderBodyPortal } from '../utils/portal.js';
import { ArtboardView } from './ArtboardView.js';
import { DocumentView } from './DocumentView.js';
import { HtmlBenchView } from './HtmlBenchView.js';
import { PinOverlay } from './PinOverlay.js';
import { SlidesView } from './SlidesView.js';
import { HtmlTweaksPanel, SlideLookPanel } from './TweakPanel.js';
import { VerifyView } from './VerifyView.js';

export interface WorkspaceSurfaceProps {
  client: CraftClientApi;
  artifactId: string;
  compact?: boolean;
  onClose?: () => void;
  onExpandModal?: () => void;
}

export const WorkspaceSurface: React.FC<WorkspaceSurfaceProps> = ({
  client,
  artifactId: initialArtifactId,
  compact = false,
  onClose,
  onExpandModal,
}) => {
  const [activeArtifactId, setActiveArtifactId] = useState(initialArtifactId);
  useEffect(() => {
    setActiveArtifactId(initialArtifactId);
  }, [initialArtifactId]);

  const {
    artifact,
    loading,
    error,
    conflictNotice,
    commitEdit,
    addComment,
    replyComment,
    submitFeedback,
    reportDiagnostics,
  } = useArtifactSync(client, activeArtifactId);

  const [pinMode, setPinMode] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(!compact);
  const [sidebarTab, setSidebarTab] = useState<'comments' | 'tweaks'>('comments');
  const [pendingAnchor, setPendingAnchor] = useState<CommentAnchor | null>(null);
  const [selectedSlideId, setSelectedSlideId] = useState<string | null>(null);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);

  const handleRequestComment = (anchor: CommentAnchor) => {
    setPendingAnchor(anchor);
    setSidebarTab('comments');
    setDrawerOpen(true);
  };

  const handleSubmitFeedback = async () => {
    if (!artifact || submitting) return;
    setSubmitting(true);
    setSubmitMessage(null);
    try {
      const res = await submitFeedback({ action: 'submit' });
      if (res?.wake.delivered) {
        setSubmitMessage(`已提交反馈并唤醒 Agent (${res.wake.mode})。`);
      } else {
        setSubmitMessage('已保存反馈到本地 Artifact（当前无活跃 Agent 连接）。');
      }
    } catch (err) {
      setSubmitMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const renderMainContent = (art: Artifact) => {
    switch (art.payload.kind) {
      case 'slides':
        return (
          <SlidesView
            artifact={art}
            payload={art.payload}
            pinMode={pinMode}
            selectedSlideId={selectedSlideId ?? art.payload.slides[0]?.slideId ?? null}
            selectedBlockId={selectedBlockId}
            onSelectSlide={(id) => {
              setSelectedSlideId(id);
              setSelectedBlockId(null);
            }}
            onSelectBlock={(id) => setSelectedBlockId(id)}
            onCommitEdit={commitEdit}
            onRequestComment={handleRequestComment}
            onReportDiagnostics={reportDiagnostics}
          />
        );
      case 'artboard':
        return (
          <ArtboardView
            artifact={art}
            payload={art.payload}
            pinMode={pinMode}
            onCommitEdit={commitEdit}
            onRequestComment={handleRequestComment}
            onReportDiagnostics={reportDiagnostics}
          />
        );
      case 'html':
        return (
          <HtmlBenchView
            artifact={art}
            payload={art.payload}
            pinMode={pinMode}
            onCommitEdit={commitEdit}
            onRequestComment={handleRequestComment}
            onReportDiagnostics={reportDiagnostics}
          />
        );
      case 'document':
        return (
          <DocumentView
            artifact={art}
            payload={art.payload}
            onCommitEdit={commitEdit}
            onRequestComment={handleRequestComment}
            onOpenReferencedArtifact={(refId) => setActiveArtifactId(refId)}
          />
        );
      case 'verify':
        return (
          <VerifyView
            artifact={art}
            payload={art.payload}
            onCommitEdit={commitEdit}
            onRequestComment={handleRequestComment}
          />
        );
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

  return (
    <div className={compact ? 'adk-workspace-embedded' : 'adk-workspace-embedded adk-workspace-full'}>
      <div className="adk-modal-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span className="adk-badge">
            {artifact?.payload.kind.toUpperCase() ?? 'LOADING'}
          </span>
          <strong className="adk-title">{artifact?.title ?? activeArtifactId}</strong>
          {artifact && (
            <span style={{ fontSize: 11, opacity: 0.65, flexShrink: 0 }}>rev {artifact.rev}</span>
          )}
          {totalDiagnostics > 0 && (
            <span className="adk-badge adk-badge-warn">
              {totalDiagnostics} 项诊断提示
            </span>
          )}
          {conflictNotice && (
            <span className="adk-badge adk-badge-warn">{conflictNotice}</span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <button
            type="button"
            className={`adk-btn ${pinMode ? 'adk-btn-primary' : ''}`}
            onClick={() => setPinMode((v) => !v)}
          >
            {pinMode ? '✓ 批注已开启' : '定点批注'}
          </button>
          {compact && (
            <button
              type="button"
              className={`adk-btn ${drawerOpen ? 'adk-btn-primary' : ''}`}
              onClick={() => setDrawerOpen((v) => !v)}
            >
              批注/调参 ({artifact?.comments.filter((c) => c.status === 'open').length ?? 0})
            </button>
          )}
          {onExpandModal && (
            <button type="button" className="adk-btn" onClick={onExpandModal}>
              全屏窗口
            </button>
          )}
          {onClose && (
            <button type="button" className="adk-btn" onClick={onClose}>
              关闭
            </button>
          )}
        </div>
      </div>

      <div className={compact ? 'adk-modal-body adk-modal-body-compact' : 'adk-modal-body'}>
        <div className="adk-modal-main">
          {loading && !artifact ? (
            <div style={{ padding: 32, opacity: 0.7 }}>正在加载 Artifact...</div>
          ) : error && !artifact ? (
            <div style={{ padding: 32, color: '#f87171' }}>加载失败：{error}</div>
          ) : artifact ? (
            renderMainContent(artifact)
          ) : null}
        </div>

        {artifact && drawerOpen && (
          <div className={compact ? 'adk-modal-sidebar adk-modal-sidebar-compact' : 'adk-modal-sidebar'}>
            <div
              style={{
                display: 'flex',
                borderBottom: '1px solid rgba(128,128,128,0.16)',
                padding: '6px 10px',
                gap: 6,
              }}
            >
              <button
                type="button"
                className={`adk-btn ${sidebarTab === 'comments' ? 'adk-btn-primary' : ''}`}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => setSidebarTab('comments')}
              >
                批注 ({artifact.comments.filter((c) => c.status === 'open').length})
              </button>
              {(artifact.payload.kind === 'slides' || artifact.payload.kind === 'html') && (
                <button
                  type="button"
                  className={`adk-btn ${sidebarTab === 'tweaks' ? 'adk-btn-primary' : ''}`}
                  style={{ flex: 1, justifyContent: 'center' }}
                  onClick={() => setSidebarTab('tweaks')}
                >
                  样式调参
                </button>
              )}
            </div>

            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
              {sidebarTab === 'comments' ? (
                <PinOverlay
                  comments={artifact.comments}
                  pendingAnchor={pendingAnchor}
                  onCancelPending={() => setPendingAnchor(null)}
                  onCreateComment={async (anchor, body) => {
                    await addComment(anchor, body);
                  }}
                  onReplyComment={async (commentId, body) => {
                    await replyComment(commentId, body);
                  }}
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
      </div>

      <div className="adk-modal-footer">
        <div style={{ fontSize: 12, opacity: 0.78, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {submitMessage ??
            '编辑与批注已原子保存；点击右侧按钮立即通知 Agent 修改。'}
        </div>
        <button
          type="button"
          className="adk-btn adk-btn-primary"
          disabled={!artifact || submitting}
          onClick={() => void handleSubmitFeedback()}
        >
          {submitting ? '提交中...' : '提交反馈给 Agent'}
        </button>
      </div>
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
      <div className="adk-modal" onClick={(e) => e.stopPropagation()}>
        <WorkspaceSurface
          client={client}
          artifactId={artifactId}
          onClose={onClose}
        />
      </div>
    </div>,
  );
