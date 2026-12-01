import type { Artifact, DiagnosticItem, HumanChangeEntry, Slide, VerifyClaim } from '../shared/schema.js';
export type ArtifactLookup = (artifactId: string) => Artifact | undefined;
/**
 * Normalize Verify claims before persistence: if an agent-judged claim declares
 * copiedScalars that do not appear verbatim in rawOutput, or lacks rawOutput/from,
 * downgrade status to 'unverified' and emit E_VERIFY_UNANCHORED.
 */
export declare function validateVerifyClaims(claims: VerifyClaim[]): {
    normalizedClaims: VerifyClaim[];
    issues: DiagnosticItem[];
};
/**
 * Run synchronous static validation across any Artifact payload.
 * Runtime browser checks (slide overflow, iframe errors) are merged separately
 * under `artifact.diagnostics.runtimeIssues`.
 */
export declare function runStaticDiagnostics(artifact: Artifact, lookup?: ArtifactLookup): DiagnosticItem[];
/**
 * Compare a slide before/after an Agent patch against human edits to detect
 * accidental overwrites (W_HUMAN_EDIT_OVERWRITTEN).
 */
export declare function detectSlideHumanOverwrites(pendingHumanChanges: HumanChangeEntry[], slideId: string, nextSlide: Slide | null): DiagnosticItem[];
