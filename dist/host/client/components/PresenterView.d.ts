import React from 'react';
import type { SlidesPayload } from '../../shared/schema.js';
type Point = [number, number];
type Stroke = {
    color: string;
    points: Point[];
};
export type PresenterSyncMessage = {
    type: 'AUDIENCE_READY' | 'AUDIENCE_LEFT' | 'PRESENTATION_END';
} | {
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
    stroke: Stroke;
} | {
    type: 'INK_RESET';
    slideId: string;
};
export declare function openAudienceWindow(artifact: {
    id: string;
    sessionId: string;
}, index: number, standalone?: boolean): Window | null;
interface PresenterViewProps {
    artifactId: string;
    title: string;
    payload: SlidesPayload;
    autoWhiteboards?: Record<string, unknown>;
    role: 'presenter' | 'audience';
    inline?: boolean;
    mirror?: boolean;
    initialSlideIndex?: number;
    onOpenAudience?: (index: number) => Window | null;
    onSelectSlide?: (slideId: string) => void;
    onClose?: () => void;
}
export declare const PresenterView: React.FC<PresenterViewProps>;
export {};
