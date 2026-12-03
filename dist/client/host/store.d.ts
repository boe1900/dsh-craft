import { type Artifact, type ArtifactPayloadInput, type CommentAnchor, type CommentReplyInput, type DiagnosticItem, type DocPatchOp, type HumanChangeEntry, type SlidePatchOp, type SlidesPayload, type VerifyClaim, type VerifyGap } from '../shared/schema.js';
import type { ReportRuntimeDiagnosticsRequest, SubmitFeedbackRequest, UserEditOperation } from '../shared/protocol.js';
export declare class ConflictError extends Error {
    readonly code = "CONFLICT";
    readonly latestArtifact: Artifact;
    constructor(message: string, latestArtifact: Artifact);
}
export declare class UnconsumedHumanEditsError extends Error {
    readonly code = "E_UNCONSUMED_HUMAN_EDITS";
    readonly changes: HumanChangeEntry[];
    constructor(artifactId: string, changes: HumanChangeEntry[]);
}
export declare class UnreadCommentError extends Error {
    readonly code = "E_REJECT_OPEN";
    constructor(message: string);
}
export interface StoreListener {
    (artifact: Artifact): void;
}
export declare class ArtifactStore {
    readonly workspaceDir: string;
    private readonly rootDir;
    private readonly cache;
    private readonly listeners;
    private readonly artifactWrites;
    constructor(workspaceRoot: string, artifactsSubdir?: string);
    get baseDir(): string;
    documentPaths(artifactId: string): {
        xmlPath: string;
        draftXmlPath: string;
    };
    onUpdate(listener: StoreListener): () => void;
    private emitUpdate;
    private lookupSync;
    read(artifactId: string): Promise<Artifact | undefined>;
    require(artifactId: string): Promise<Artifact>;
    listBySession(sessionId?: string): Promise<Artifact[]>;
    private writeAtomic;
    private finalizeAgentArtifact;
    create(input: {
        id?: string;
        sessionId: string;
        title: string;
        payload: ArtifactPayloadInput;
    }): Promise<{
        artifact: Artifact;
        warnings: DiagnosticItem[];
    }>;
    getForAgent(artifactId: string, ackHumanChanges?: boolean): Promise<{
        artifact: Artifact;
        snapshotRev: number;
        unconsumedHumanChanges: HumanChangeEntry[];
    }>;
    private assertSourceRevision;
    patchSlides(input: {
        artifactId: string;
        ops?: SlidePatchOp[];
        xml?: string;
        pptMasterDeck?: SlidesPayload;
        replyToComments?: CommentReplyInput[];
        snapshotRev?: number;
        overwriteReason?: string;
    }): Promise<{
        artifact: Artifact;
        warnings: DiagnosticItem[];
    }>;
    updateHtml(input: {
        artifactId: string;
        variantId?: string;
        html: string;
        sharedTokensCss?: string;
        replyToComments?: CommentReplyInput[];
        snapshotRev?: number;
    }): Promise<{
        artifact: Artifact;
        warnings: DiagnosticItem[];
    }>;
    patchDoc(input: {
        artifactId: string;
        ops?: DocPatchOp[];
        xml?: string;
        noteAsks?: Array<{
            blockId: string;
            askId: string;
        }>;
        replyToComments?: CommentReplyInput[];
        snapshotRev?: number;
        overwriteReason?: string;
    }): Promise<{
        artifact: Artifact;
        warnings: DiagnosticItem[];
    }>;
    patchWhiteboard(input: {
        artifactId: string;
        sceneFromFile?: {
            id: string;
            scene: Record<string, unknown>;
        };
        upsertPages?: Array<{
            id: string;
            name: string;
            scene: Record<string, unknown>;
        }>;
        deletePageIds?: string[];
        activePageId?: string;
        replyToComments?: CommentReplyInput[];
        snapshotRev?: number;
        overwriteReason?: string;
    }): Promise<{
        artifact: Artifact;
        warnings: DiagnosticItem[];
    }>;
    patchVerify(input: {
        artifactId: string;
        upsertClaims?: VerifyClaim[];
        upsertGaps?: VerifyGap[];
        builtUrlOrHtml?: string;
        replyToComments?: CommentReplyInput[];
        snapshotRev?: number;
    }): Promise<{
        artifact: Artifact;
        warnings: DiagnosticItem[];
    }>;
    resolveComments(input: {
        artifactId: string;
        snapshotRev?: number;
        resolutions: Array<{
            commentId: string;
            reply: string;
        }>;
    }): Promise<Artifact>;
    applyUserEdit(req: UserEditOperation): Promise<Artifact>;
    addComment(input: {
        artifactId: string;
        expectedRev: number;
        anchor: CommentAnchor;
        body: string;
    }): Promise<Artifact>;
    replyCommentAsUser(input: {
        artifactId: string;
        expectedRev: number;
        commentId: string;
        body: string;
    }): Promise<Artifact>;
    deleteComment(input: {
        artifactId: string;
        expectedRev: number;
        commentId: string;
    }): Promise<Artifact>;
    applyFeedbackSubmission(req: SubmitFeedbackRequest): Promise<Artifact>;
    reportRuntimeDiagnostics(req: ReportRuntimeDiagnosticsRequest): Promise<Artifact>;
}
