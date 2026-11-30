import React from 'react';
import type { SlideBlock, SlideBlockStyle, TweakControlDef } from '../../shared/schema.js';
interface SlideLookPanelProps {
    block: SlideBlock | null;
    onChangeStyle: (patch: Partial<SlideBlockStyle>) => void;
}
export declare const SlideLookPanel: React.FC<SlideLookPanelProps>;
interface HtmlTweaksPanelProps {
    schema: Record<string, TweakControlDef>;
    values: Record<string, string | number | boolean>;
    onChange: (nextValues: Record<string, string | number | boolean>) => void;
    onReset: () => void;
}
export declare const HtmlTweaksPanel: React.FC<HtmlTweaksPanelProps>;
export {};
