import React from 'react';
export declare const ExcalidrawRenderer: React.FC<{
    scene: Record<string, unknown>;
    frameId?: string;
    title?: string;
    onOpenFull?: () => void;
    onCommentElement?: (id: string, label: string) => void;
    commentedElementIds?: ReadonlySet<string>;
}>;
