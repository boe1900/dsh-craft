import type { Artifact, CommentAnchor, DiagnosticItem, InspectorTweak, SlideBlock } from './schema.js';
export declare const CRAFT_RPC_CHANNEL = "/dsh-craft";
export declare const CRAFT_DOCUMD_VIEWER_PATH = "/dsh-craft-documd";
export declare const CRAFT_DOCUMENT_ASSET_PATH = "/dsh-craft-document";
export declare const CRAFT_PPT_MASTER_ASSET_PATH = "/dsh-craft-ppt-master";
export declare const ACTIVE_ARTIFACT_KINDS: readonly ["slides", "html", "document"];
export declare function isActiveArtifactKind(kind: string): boolean;
export declare const CRAFT_TOOLS: readonly ["artifact_create", "artifact_get", "artifact_patch_slides", "artifact_ppt_master", "artifact_update_html", "artifact_patch_doc", "artifact_resolve_comments"];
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
        free?: true;
    } | {
        kind: 'slides_block_add';
        slideId: string;
        block: SlideBlock;
    } | {
        kind: 'slides_reorder';
        slideIds: string[];
    } | {
        kind: 'slides_xml_replace';
        xml: string;
    } | {
        kind: 'html_control_state';
        controlState: Record<string, string | number | boolean>;
    } | {
        kind: 'html_tweak_values';
        tweakValues: Record<string, string | number | boolean>;
    } | {
        kind: 'artboard_select';
        variantId: string;
        groupId?: string;
    } | {
        kind: 'artboard_select_page';
        pageId: string;
    } | {
        kind: 'artboard_withdraw';
    } | {
        kind: 'artboard_inspector_tweak';
        tweak: InspectorTweak;
    } | {
        kind: 'artboard_remove_element';
        variantId: string;
        selector: string;
        text?: string;
    } | {
        kind: 'verify_claim_verdict';
        claimId: string;
        verdict: 'pending' | 'pass' | 'reject' | 'waive';
    } | {
        kind: 'verify_gap_waive';
        gapId: string;
        waived: boolean;
    } | {
        kind: 'verify_overall_verdict';
        verdict: 'pending' | 'pass' | 'reject';
    } | {
        kind: 'verify_xml_replace';
        xml: string;
    };
}
export interface SubmitFeedbackRequest {
    sessionId: string;
    artifactId: string;
    expectedRev: number;
    action?: 'submit' | 'withdraw';
    selectedVariantId?: string;
    overallVerdict?: 'pending' | 'pass' | 'reject';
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
