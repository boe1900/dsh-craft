import type { Artifact, CommentAnchor, DiagnosticItem, InspectorTweak, SlideBlock } from './schema.js';
export declare const CRAFT_RPC_CHANNEL = "/dsh-craft";
export declare const CRAFT_EMBED_API_ROUTE = "/dsh-craft/embed";
export declare const CRAFT_EMBED_WEB_PATH = "/dsh-craft-embed";
export declare const CRAFT_DOCUMENT_WEB_PATH = "/document";
export declare const CRAFT_WHITEBOARD_WEB_PATH = "/whiteboard";
export declare const CRAFT_SLIDES_WEB_PATH = "/slides";
export declare const CRAFT_PPT_MASTER_ASSET_PATH = "/dsh-craft-ppt-master";
export declare const CRAFT_HTML_WEB_PATH = "/html";
export declare const CRAFT_ARTIFACT_WEB_PATHS: readonly ["/document", "/whiteboard", "/slides", "/html"];
export declare const ACTIVE_ARTIFACT_KINDS: readonly ["slides", "html", "document", "whiteboard"];
export declare function isActiveArtifactKind(kind: string): boolean;
export declare const CRAFT_TOOLS: readonly ["artifact_create", "artifact_get", "artifact_patch_slides", "artifact_ppt_master", "artifact_update_html", "artifact_patch_doc", "artifact_patch_whiteboard", "artifact_resolve_comments"];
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
        kind: 'doc_block_edit';
        blockId: string;
        markdown: string;
    } | {
        kind: 'doc_ask_select';
        blockId: string;
        askId: string;
        chosenValue: string;
    } | {
        kind: 'doc_xml_replace';
        xml: string;
    } | {
        kind: 'doc_attach_whiteboard';
        whiteboardId: string;
        scene: Record<string, unknown>;
    } | {
        kind: 'whiteboard_select_page';
        pageId: string;
    } | {
        kind: 'whiteboard_add_page';
        pageId: string;
        name: string;
    } | {
        kind: 'whiteboard_scene_update';
        pageId: string;
        scene: Record<string, unknown>;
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
