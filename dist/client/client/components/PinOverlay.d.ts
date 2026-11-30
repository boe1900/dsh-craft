import React from 'react';
import type { CommentAnchor, CommentPin } from '../../shared/schema.js';
interface PinOverlayProps {
    comments: CommentPin[];
    pendingAnchor: CommentAnchor | null;
    onCancelPending: () => void;
    onCreateComment: (anchor: CommentAnchor, body: string) => Promise<void>;
    onReplyComment: (commentId: string, body: string) => Promise<void>;
}
export declare const PinOverlay: React.FC<PinOverlayProps>;
export {};
