import React, { useState } from 'react';
import { isActiveArtifactKind } from '../../shared/protocol.js';
import type { Artifact } from '../../shared/schema.js';
import type { CraftClientApi } from '../hooks/useArtifactSync.js';
import { IconExpand, IconPlay, KindGlyph, kindDisplayName } from './CraftIcons.js';
import { PresenterView } from './PresenterView.js';
import { WorkspaceModal } from './WorkspaceModal.js';

export interface ArtifactSummaryMeta {
  artifactId: string;
  kind: string;
  title: string;
  rev?: number;
  itemCount?: number;
  openComments?: number;
  warningCount?: number;
}

interface ArtifactCardProps {
  client: CraftClientApi | null;
  meta: ArtifactSummaryMeta;
  phase: 'preparing' | 'start' | 'result';
  isError?: boolean;
  onOpenInRightSidebar?: (artifactId: string) => void;
}

export const ArtifactCard: React.FC<ArtifactCardProps> = ({
  client,
  meta,
  phase,
  isError,
  onOpenInRightSidebar,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [quickPresentArtifact, setQuickPresentArtifact] = useState<Artifact | null>(null);

  if (phase === 'result' && !isError && !isActiveArtifactKind(meta.kind) && meta.artifactId) {
    return <div className="adk-root adk-chat-card">{meta.title} · 此产物暂不可用</div>;
  }

  const handleQuickPresent = async () => {
    if (!client || !meta.artifactId) return;
    const latest = await client.getArtifact(meta.artifactId);
    if (latest.payload.kind === 'slides') {
      setQuickPresentArtifact(latest);
    }
  };

  return (
    <>
      <div className="adk-root adk-chat-card">
        <div className="adk-chat-card-head">
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, minWidth: 0 }}>
            <div className="adk-chat-kind-icon">
              <KindGlyph kind={meta.kind} size={15} />
            </div>
            <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
              <div className="adk-chat-card-title">{meta.title || meta.artifactId}</div>
              <div className="adk-chat-card-meta adk-tabular">
                <span>{kindDisplayName(meta.kind)}</span>
                {meta.itemCount !== undefined && meta.itemCount > 0 && (
                  <>
                    <span>·</span>
                    <span>{meta.itemCount} 项</span>
                  </>
                )}
                {meta.rev !== undefined && (
                  <>
                    <span>·</span>
                    <span>v{meta.rev}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap', flexShrink: 0 }}>
            {phase !== 'result' && <span className="adk-badge">生成中…</span>}
            {isError && <span className="adk-badge adk-badge-err">异常</span>}
            {(meta.openComments ?? 0) > 0 && (
              <span className="adk-badge adk-badge-warn">{meta.openComments} 批注</span>
            )}
            {(meta.warningCount ?? 0) > 0 && (
              <span className="adk-badge adk-badge-warn">{meta.warningCount} 告警</span>
            )}
          </div>
        </div>

        <div className="adk-chat-card-actions">
          <button
            type="button"
            className="adk-btn adk-btn-primary adk-btn-sm"
            disabled={!client || !meta.artifactId}
            onClick={() => {
              if (onOpenInRightSidebar && meta.artifactId) {
                onOpenInRightSidebar(meta.artifactId);
              } else {
                setModalOpen(true);
              }
            }}
          >
            {onOpenInRightSidebar ? '在侧栏打开' : '打开工作区'}
          </button>
          {onOpenInRightSidebar && (
            <button
              type="button"
              className="adk-btn adk-btn-sm"
              disabled={!client || !meta.artifactId}
              onClick={() => setModalOpen(true)}
            >
              <IconExpand size={11} />
              全屏工作区
            </button>
          )}
          {meta.kind === 'slides' && (
            <button
              type="button"
              className="adk-btn adk-btn-sm"
              disabled={!client || !meta.artifactId}
              onClick={() => void handleQuickPresent()}
            >
              <IconPlay size={11} />
              直接放映
            </button>
          )}
        </div>
      </div>

      {modalOpen && client && meta.artifactId && (
        <WorkspaceModal
          client={client}
          artifactId={meta.artifactId}
          onClose={() => setModalOpen(false)}
        />
      )}

      {quickPresentArtifact && quickPresentArtifact.payload.kind === 'slides' && (
        <PresenterView
          artifactId={quickPresentArtifact.id}
          title={quickPresentArtifact.title}
          payload={quickPresentArtifact.payload}
          role="audience"
          onClose={() => setQuickPresentArtifact(null)}
        />
      )}
    </>
  );
};
