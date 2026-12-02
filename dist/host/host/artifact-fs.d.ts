import { type Artifact, type ArtifactPayload } from '../shared/schema.js';
export type ArtifactKind = ArtifactPayload['kind'];
export declare const ARTIFACT_KINDS: readonly ArtifactKind[];
export declare function assertSafeSegment(id: string, label?: string): string;
export declare function artifactDirPath(rootDir: string, kind: ArtifactKind, artifactId: string): string;
export declare function readArtifactSync(rootDir: string, artifactId: string): Artifact | undefined;
export declare function readArtifactAsync(rootDir: string, artifactId: string): Promise<Artifact | undefined>;
export declare function listArtifactsOnDisk(rootDir: string, sessionId?: string): Promise<Artifact[]>;
export declare function writeArtifactSplitAtomic(rootDir: string, artifact: Artifact, deletedCommentId?: string): Promise<Artifact>;
