import React from 'react';
import type { UserEditOperation } from '../../shared/protocol.js';
import type { Artifact, CommentAnchor, WhiteboardPayload } from '../../shared/schema.js';
interface WhiteboardViewProps {
    artifact: Artifact;
    payload: WhiteboardPayload;
    pinMode: boolean;
    location?: {
        pageId: string;
        commentId: string;
    };
    focusFrameId?: string;
    onToggleComments: () => void;
    onChangePage: () => void;
    onCommitEdit: (mutation: UserEditOperation['mutation'], expectedRev?: number) => Promise<Artifact | null>;
    onRequestComment: (anchor: CommentAnchor) => void;
    onOpenComment: (commentId: string) => void;
    onTogglePinMode?: () => void;
}
export declare const WhiteboardView: React.FC<WhiteboardViewProps>;
export {};
