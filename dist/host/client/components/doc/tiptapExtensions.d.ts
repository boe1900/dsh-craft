import React from 'react';
import { Extension, Mark, Node } from '@tiptap/core';
import { PluginKey } from '@tiptap/pm/state';
import type { CommentAnchor, CommentPin, DocAsk, DocRef } from '../../../shared/schema.js';
export declare const DocAnnotationsContext: React.Context<{
    comments: CommentPin[];
    onRequestComment: (anchor: CommentAnchor) => void;
    whiteboards: Record<string, unknown>;
} | null>;
export interface DocEditorBridge {
    getWhiteboards: () => Record<string, unknown>;
    getAsks?: () => DocAsk[];
    onSelectAsk: (blockId: string, askId: string, chosenValue: string) => void;
    onOpenRef: (ref: DocRef) => void;
    onJumpFootnote: (refNum: string) => void;
}
export declare const UnderlineMark: Mark<any, any>;
export declare const HighlightMark: Mark<any, any>;
export declare const SafeLinkMark: Mark<any, any>;
export declare const docCommentBlocksKey: PluginKey<ReadonlySet<string>>;
export declare const ArtideckBlockAttrExtension: Extension<any, any>;
export declare function createArtideckExtensions(bridgeRef: React.MutableRefObject<DocEditorBridge>): (Mark<any, any> | Node<any, any> | Extension<any, any>)[];
