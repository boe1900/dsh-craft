import React, { useMemo, useRef } from 'react';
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
  location?: { pageId: string; commentId: string };
  focusFrameId?: string;
  onToggleComments: () => void;
  onChangePage: () => void;
  onCommitEdit: (mutation: UserEditOperation['mutation'], expectedRev?: number) => Promise<Artifact | null>;
  onRequestComment: (anchor: CommentAnchor) => void;
  onOpenComment: (commentId: string) => void;
  onTogglePinMode?: () => void;
}

export const WhiteboardView: React.FC<WhiteboardViewProps> = ({
  artifact,
  payload,
  pinMode,
  onCommitEdit,
  location,
  focusFrameId,
  onToggleComments,
  onChangePage,
  onRequestComment,
  onOpenComment,
  onTogglePinMode,
}) => {
  const latest = useRef({ onCommitEdit, rev: artifact.rev });
  latest.current = { onCommitEdit, rev: Math.max(latest.current.rev, artifact.rev) };
  const queued = useRef(Promise.resolve());
  const save = (mutation: UserEditOperation['mutation']) => {
    queued.current = queued.current.then(async () => {
      const next = await latest.current.onCommitEdit(mutation, latest.current.rev);
      if (next) latest.current.rev = Math.max(next.rev, latest.current.rev);
    });
  };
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
      activePageId: location?.pageId ?? payload.activePageId,
      location,
      focusFrameId,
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
      location,
      focusFrameId,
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
          save({
            kind: 'whiteboard_scene_update',
            pageId: msg.pageId,
            scene: msg.scene as Record<string, unknown>,
          });
        }
        break;
      case 'WHITEBOARD_SELECT_PAGE':
        if (typeof msg.pageId === 'string') {
          onChangePage();
          save({ kind: 'whiteboard_select_page', pageId: msg.pageId });
        }
        break;
      case 'WHITEBOARD_ADD_PAGE':
        if (typeof msg.pageId === 'string' && typeof msg.name === 'string') {
          onChangePage();
          save({
            kind: 'whiteboard_add_page',
            pageId: msg.pageId,
            name: msg.name,
          });
        }
        break;
      case 'WHITEBOARD_TOGGLE_COMMENTS':
        onToggleComments();
        break;
      case 'WHITEBOARD_TOGGLE_PIN':
        onTogglePinMode?.();
        break;
      case 'REQUEST_COMMENT':
        if (msg.anchor && typeof msg.anchor === 'object') {
          onRequestComment(msg.anchor as CommentAnchor);
        }
        break;
      case 'OPEN_COMMENT':
        if (typeof msg.commentId === 'string') onOpenComment(msg.commentId);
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
