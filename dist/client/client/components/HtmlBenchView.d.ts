import React from 'react';
import type { UserEditOperation } from '../../shared/protocol.js';
import type { Artifact, CommentAnchor, DiagnosticItem, HtmlBenchPayload } from '../../shared/schema.js';
interface HtmlBenchViewProps {
    artifact: Artifact;
    payload: HtmlBenchPayload;
    pinMode: boolean;
    onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
    frameRef: React.RefObject<HTMLIFrameElement>;
    onTogglePick: () => void;
    onToggleComments: () => void;
    onAddFeedback: (anchor: CommentAnchor, body: string) => Promise<Artifact | null>;
    onSubmitFeedback: (expectedRev?: number) => Promise<void>;
    onReportDiagnostics: (issues: DiagnosticItem[]) => Promise<void>;
}
export declare const HtmlBenchView: React.FC<HtmlBenchViewProps>;
export {};
