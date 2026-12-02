import React from 'react';
export interface ExcalidrawElementLike {
    id: string;
    type: string;
    x: number;
    y: number;
    width?: number;
    height?: number;
    strokeColor?: string;
    backgroundColor?: string;
    strokeWidth?: number;
    strokeStyle?: string;
    opacity?: number;
    isDeleted?: boolean;
    frameId?: string | null;
    name?: string;
    text?: string;
    fontSize?: number;
    containerId?: string | null;
    points?: Array<[number, number]>;
    startArrowhead?: string | null;
    endArrowhead?: string | null;
    svg?: string;
    richText?: {
        root?: {
            children?: Array<{
                type?: string;
                children?: Array<{
                    type?: string;
                    text?: string;
                    children?: Array<{
                        text?: string;
                    }>;
                }>;
            }>;
        };
    };
    content?: ExcalidrawElementLike['richText'];
}
export declare function extractExcalidrawElements(scene: Record<string, unknown> | undefined, frameId?: string): ExcalidrawElementLike[];
export declare function computeExcalidrawBounds(elements: ExcalidrawElementLike[]): {
    vbX: number;
    vbY: number;
    vbW: number;
    vbH: number;
};
export declare const ExcalidrawSvgLayers: React.FC<{
    elements: ExcalidrawElementLike[];
    selectedId?: string | null;
    markerId?: string;
    onElementMouseDown?: (e: React.MouseEvent, el: ExcalidrawElementLike) => void;
    onCommentElement?: (elementId: string, label: string) => void;
    commentedElementIds?: ReadonlySet<string>;
    onElementDoubleClick?: (e: React.MouseEvent, el: ExcalidrawElementLike) => void;
}>;
