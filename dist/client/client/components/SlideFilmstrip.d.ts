import React from 'react';
import type { Slide, SlidesPayload } from '../../shared/schema.js';
interface SlideFilmstripProps {
    slides: Slide[];
    payload: SlidesPayload;
    currentId: string;
    onSelect: (id: string) => void;
    autoWhiteboards?: Record<string, unknown>;
    overflowSlides?: ReadonlySet<string>;
}
export declare const SlideFilmstrip: React.FC<SlideFilmstripProps>;
export {};
