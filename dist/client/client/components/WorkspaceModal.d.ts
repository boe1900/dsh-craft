import React from 'react';
import type { CraftClientApi } from '../hooks/useArtifactSync.js';
interface WorkspaceModalProps {
    client: CraftClientApi;
    artifactId: string;
    onClose: () => void;
}
export declare const WorkspaceModal: React.FC<WorkspaceModalProps>;
export {};
