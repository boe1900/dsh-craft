import React from 'react';
import type { UserEditOperation } from '../../shared/protocol.js';
import type { Artifact, CommentAnchor, DocumentPayload } from '../../shared/schema.js';
interface DocumentViewProps {
    artifact: Artifact;
    payload: DocumentPayload;
    autoWhiteboards?: Record<string, unknown>;
    onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
    onRequestComment: (anchor: CommentAnchor) => void;
    onOpenReferencedArtifact?: (artifactId: string) => void;
}
export declare const DocumentView: React.FC<DocumentViewProps>;
export {};
