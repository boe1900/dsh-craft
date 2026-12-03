import React from 'react';
import type { CommentAnchor, CommentPin } from '../../shared/schema.js';
interface PinOverlayProps {
    comments: CommentPin[];
    pendingAnchor: CommentAnchor | null;
    onCancelPending: () => void;
    focusedCommentId?: string;
    revealComment?: {
        id: string;
    };
    onShowAllComments?: () => void;
    onLocateComment?: (comment: CommentPin) => void;
    onCreateComment: (anchor: CommentAnchor, body: string) => Promise<boolean>;
    onReplyComment: (commentId: string, body: string) => Promise<boolean>;
    onDeleteComment: (commentId: string) => Promise<boolean>;
}
export declare const PinOverlay: React.FC<PinOverlayProps>;
export {};
