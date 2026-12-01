import React from 'react';
import type { DocAsk, DocRef } from '../../shared/schema.js';
export declare const MathExpr: React.FC<{
    tex: string;
    display?: boolean;
}>;
interface ChartSeriesDef {
    key: string;
    label?: string;
    color?: string;
}
interface ChartRefLine {
    y?: number;
    label?: string;
    color?: string;
}
export interface ArtideckChartSpec {
    version?: number;
    type?: 'bar' | 'line' | 'area' | 'pie';
    title?: string;
    subtitle?: string;
    x?: string;
    series?: ChartSeriesDef[];
    highlight?: string;
    stacked?: boolean;
    format?: {
        unit?: string;
        decimals?: number;
    };
    refs?: ChartRefLine[];
    data?: Array<Record<string, unknown>>;
}
export declare const ChartRenderer: React.FC<{
    spec?: Record<string, unknown>;
}>;
export declare const MermaidRenderer: React.FC<{
    code: string;
}>;
export declare const ExcalidrawRenderer: React.FC<{
    scene: Record<string, unknown>;
    frameId?: string;
    title?: string;
    onOpenFull?: () => void;
}>;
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
export {};
