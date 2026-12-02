import type { SlidesPayload } from '../../shared/schema.js';
export declare function exportSlidePages(title: string, payload: SlidesPayload, format: 'pdf' | 'step-pdf' | 'png', autoWhiteboards?: Record<string, unknown>): Promise<void>;
