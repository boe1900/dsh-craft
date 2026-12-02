import React from 'react';
import type { UserEditOperation } from '../../shared/protocol.js';
import type { Artifact, CommentAnchor, DocumentPayload } from '../../shared/schema.js';
interface DocumentViewProps {
    artifact: Artifact;
    payload: DocumentPayload;
    standalone: boolean;
    commentPanelOpen: boolean;
    frameRef: {
        current: HTMLIFrameElement | null;
    };
    autoWhiteboards?: Record<string, unknown>;
    onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
    onRequestComment: (anchor: CommentAnchor) => void;
    onOpenComment: (commentId: string) => void;
    onDismissComments: () => void;
    onOpenReferencedArtifact?: (ids: string[], kind: Artifact['payload']['kind']) => Promise<boolean>;
}
export declare const DocumentView: React.FC<DocumentViewProps>;
export {};
