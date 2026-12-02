import React, { useMemo } from 'react';
import type { UserEditOperation } from '../../shared/protocol.js';
import type {
  Artifact,
  CommentAnchor,
  WhiteboardPayload,
} from '../../shared/schema.js';
import { HaklexEmbedFrame } from './HaklexEmbedFrame.js';

interface WhiteboardViewProps {
  artifact: Artifact;
  payload: WhiteboardPayload;
  pinMode: boolean;
  onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
  onRequestComment: (anchor: CommentAnchor) => void;
  onTogglePinMode?: () => void;
}

export const WhiteboardView: React.FC<WhiteboardViewProps> = ({
  artifact,
  payload,
  pinMode,
  onCommitEdit,
  onRequestComment,
  onTogglePinMode,
}) => {
  const colorScheme: 'light' | 'dark' =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)')?.matches
      ? 'dark'
      : 'light';

  const embedState = useMemo(
    () => ({
      mode: 'whiteboard' as const,
      artifactId: artifact.id,
      title: artifact.title,
      rev: artifact.rev,
      pages: payload.pages,
      activePageId: payload.activePageId,
      scene: payload.scene,
      comments: artifact.comments,
      pinMode,
      theme: colorScheme,
    }),
    [
      artifact.id,
      artifact.title,
      artifact.rev,
      payload.pages,
      payload.activePageId,
      payload.scene,
      artifact.comments,
      pinMode,
      colorScheme,
    ],
  );

  const handleEmbedMessage = (msg: Record<string, unknown>) => {
    switch (msg.type) {
      case 'WHITEBOARD_SCENE_UPDATE':
        if (typeof msg.pageId === 'string' && msg.scene && typeof msg.scene === 'object') {
          void onCommitEdit({
            kind: 'whiteboard_scene_update',
            pageId: msg.pageId,
            scene: msg.scene as Record<string, unknown>,
          });
        }
        break;
      case 'WHITEBOARD_SELECT_PAGE':
        if (typeof msg.pageId === 'string') {
          void onCommitEdit({ kind: 'whiteboard_select_page', pageId: msg.pageId });
        }
        break;
      case 'WHITEBOARD_ADD_PAGE':
        if (typeof msg.pageId === 'string' && typeof msg.name === 'string') {
          void onCommitEdit({
            kind: 'whiteboard_add_page',
            pageId: msg.pageId,
            name: msg.name,
          });
        }
        break;
      case 'WHITEBOARD_IMPORT_FILES':
        if (Array.isArray(msg.pages)) {
          void onCommitEdit({
            kind: 'whiteboard_import_files',
            pages: msg.pages as Array<{
              id: string;
              name: string;
              scene: Record<string, unknown>;
            }>,
          });
        }
        break;
      case 'WHITEBOARD_TOGGLE_PIN':
        onTogglePinMode?.();
        break;
      case 'REQUEST_COMMENT':
        if (msg.anchor && typeof msg.anchor === 'object') {
          onRequestComment(msg.anchor as CommentAnchor);
        }
        break;
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <HaklexEmbedFrame
        mode="whiteboard"
        artifactId={artifact.id}
        title={artifact.title || '架构白板'}
        state={embedState}
        onEmbedMessage={handleEmbedMessage}
      />
    </div>
  );
};
