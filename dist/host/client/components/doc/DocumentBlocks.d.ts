import type { Editor } from '@tiptap/react';
import React from 'react';
interface DocumentBlocksProps {
    editor: Editor | null;
    onComment: (blockId: string) => void;
    children: React.ReactNode;
}
export declare const DocumentBlocks: React.FC<DocumentBlocksProps>;
export {};
