import type { CommentAnchor } from '../../src/shared/schema.js';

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

export function getCommentSelection(root: HTMLElement): { anchor: BlockAnchor; rect: DOMRect } | null {
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
  const range = selection.getRangeAt(0);
  const block = findCommentBlock(root, range.startContainer);
  if (!block?.dataset.blockId || findCommentBlock(root, range.endContainer) !== block) return null;
  const text = range.toString();
  const quote = text.trim().slice(0, 240);
  if (!quote) return null;
  const prefix = document.createRange();
  prefix.selectNodeContents(block);
  prefix.setEnd(range.startContainer, range.startOffset);
  return {
    anchor: { kind: 'block', blockId: block.dataset.blockId, quote, textOffset: prefix.toString().length + text.indexOf(quote) },
    rect: range.getBoundingClientRect(),
  };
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
