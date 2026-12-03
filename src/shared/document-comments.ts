import { DocumentTextRangeSchema } from './schema.js';

export function getDocumentCommentBlockIds(anchor: Record<string, unknown>): string[] {
  if (anchor.kind !== 'block' || typeof anchor.blockId !== 'string') return [];
  const ranges = DocumentTextRangeSchema.array().safeParse(anchor.textRanges);
  return [...new Set([anchor.blockId, ...(ranges.success ? ranges.data.map(({ blockId }) => blockId) : [])])];
}
