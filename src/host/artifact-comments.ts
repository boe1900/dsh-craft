import { z } from 'zod';
import {
  CommentAnchorSchema,
  DocumentDiagramAnchorSchema,
  DocumentTextRangeSchema,
  type CommentAnchor,
  type CommentPin,
} from '../shared/schema.js';

const NativeMessageSchema = z.object({
  id: z.string(),
  author: z.enum(['human', 'agent']),
  text: z.string(),
  at: z.string(),
  deleted: z.boolean().optional(),
}).passthrough();

const NativeThreadSchema = z.object({
  id: z.string(),
  anchor: z.record(z.string(), z.unknown()),
  status: z.enum(['open', 'resolved']),
  statusAt: z.string().optional(),
  statusBy: z.enum(['human', 'agent']).optional(),
  messages: z.array(NativeMessageSchema),
}).passthrough();

type NativeMessage = z.infer<typeof NativeMessageSchema>;
type NativeAnchor = Record<string, unknown>;
type NativeKind = 'document' | 'whiteboard' | 'html' | 'slides';
export type ArtifactCommentState = Record<string, Pick<CommentPin, 'waitingOn' | 'unreadByAgent' | 'orphan'> & {
  target?: Extract<CommentAnchor, { kind: 'block' }>['target'];
  anchor?: CommentAnchor;
}>;

const NativeDocumentAnchor = z.object({
  blockId: z.string(),
  quote: z.string().default(''),
  textRanges: z.array(DocumentTextRangeSchema).optional(),
  diagram: DocumentDiagramAnchorSchema.optional(),
});

function readAnchor(kind: NativeKind, anchor: NativeAnchor, saved?: ArtifactCommentState[string]): CommentAnchor | undefined {
  let candidate: unknown;
  if (kind === 'document') {
    const parsed = NativeDocumentAnchor.safeParse(anchor);
    if (!parsed.success) return undefined;
    const { blockId, quote, textRanges, diagram } = parsed.data;
    if (blockId === '*' && ('submit' in anchor || 'of' in anchor)) return undefined;
    const firstRange = textRanges?.[0];
    candidate = {
      kind: 'block', blockId, quote: quote ? quote.slice(0, 240) : undefined, textRanges, diagram,
      textOffset: firstRange?.blockId === blockId ? firstRange.start : undefined,
      target: saved?.target,
    };
  } else if (kind === 'whiteboard') {
    candidate = {
      ...saved?.anchor,
      kind: 'whiteboard_node', pageId: anchor.page ?? 'main',
      elementId: Array.isArray(anchor.elements) ? anchor.elements[0] : undefined,
      ...(Array.isArray(anchor.elements) && anchor.elements.length > 1 ? { elements: anchor.elements } : {}),
      ...(anchor.revs ? { revs: anchor.revs } : {}),
      x: anchor.x, y: anchor.y,
    };
  } else if (kind === 'slides') {
    candidate = { ...saved?.anchor, kind: 'slide_block', slideId: anchor.slide };
  } else if (anchor.kind === 'page') {
    candidate = { kind: 'html_page', route: anchor.route, viewport: anchor.viewport };
  } else if (anchor.kind === 'element') {
    candidate = {
      xRatio: 0.5, yRatio: 0.5, ...saved?.anchor,
      kind: 'element', variantId: 'html-bench', selector: anchor.selector,
      quote: typeof anchor.text === 'string' ? anchor.text.slice(0, 240) : undefined,
      html: { route: anchor.route, viewport: anchor.viewport, rect: anchor.rect, tag: anchor.tag },
    };
  }
  const result = CommentAnchorSchema.safeParse(candidate);
  return result.success ? result.data : undefined;
}

function writeAnchor(kind: NativeKind, anchor: CommentAnchor, prior?: NativeAnchor): NativeAnchor | undefined {
  if (kind === 'document' && anchor.kind === 'block') {
    const textRanges = anchor.textRanges ?? (anchor.quote && anchor.textOffset !== undefined
      ? [{ blockId: anchor.blockId, quote: anchor.quote, start: anchor.textOffset }]
      : undefined);
    const diagram = anchor.diagram ?? (anchor.target?.kind === 'mermaid' && /^(node|participant):/.test(anchor.target.elementId)
      ? { kind: 'node', id: anchor.target.elementId.replace(/^[^:]+:/, '') }
      : undefined);
    return {
      ...prior, blockId: anchor.blockId,
      quote: typeof prior?.quote === 'string' && prior.quote.slice(0, 240) === anchor.quote ? prior.quote : anchor.quote ?? '',
      textRanges, diagram,
    };
  }
  if (kind === 'whiteboard' && anchor.kind === 'whiteboard_node') {
    return {
      ...prior, page: anchor.pageId === 'main' ? undefined : anchor.pageId,
      x: anchor.x, y: anchor.y,
      elements: anchor.elements ?? (anchor.elementId ? [anchor.elementId] : undefined),
      revs: anchor.revs && Object.keys(anchor.revs).length ? anchor.revs : undefined,
    };
  }
  if (kind === 'slides' && anchor.kind === 'slide_block') return { ...prior, slide: anchor.slideId };
  if (kind === 'html' && anchor.kind === 'html_page') {
    return { ...prior, kind: 'page', route: anchor.route, viewport: anchor.viewport };
  }
  if (kind === 'html' && anchor.kind === 'element' && anchor.html) {
    return {
      ...prior, ...anchor.html, kind: 'element', selector: anchor.selector,
      text: typeof prior?.text === 'string' && prior.text.slice(0, 240) === anchor.quote ? prior.text : anchor.quote,
    };
  }
}

