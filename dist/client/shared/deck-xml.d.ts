import type { Slide, SlideGroup, SlidesPayload } from './schema.js';
export declare function parseDeckXml(xml: string): {
    title?: string;
    aspectRatio: '16:9' | '4:3';
    themePreset: 'paper' | 'mono';
    theme: 'auto' | 'light' | 'dark';
    accentColor: string;
    groups: SlideGroup[];
    slides: Slide[];
};
export declare function serializeSlidesToXml(payload: SlidesPayload, title?: string): string;
