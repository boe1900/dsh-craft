import React from 'react';
import type { UserEditOperation } from '../../shared/protocol.js';
import type { Artifact, CommentAnchor, DiagnosticItem, SlidesPayload } from '../../shared/schema.js';
interface SlidesViewProps {
    artifact: Artifact;
    payload: SlidesPayload;
    onEnterPlayback: () => void;
    onToggleAdjustments: () => void;
    autoWhiteboards?: Record<string, unknown>;
    standalone?: boolean;
    selectedSlideId: string | null;
    selectedBlockId: string | null;
    onSelectSlide: (slideId: string) => void;
    onSelectBlock: (blockId: string | null) => void;
    onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
    onRequestComment: (anchor: CommentAnchor) => void;
    onOpenComments: () => void;
    onReportDiagnostics: (issues: DiagnosticItem[]) => Promise<void>;
    onExportPptMaster: (artifactId: string, snapshot: string) => Promise<string>;
    onOpenReferencedArtifact?: (artifactId: string) => void;
}
export declare const SlidesView: React.FC<SlidesViewProps>;
export {};
