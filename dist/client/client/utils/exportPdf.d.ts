import type { SlidesPayload } from '../../shared/schema.js';
/**
 * Print-based PDF exporter using dedicated 1280×720 page breaks and skipping hidden slides.
 */
export declare function exportSlidesToPdf(title: string, payload: SlidesPayload): void;
