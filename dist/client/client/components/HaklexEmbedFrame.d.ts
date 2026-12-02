import React from 'react';
export interface HaklexEmbedFrameProps {
    mode: 'document' | 'whiteboard';
    artifactId: string;
    title: string;
    state: unknown;
    onEmbedMessage: (msg: Record<string, unknown>) => void;
}
export declare const HaklexEmbedFrame: React.FC<HaklexEmbedFrameProps>;
