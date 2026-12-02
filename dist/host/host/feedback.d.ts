import type { Context } from '@deepseek-ai/cordis';
import type { Artifact, DocBlock } from '../shared/schema.js';
export declare function getPendingDocumentAsks(blocks: DocBlock[]): {
    blockId: string;
    askId: string;
    chosenValue: string;
}[];
/**
 * Construct a compact, actionable feedback notice for the active Agent turn.
 */
export declare function buildFeedbackNoticeText(artifact: Artifact): string;
/**
 * Wake the owning DSH Agent session using followup (when idle) or inject/steer (when active).
 */
export declare function deliverFeedbackWake(ctx: Context, artifact: Artifact): Promise<{
    delivered: boolean;
    mode?: 'followup' | 'inject' | 'steer';
}>;
