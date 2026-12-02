import React from 'react';
import type { UserEditOperation } from '../../shared/protocol.js';
import type { Artifact, CommentAnchor, WhiteboardPayload } from '../../shared/schema.js';
interface WhiteboardViewProps {
    artifact: Artifact;
    payload: WhiteboardPayload;
    pinMode: boolean;
    onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
    onRequestComment: (anchor: CommentAnchor) => void;
    onOpenComment: (commentId: string) => void;
    onTogglePinMode?: () => void;
}
export declare const WhiteboardView: React.FC<WhiteboardViewProps>;
export {};
