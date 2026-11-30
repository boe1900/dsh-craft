import React from 'react';
import type { UserEditOperation } from '../../shared/protocol.js';
import type { Artifact, CommentAnchor, DiagnosticItem, HtmlBenchPayload } from '../../shared/schema.js';
interface HtmlBenchViewProps {
    artifact: Artifact;
    payload: HtmlBenchPayload;
    pinMode: boolean;
    onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
    onRequestComment: (anchor: CommentAnchor) => void;
    onReportDiagnostics: (issues: DiagnosticItem[]) => Promise<void>;
}
export declare const HtmlBenchView: React.FC<HtmlBenchViewProps>;
export {};
