import { DocumentDiagramAnchorSchema, DocumentTextRangeSchema, type CommentAnchor } from '../../src/shared/schema.js';

type BlockAnchor = Extract<CommentAnchor, { kind: 'block' }>;

export function findCommentBlock(root: HTMLElement, node: Node | null): HTMLElement | null {
  if (!node || !root.contains(node)) return null;
  const element = node instanceof Element ? node : node.parentElement;
  let block = element?.closest<HTMLElement>('[data-block-id]') ?? null;
  while (block && block !== root && root.contains(block)) {
    const parent = block.parentElement?.closest<HTMLElement>('[data-block-id]');
    if (!parent || parent === root || !root.contains(parent)) return block;
    block = parent;
  }
  return null;
}

export function getCommentSelection(root: HTMLElement): { anchor: BlockAnchor; rect: DOMRect; text: string } | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0);
  const block = findCommentBlock(root, range.startContainer);
  const finalBlock = findCommentBlock(root, range.endContainer);
  if (!block?.dataset.blockId || !finalBlock) return null;
  const text = range.toString();
  const quote = text.trim().slice(0, 240);
  if (!quote) return null;
  const blocks = block === finalBlock ? [block] : [...root.querySelectorAll<HTMLElement>('[data-block-id]')]
    .filter((element) => range.intersectsNode(element) && findCommentBlock(root, element) === element);
  const textRanges = blocks.flatMap((element) => {
    const blockId = element.dataset.blockId;
    if (!blockId) return [];
    const part = document.createRange();
    part.selectNodeContents(element);
    if (element === block) part.setStart(range.startContainer, range.startOffset);
    if (element === finalBlock) part.setEnd(range.endContainer, range.endOffset);
    const selected = part.toString();
    const snippet = selected.trim().slice(0, 240);
    if (!snippet) return [];
    const prefix = document.createRange();
    prefix.selectNodeContents(element);
    prefix.setEnd(part.startContainer, part.startOffset);
    return [{ blockId, quote: snippet, start: prefix.toString().length + selected.indexOf(snippet) }];
  });
  if (!textRanges.length) return null;
  return {
    anchor: { kind: 'block', blockId: textRanges[0]!.blockId, quote, textOffset: textRanges[0]!.start, textRanges },
    rect: range.getBoundingClientRect(),
    text,
  };
}

export function findCommentTarget(root: HTMLElement, anchor: Record<string, unknown>, preferredBlockId?: string) {
  const { blockId, quote, textOffset } = anchor;
  if (typeof blockId !== 'string') return null;
  const findBlock = (id: string) => root.querySelector<HTMLElement>(`[data-block-id="${CSS.escape(id)}"]`);
  const block = findBlock(blockId);
  if (!block) return null;
  const diagram = DocumentDiagramAnchorSchema.safeParse(anchor.diagram);
  if (diagram.success) {
    const element = block.querySelector<SVGElement>(
      `.dsh-diagram-inline [role="button"][data-mermaid-anchor="${CSS.escape(JSON.stringify(diagram.data))}"]`,
    );
    if (element) return { block, element, range: null, ranges: [] };
  }
  const target = anchor.target;
  if (target && typeof target === 'object' && 'kind' in target && target.kind === 'mermaid'
    && 'elementId' in target && typeof target.elementId === 'string') {
    const element = block.querySelector<SVGElement>(
      `.dsh-diagram-inline [role="button"][data-mermaid-element="${CSS.escape(target.elementId)}"]`,
    );
    return { block, element, range: null, ranges: [] };
  }
  if (diagram.success) return { block, element: null, range: null, ranges: [] };
  const selected = DocumentTextRangeSchema.array().safeParse(anchor.textRanges);
  const textRanges = selected.success ? selected.data : [];
  const ordered = preferredBlockId ? [
    ...textRanges.filter(({ blockId: id }) => id === preferredBlockId),
    ...textRanges.filter(({ blockId: id }) => id !== preferredBlockId),
  ] : textRanges;
  const ranges = ordered.flatMap(({ blockId: id, quote: snippet, start }) => {
    const element = findBlock(id);
    const range = element && snippet && locateCommentQuote(element, snippet, start);
    return range ? [range] : [];
  });
  if (ranges.length) return { block, element: null, range: ranges[0]!, ranges };
  const range = typeof quote === 'string' && quote
    ? locateCommentQuote(block, quote, typeof textOffset === 'number' ? textOffset : undefined)
    : null;
  return { block, element: null, range, ranges: range ? [range] : [] };
}

export function locateCommentQuote(block: HTMLElement, quote: string, textOffset?: number): Range | null {
  const text = block.textContent ?? '';
  const start = textOffset !== undefined && text.startsWith(quote, textOffset) ? textOffset : text.indexOf(quote);
  if (start === -1) return null;

  const end = start + quote.length;
  const range = document.createRange();
  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  let offset = 0;
  let hasStart = false;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const nextOffset = offset + (node.textContent?.length ?? 0);
    if (!hasStart && start < nextOffset) {
      range.setStart(node, start - offset);
      hasStart = true;
    }
    if (hasStart && end <= nextOffset) {
      range.setEnd(node, end - offset);
      return range;
    }
    offset = nextOffset;
  }
  return null;
}
