import React from 'react';
import type { DocRef } from '../../shared/schema.js';
export interface RichInlineContext {
    onOpenRef?: (ref: DocRef) => void;
    onJumpFootnote?: (refNum: string) => void;
}
export declare const RichInlineXml: React.FC<{
    xml: string;
    ctx: RichInlineContext;
}>;