function nativeThreads(raw: string | undefined): unknown[] {
  if (!raw) return [];
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed : Array.isArray(parsed?.threads) ? parsed.threads : [];
}

export function readArtifactComments(kind: NativeKind, raw: string | undefined, state?: ArtifactCommentState): CommentPin[] {
  return nativeThreads(raw).flatMap((thread): CommentPin[] => {
    if (!thread || typeof thread !== 'object') return [];
    if (!('messages' in thread)) return [thread as CommentPin];
    const parsed = NativeThreadSchema.safeParse(thread);
    if (!parsed.success) return [];
    const { id, anchor, status, statusAt, messages } = parsed.data;
    const [first, ...replies] = messages.filter((message) => !message.deleted);
    if (!first) return [];
    const last = replies.at(-1) ?? first;
    const waitingOn = last.author === 'human' ? 'agent' : 'human';
    const saved = state && Object.hasOwn(state, id) ? state[id] : undefined;
    const decoded = readAnchor(kind, anchor, saved);
    if (!decoded) return [];
    return [{
      id,
      author: first.author === 'human' ? 'user' : 'agent',
      anchor: decoded,
      body: first.text,
      status,
      waitingOn: saved?.waitingOn ?? waitingOn,
      unreadByAgent: saved?.unreadByAgent ?? (waitingOn === 'agent' && status === 'open'),
      orphan: saved?.orphan ?? false,
      createdAt: first.at,
      updatedAt: statusAt && statusAt > last.at ? statusAt : last.at,
      replies: replies.map(({ id, author, text, at }) => ({
        id, author: author === 'human' ? 'user' : 'agent', body: text, createdAt: at,
      })),
    }];
  });
}

export function writeArtifactComments(
  kind: NativeKind,
  pins: CommentPin[],
  previous: string | undefined,
  deletedCommentId?: string,
): { comments: unknown[]; state: ArtifactCommentState } {
  const byId = new Map(pins.map((pin) => [pin.id, pin]));
  const state: ArtifactCommentState = Object.create(null);
  const comments: unknown[] = [];

  const writeThread = (pin: CommentPin, prior?: z.infer<typeof NativeThreadSchema>) => {
    const anchor = writeAnchor(kind, pin.anchor, prior?.anchor);
    if (!anchor) {
      comments.push(pin);
      return;
    }
    state[pin.id] = {
      waitingOn: pin.waitingOn, unreadByAgent: pin.unreadByAgent, orphan: pin.orphan,
      target: pin.anchor.kind === 'block' ? pin.anchor.target : undefined,
      anchor: pin.anchor.kind === 'slide_block' || pin.anchor.kind === 'element' || pin.anchor.kind === 'whiteboard_node'
        ? pin.anchor : undefined,
    };
    const first = prior?.messages.find((message) => !message.deleted);
    const messages = [
      { id: first?.id ?? 'm_' + pin.id, author: pin.author, body: pin.body, createdAt: pin.createdAt },
      ...pin.replies,
    ];
    const byMessage = new Map(messages.map((message) => [message.id, message]));
    const encode = (message: typeof messages[number], previous?: NativeMessage) => ({
      ...previous, id: message.id, author: message.author === 'user' ? 'human' : 'agent',
      text: message.body, at: message.createdAt,
      ...(previous?.name ? {} : { name: message.author === 'user' ? '你' : 'Agent' }),
    });
    const merged = prior?.messages.map((message) => {
      const next = byMessage.get(message.id);
      if (!next) return message;
      byMessage.delete(message.id);
      return encode(next, message);
    }) ?? [];
    const statusChanged = prior?.status !== pin.status;
    comments.push({
      ...prior,
      id: pin.id,
      anchor,
      status: pin.status,
      statusAt: statusChanged ? pin.updatedAt : prior?.statusAt ?? pin.updatedAt,
      statusBy: statusChanged ? (messages.at(-1)?.author === 'user' ? 'human' : 'agent') : prior?.statusBy,
      messages: [...merged, ...[...byMessage.values()].map((message) => encode(message))],
    });
  };

  for (const raw of nativeThreads(previous)) {
    if (deletedCommentId !== undefined && raw && typeof raw === 'object' && 'id' in raw && raw.id === deletedCommentId) continue;
    const parsed = NativeThreadSchema.safeParse(raw);
    if (!parsed.success) {
      if (raw && typeof raw === 'object' && 'messages' in raw) comments.push(raw);
      continue;
    }
    const pin = byId.get(parsed.data.id);
    if (pin) {
      byId.delete(pin.id);
      writeThread(pin, parsed.data);
    } else {
      comments.push(raw);
    }
  }
  for (const pin of byId.values()) writeThread(pin);
  return { comments, state };
}
