import React from 'react';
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
export {};
