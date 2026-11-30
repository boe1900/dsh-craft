import type { Artifact, CommentAnchor, DiagnosticItem } from './schema.js';
export declare const CRAFT_RPC_CHANNEL = "/dsh-craft";
export declare const CRAFT_TOOLS: readonly ["artifact_create", "artifact_get", "artifact_patch_slides", "artifact_update_html", "artifact_patch_doc", "artifact_resolve_comments"];
export type CraftToolName = (typeof CRAFT_TOOLS)[number];
export type CraftRpcResult<T> = {
    status: 'ok';
    data: T;
} | {
    status: 'error';
    error: {
        code: string;
        message: string;
        latestArtifact?: Artifact;
    };
};
export interface UserEditOperation {
    sessionId: string;
    artifactId: string;
    expectedRev: number;
    mutation: {
        kind: 'slides_edit';
        slideId: string;
        patch: Record<string, unknown>;
    } | {
        kind: 'slides_block_edit';
        slideId: string;
        blockId: string;
        patch: Record<string, unknown>;
    } | {
        kind: 'slides_reorder';
        slideIds: string[];
    } | {
        kind: 'doc_block_edit';
        blockId: string;
        markdown: string;
    } | {
        kind: 'doc_ask_select';
        blockId: string;
        askId: string;
        chosenValue: string;
    } | {
        kind: 'doc_question_select';
        blockId: string;
        chosenOption: string;
    } | {
        kind: 'html_control_state';
        controlState: Record<string, string | number | boolean>;
    } | {
        kind: 'html_tweak_values';
        tweakValues: Record<string, string | number | boolean>;
    };
}
export interface SubmitFeedbackRequest {
    sessionId: string;
    artifactId: string;
    expectedRev: number;
    newComments?: Array<{
        anchor: CommentAnchor;
        body: string;
    }>;
    replyToComment?: {
        commentId: string;
        body: string;
    };
}
export interface ReportRuntimeDiagnosticsRequest {
    sessionId: string;
    artifactId: string;
    rev: number;
    issues: DiagnosticItem[];
}
