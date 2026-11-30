import type { SlidesPayload } from '../../shared/schema.js';
/**
 * Pure TypeScript client-side exporter producing an editable `.pptx` file
 * via `pptxgenjs`, skipping hidden slides and attaching speaker notes.
 */
export declare function exportSlidesToPptx(title: string, payload: SlidesPayload): Promise<void>;
