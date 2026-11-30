import React from 'react';
import type { CraftClientApi } from '../hooks/useArtifactSync.js';
export interface ArtifactSummaryMeta {
    artifactId: string;
    kind: string;
    title: string;
    rev?: number;
    itemCount?: number;
    openComments?: number;
    warningCount?: number;
}
interface ArtifactCardProps {
    client: CraftClientApi | null;
    meta: ArtifactSummaryMeta;
    phase: 'preparing' | 'start' | 'result';
    isError?: boolean;
    onOpenInRightSidebar?: (artifactId: string) => void;
}
export declare const ArtifactCard: React.FC<ArtifactCardProps>;
export {};
