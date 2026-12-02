import React from 'react';
export declare const MermaidRenderer: React.FC<{
    code: string;
    caption?: string;
    onSaveCode?: (nextCode: string) => void;
    onCommentElement?: (id: string, label: string) => void;
    commentedElementIds?: ReadonlySet<string>;
}>;
