import React from 'react';
import type { DocAsk, DocRef } from '../../../shared/schema.js';
export interface RichInlineContext {
    asks?: DocAsk[];
    embeddedWhiteboards?: Record<string, unknown>;
    onSelectAsk?: (askId: string, chosenValue: string) => void;
    onOpenRef?: (ref: DocRef) => void;
    onJumpFootnote?: (refNum: string) => void;
}
export declare const RichInlineXml: React.FC<{
    xml: string;
    ctx: RichInlineContext;
}>;
