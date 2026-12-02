import React from 'react';
export interface HaklexEmbedFrameProps {
    mode: 'document' | 'whiteboard';
    artifactId: string;
    title: string;
    state: unknown;
    frameRef?: {
        current: HTMLIFrameElement | null;
    };
    onEmbedMessage: (msg: Record<string, unknown>) => void;
}
export declare const HaklexEmbedFrame: React.FC<HaklexEmbedFrameProps>;
