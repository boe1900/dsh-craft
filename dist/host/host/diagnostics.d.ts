import type { Artifact, DiagnosticItem, HumanChangeEntry, Slide } from '../shared/schema.js';
export type ArtifactLookup = (artifactId: string) => Artifact | undefined;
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
