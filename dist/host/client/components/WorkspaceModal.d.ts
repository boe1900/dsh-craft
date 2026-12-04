import React from 'react';
import type { CraftClientApi } from '../hooks/useArtifactSync.js';
export interface WorkspaceSurfaceProps {
    client: CraftClientApi;
    artifactId: string;
    compact?: boolean;
    standalone?: boolean;
    audienceSlideIndex?: number;
    whiteboardFrameId?: string;
    onClose?: () => void;
    onExpandModal?: () => void;
}
export declare const WorkspaceSurface: React.FC<WorkspaceSurfaceProps>;
interface WorkspaceModalProps {
    client: CraftClientApi;
    artifactId: string;
    onClose: () => void;
}
export declare const WorkspaceModal: React.FC<WorkspaceModalProps>;
export {};
