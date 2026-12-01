import type { DocRef, VerifyClaim, VerifyGap, VerifyPayload } from './schema.js';
export declare function parseVerifyXml(xml: string, readEvidence?: (relSrc: string) => string | undefined): {
    title?: string;
    summaryXml?: string;
    linkedArtifactIds: string[];
    refs: DocRef[];
    claims: VerifyClaim[];
    gaps: VerifyGap[];
};
export declare function serializeVerifyToXml(payload: VerifyPayload, title?: string): string;
