import React from 'react';
import type { UserEditOperation } from '../../shared/protocol.js';
import type { Artifact, CommentAnchor, DocumentPayload } from '../../shared/schema.js';
export interface DocumentCommentPosition {
    commentId: string;
    point: {
        x: number;
        y: number;
    } | null;
}
interface DocumentViewProps {
    artifact: Artifact;
    payload: DocumentPayload;
    standalone: boolean;
    commentPanelOpen: boolean;
    focusedCommentId?: string;
    focusedCommentBlockId?: string;
    frameRef: {
        current: HTMLIFrameElement | null;
    };
    autoWhiteboards?: Record<string, unknown>;
    onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
    onRequestComment: (anchor: CommentAnchor) => void;
    onOpenComment: (commentId: string, blockId?: string) => void;
    onCommentPosition: (position: DocumentCommentPosition) => void;
    onDismissComments: () => void;
    onOpenReferencedArtifact?: (ids: string[], kind: Artifact['payload']['kind'], frameId?: string) => Promise<boolean>;
}
export declare const DocumentView: React.FC<DocumentViewProps>;
export {};
