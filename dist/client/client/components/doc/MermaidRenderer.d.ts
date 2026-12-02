import React from 'react';
export declare const MermaidRenderer: React.FC<{
    code: string;
    caption?: string;
    controls?: boolean;
    onSaveCode?: (nextCode: string) => void;
    onCommentElement?: (id: string, label: string) => void;
    commentedElementIds?: ReadonlySet<string>;
}>;
