import type { CommentAnchor } from '../../src/shared/schema.js';

export type DocumentCommentAnchor = Extract<CommentAnchor, { kind: 'block' }>;
export type DocumentCommentLocation = { id: string; anchor: DocumentCommentAnchor; blockId?: string };

export interface EmbedCommentReply {
  id: string;
  author: 'user' | 'agent';
  body: string;
  createdAt: string;
}

export interface EmbedCommentPin {
  id: string;
  status: 'open' | 'resolved';
  orphan?: boolean;
  waitingOn: 'user' | 'agent';
  anchor:
    | DocumentCommentAnchor
    | Extract<CommentAnchor, { kind: 'whiteboard_node' }>
    | Record<string, unknown>;
  body: string;
  replies: EmbedCommentReply[];
  createdAt: string;
}

export interface EmbedWhiteboardPage {
  id: string;
  name: string;
  scene: Record<string, unknown>;
}

export interface DocumentEmbedState {
  mode: 'document';
  artifactId: string;
  title: string;
  rev: number;
  standalone?: boolean;
  commentPanelOpen?: boolean;
  focusedCommentId?: string;
  focusedCommentBlockId?: string;
  fragment?: string;
  xml: string;
  comments: EmbedCommentPin[];
  autoWhiteboards: Record<string, Record<string, unknown>>;
  theme: 'light' | 'dark';
}

export interface WhiteboardEmbedState {
  mode: 'whiteboard';
  artifactId: string;
  title: string;
  rev: number;
  pages: EmbedWhiteboardPage[];
  activePageId?: string;
  scene?: Record<string, unknown>;
  comments: EmbedCommentPin[];
  pinMode: boolean;
  location?: { pageId: string; commentId: string };
  focusFrameId?: string;
  theme: 'light' | 'dark';
}

export type ParentToEmbedMessage =
  | { source: 'dsh-craft-parent'; type: 'SYNC_STATE'; state: DocumentEmbedState | WhiteboardEmbedState }
  | { source: 'dsh-craft-parent'; type: 'LOCATE_DOC_COMMENT'; comment: DocumentCommentLocation };

export type EmbedToParentMessage =
  | { source: 'dsh-craft-embed'; type: 'READY' }
  | { source: 'dsh-craft-embed'; type: 'DOC_EDIT'; xml: string }
  | { source: 'dsh-craft-embed'; type: 'DOC_FOCUS_BLOCK'; blockId: string }
  | { source: 'dsh-craft-embed'; type: 'ASK_SELECT'; blockId: string; askId: string; chosenValue: string }
  | { source: 'dsh-craft-embed'; type: 'REQUEST_COMMENT'; anchor: EmbedCommentPin['anchor'] }
  | { source: 'dsh-craft-embed'; type: 'DISMISS_COMMENTS' }
  | { source: 'dsh-craft-embed'; type: 'OPEN_COMMENT'; commentId: string; blockId?: string }
  | { source: 'dsh-craft-embed'; type: 'DOC_COMMENT_POSITION'; commentId: string; point: { x: number; y: number } | null }
  | { source: 'dsh-craft-embed'; type: 'OPEN_REF'; artifactId: string; targetKind?: string; frameId?: string }
  | { source: 'dsh-craft-embed'; type: 'WHITEBOARD_SCENE_UPDATE'; pageId: string; scene: Record<string, unknown> }
  | { source: 'dsh-craft-embed'; type: 'WHITEBOARD_SELECT_PAGE'; pageId: string }
  | { source: 'dsh-craft-embed'; type: 'WHITEBOARD_ADD_PAGE'; pageId: string; name: string }
  | { source: 'dsh-craft-embed'; type: 'WHITEBOARD_TOGGLE_PIN' | 'WHITEBOARD_TOGGLE_COMMENTS' };

export function postToParent(msg: EmbedToParentMessage): void {
  window.parent?.postMessage(msg, '*');
}
