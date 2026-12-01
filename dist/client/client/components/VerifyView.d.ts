import React from 'react';
import type { UserEditOperation } from '../../shared/protocol.js';
import type { Artifact, CommentAnchor, VerifyPayload } from '../../shared/schema.js';
interface VerifyViewProps {
    artifact: Artifact;
    payload: VerifyPayload;
    onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
    onRequestComment: (anchor: CommentAnchor) => void;
    onOpenReferencedArtifact?: (artifactId: string) => void;
}
export declare const VerifyView: React.FC<VerifyViewProps>;
export {};
