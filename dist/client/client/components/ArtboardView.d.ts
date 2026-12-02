import React from 'react';
import type { UserEditOperation } from '../../shared/protocol.js';
import type { ArtboardPayload, Artifact, CommentAnchor, DiagnosticItem } from '../../shared/schema.js';
interface ArtboardViewProps {
    artifact: Artifact;
    payload: ArtboardPayload;
    pinMode: boolean;
    onTogglePinMode: () => void;
    onSubmitRound: () => Promise<void>;
    submitting: boolean;
    onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
    onRequestComment: (anchor: CommentAnchor) => void;
    onReportDiagnostics: (issues: DiagnosticItem[]) => Promise<void>;
}
export declare const ArtboardView: React.FC<ArtboardViewProps>;
export {};
