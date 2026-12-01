import React from 'react';
import type { Slide, SlidesPayload } from '../../shared/schema.js';
export type PresenterSyncMessage = {
    type: 'SYNC_STATE';
    slideIndex: number;
    stepIndex: number;
} | {
    type: 'LASER';
    point: {
        x: number;
        y: number;
    } | null;
} | {
    type: 'INK_ADD';
    slideId: string;
    stroke: {
        color: string;
        points: Array<[number, number]>;
    };
} | {
    type: 'INK_RESET';
    slideId: string;
};
interface PresenterViewProps {
    artifactId: string;
    title: string;
    payload: SlidesPayload;
    autoWhiteboards?: Record<string, unknown>;
    role: 'presenter' | 'audience';
    initialSlideIndex?: number;
    onClose?: () => void;
}
export declare function getSlideMaxSteps(slide: Slide): number;
export declare const SlideStaticStage: React.FC<{
    slide: Slide;
    payload: SlidesPayload;
    stepIndex: number;
    autoWhiteboards?: Record<string, unknown>;
    laser?: {
        x: number;
        y: number;
    } | null;
    inkStrokes?: Array<{
        color: string;
        points: Array<[number, number]>;
    }>;
}>;
export declare const PresenterView: React.FC<PresenterViewProps>;
export {};
