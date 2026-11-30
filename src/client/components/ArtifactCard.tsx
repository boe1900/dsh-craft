import React, { useState } from 'react';
import type { CraftClientApi } from '../hooks/useArtifactSync.js';
import { PresenterView } from './PresenterView.js';
import { WorkspaceModal } from './WorkspaceModal.js';
import type { Artifact } from '../../shared/schema.js';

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

const KIND_LABELS: Record<string, string> = {
  slides: 'Slides PPT',
  artboard: 'Artboard 画板',
  html: 'HTML Bench',
  document: 'Document 文档',
  verify: 'Verify 验收',
};

export const ArtifactCard: React.FC<ArtifactCardProps> = ({
  client,
  meta,
  phase,
  isError,
  onOpenInRightSidebar,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [quickPresentArtifact, setQuickPresentArtifact] = useState<Artifact | null>(null);

  const handleQuickPresent = async () => {
    if (!client || !meta.artifactId) return;
    const latest = await client.getArtifact(meta.artifactId);
    if (latest.payload.kind === 'slides') {
      setQuickPresentArtifact(latest);
    }
  };

  return (
    <>
      <div className="adk-card">
        <div className="adk-card-head">
          <div className="adk-card-title-row">
            <span className="adk-badge">{KIND_LABELS[meta.kind] ?? meta.kind}</span>
            <span className="adk-title">{meta.title || meta.artifactId}</span>
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            {phase !== 'result' && <span className="adk-badge">生成中...</span>}
            {isError && <span className="adk-badge adk-badge-err">操作受阻</span>}
            {meta.itemCount !== undefined && meta.itemCount > 0 && (
              <span style={{ fontSize: 11, opacity: 0.72 }}>{meta.itemCount} 项</span>
            )}
            {(meta.openComments ?? 0) > 0 && (
              <span className="adk-badge adk-badge-warn">{meta.openComments} 条批注</span>
            )}
            {(meta.warningCount ?? 0) > 0 && (
              <span className="adk-badge adk-badge-warn">{meta.warningCount} 告警</span>
            )}
          </div>
        </div>

        <div className="adk-card-actions">
          <button
            type="button"
            className="adk-btn adk-btn-primary"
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
              className="adk-btn"
              disabled={!client || !meta.artifactId}
              onClick={() => setModalOpen(true)}
            >
              全屏工作区
            </button>
          )}
          {meta.kind === 'slides' && (
            <button
              type="button"
              className="adk-btn"
              disabled={!client || !meta.artifactId}
              onClick={() => void handleQuickPresent()}
            >
              直接放映
            </button>
          )}
          <span style={{ fontSize: 11, opacity: 0.6 }}>
            id: {meta.artifactId} {meta.rev ? `· rev ${meta.rev}` : ''}
          </span>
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
