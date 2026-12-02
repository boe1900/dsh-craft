import React, { createContext, useContext } from 'react';
import {
  DecoratorNode,
  type DOMExportOutput,
  type EditorConfig,
  type LexicalEditor,
  type LexicalNode,
  type NodeKey,
  type SerializedLexicalNode,
  type Spread,
} from 'lexical';
import { createDefaultRegistry, type LitexmlRegistry } from '@haklex/rich-litexml';
import { WhiteboardDisplayRenderer } from '@haklex/rich-ext-whiteboard';
import { ArrowUpRight, Clock } from 'lucide-react';

export interface DshDocActionCallbacks {
  onOpenRef: (artifactId: string, targetKind?: string) => void;
  onSelectAsk: (blockId: string, askId: string, value: string) => void;
  autoWhiteboards?: Record<string, Record<string, unknown>>;
}

const defaultCallbacks: DshDocActionCallbacks = {
  onOpenRef: () => {},
  onSelectAsk: () => {},
  autoWhiteboards: undefined,
};

export const DshDocActionContext = createContext<DshDocActionCallbacks>(defaultCallbacks);

export interface DshRefPayload {
  artifactId: string;
  targetKind: string;
  label?: string;
  group?: string;
  block?: string;
  frame?: string;
  subId?: string;
  embed?: boolean;
  rawAttrs?: Record<string, string>;
}

export type SerializedDshRefNode = Spread<DshRefPayload, SerializedLexicalNode>;

function buildWhiteboardFrameSnapshot(
  scene: Record<string, unknown>,
  frameId?: string,
): string {
  if (!frameId || !Array.isArray(scene.elements)) {
    return JSON.stringify(scene);
  }
  const elements = scene.elements as Array<Record<string, unknown>>;
  const frameEl = elements.find((el) => el.id === frameId && el.type === 'frame' && !el.isDeleted);
  if (!frameEl) return JSON.stringify(scene);

  const scoped = elements.filter(
    (el) => !el.isDeleted && (el.id === frameId || el.frameId === frameId),
  );
  if (scoped.length === 0) return JSON.stringify(scene);
  return JSON.stringify({ ...scene, elements: scoped });
}

function RefChipView({ payload }: { payload: DshRefPayload }) {
  const { onOpenRef, autoWhiteboards } = useContext(DshDocActionContext);
  const label = payload.label || `${payload.targetKind}/${payload.artifactId}`;
  const wbScene =
    payload.embed && payload.targetKind === 'whiteboard'
      ? autoWhiteboards?.[payload.artifactId]
      : undefined;

  if (wbScene) {
    const snapshot = buildWhiteboardFrameSnapshot(wbScene, payload.frame);
    return (
      <span
        className="dsh-embedded-wb"
        contentEditable={false}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="dsh-embedded-wb-bar">
          <span className="dsh-embedded-wb-title">
            <span>{payload.label || payload.artifactId}</span>
            {payload.frame && <span className="dsh-badge">{payload.frame}</span>}
          </span>
          <button
            type="button"
            className="dsh-btn"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onOpenRef(payload.artifactId, payload.targetKind);
            }}
          >
            <ArrowUpRight size={12} />
            <span>打开白板</span>
          </button>
        </span>
        <span className="dsh-embedded-wb-stage">
          <WhiteboardDisplayRenderer snapshot={snapshot} />
        </span>
      </span>
    );
  }

  return (
    <button
      type="button"
      className="dsh-ref-chip"
      contentEditable={false}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onOpenRef(payload.artifactId, payload.targetKind);
      }}
    >
      <ArrowUpRight size={12} />
      <span>{label}</span>
      {payload.group && <span className="dsh-badge">{payload.group}</span>}
      {payload.frame && <span className="dsh-badge">{payload.frame}</span>}
    </button>
  );
}

export class DshRefNode extends DecoratorNode<React.JSX.Element> {
  __payload: DshRefPayload;

  static getType(): string {
    return 'dsh-ref';
  }

  static clone(node: DshRefNode): DshRefNode {
    return new DshRefNode(node.__payload, node.__key);
  }

  constructor(payload: DshRefPayload, key?: NodeKey) {
    super(key);
    this.__payload = payload;
  }

  createDOM(_config: EditorConfig): HTMLElement {
    const span = document.createElement('span');
    span.style.display = this.__payload.embed && this.__payload.targetKind === 'whiteboard' ? 'block' : 'inline-block';
    if (this.__payload.embed && this.__payload.targetKind === 'whiteboard') {
      span.style.width = '100%';
    }
    return span;
  }

  updateDOM(): boolean {
    return false;
  }

  isInline(): boolean {
    return true;
  }

  exportDOM(): DOMExportOutput {
    const el = document.createElement('span');
    el.textContent = this.__payload.label ?? this.__payload.artifactId;
    return { element: el };
  }

  static importJSON(serializedNode: SerializedLexicalNode & Record<string, unknown>): DshRefNode {
    const s = serializedNode as unknown as SerializedDshRefNode;
    return new DshRefNode({
      artifactId: String(s.artifactId ?? ''),
      targetKind: String(s.targetKind ?? 'artifact'),
      label: typeof s.label === 'string' ? s.label : undefined,
      group: typeof s.group === 'string' ? s.group : undefined,
      block: typeof s.block === 'string' ? s.block : undefined,
      frame: typeof s.frame === 'string' ? s.frame : undefined,
      subId: typeof s.subId === 'string' ? s.subId : undefined,
      embed: typeof s.embed === 'boolean' ? s.embed : undefined,
      rawAttrs: s.rawAttrs,
    });
  }

  exportJSON(): SerializedDshRefNode {
    return {
      ...this.__payload,
      type: 'dsh-ref',
      version: 1,
    };
  }

  decorate(_editor: LexicalEditor, _config: EditorConfig): React.JSX.Element {
    return <RefChipView payload={this.__payload} />;
  }
}

export interface DshAskOption {
  value: string;
  label: string;
}

export interface DshAskPayload {
  askId: string;
  blockId: string;
  prompt?: string;
  options: DshAskOption[];
  recommend?: string;
  chosenValue?: string;
}

export type SerializedDshAskNode = Spread<DshAskPayload, SerializedLexicalNode>;

function AskCardView({ payload }: { payload: DshAskPayload }) {
  const { onSelectAsk } = useContext(DshDocActionContext);
  const inlineOnly = !payload.prompt;
  return (
    <span
      className={inlineOnly ? 'dsh-ask-inline' : 'dsh-ask-card'}
      data-ask-id={payload.askId}
      contentEditable={false}
    >
      {payload.prompt && (
        <span style={{ display: 'block', fontSize: 13, fontWeight: 600 }}>{payload.prompt}</span>
      )}
      <span className="dsh-ask-options" style={inlineOnly ? { marginTop: 0 } : undefined}>
        {payload.options.map((opt) => {
          const selected = payload.chosenValue === opt.value;
          const isRec = payload.recommend === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              className="dsh-ask-opt"
              data-selected={selected}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onSelectAsk(payload.blockId || payload.askId, payload.askId, opt.value);
              }}
            >
              {opt.label}
              {isRec && !selected ? ' · 推荐' : ''}
            </button>
          );
        })}
      </span>
    </span>
  );
}

export class DshAskNode extends DecoratorNode<React.JSX.Element> {
  __payload: DshAskPayload;

  static getType(): string {
    return 'dsh-ask';
  }

  static clone(node: DshAskNode): DshAskNode {
    return new DshAskNode(node.__payload, node.__key);
  }

  constructor(payload: DshAskPayload, key?: NodeKey) {
    super(key);
    this.__payload = payload;
  }

  createDOM(_config: EditorConfig): HTMLElement {
    const span = document.createElement('span');
    span.style.display = this.__payload.prompt ? 'block' : 'inline-flex';
    span.style.verticalAlign = 'middle';
    return span;
  }

  updateDOM(): boolean {
    return false;
  }

  isInline(): boolean {
    return true;
  }

  static importJSON(serializedNode: SerializedLexicalNode & Record<string, unknown>): DshAskNode {
    const s = serializedNode as unknown as SerializedDshAskNode;
    return new DshAskNode({
      askId: String(s.askId ?? 'ask_1'),
      blockId: String(s.blockId ?? s.askId ?? 'ask_1'),
      prompt: typeof s.prompt === 'string' && s.prompt ? s.prompt : undefined,
      options: Array.isArray(s.options) ? s.options : [],
      recommend: typeof s.recommend === 'string' ? s.recommend : undefined,
      chosenValue: typeof s.chosenValue === 'string' ? s.chosenValue : undefined,
    });
  }

  exportJSON(): SerializedDshAskNode {
    return {
      ...this.__payload,
      type: 'dsh-ask',
      version: 1,
    };
  }

  decorate(_editor: LexicalEditor, _config: EditorConfig): React.JSX.Element {
    return <AskCardView payload={this.__payload} />;
  }
}

export interface DshPendingPayload {
  intent: string;
}

export type SerializedDshPendingNode = Spread<DshPendingPayload, SerializedLexicalNode>;

export class DshPendingNode extends DecoratorNode<React.JSX.Element> {
  __payload: DshPendingPayload;

  static getType(): string {
    return 'dsh-pending';
  }

  static clone(node: DshPendingNode): DshPendingNode {
    return new DshPendingNode(node.__payload, node.__key);
  }

  constructor(payload: DshPendingPayload, key?: NodeKey) {
    super(key);
    this.__payload = payload;
  }

  createDOM(_config: EditorConfig): HTMLElement {
    const span = document.createElement('span');
    span.style.display = 'inline-flex';
    span.style.verticalAlign = 'middle';
    return span;
  }

  updateDOM(): boolean {
    return false;
  }

  isInline(): boolean {
    return true;
  }

  static importJSON(serializedNode: SerializedLexicalNode & Record<string, unknown>): DshPendingNode {
    const s = serializedNode as unknown as SerializedDshPendingNode;
    return new DshPendingNode({
      intent: String(s.intent ?? '待补充说明'),
    });
  }

  exportJSON(): SerializedDshPendingNode {
    return {
      ...this.__payload,
      type: 'dsh-pending',
      version: 1,
    };
  }

  decorate(): React.JSX.Element {
    return (
      <span className="dsh-pending-pill" contentEditable={false}>
        <Clock size={12} />
        <span>待补全：{this.__payload.intent}</span>
      </span>
    );
  }
}

export const dshExtraNodes = [DshRefNode, DshAskNode, DshPendingNode];

export function $isDshRefNode(node: LexicalNode | null | undefined): node is DshRefNode {
  return node instanceof DshRefNode;
}

export function $isDshAskNode(node: LexicalNode | null | undefined): node is DshAskNode {
  return node instanceof DshAskNode;
}

function collectElementAttrs(el: Element): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (let i = 0; i < el.attributes.length; i++) {
    const attr = el.attributes[i];
    if (attr) attrs[attr.name] = attr.value;
  }
  return attrs;
}

const INLINE_LEXICAL_TYPES = new Set([
  'text',
  'linebreak',
  'tab',
  'link',
  'autolink',
  'katex-inline',
  'mention',
  'tag',
  'spoiler',
  'ruby',
  'footnote',
  'comment',
  'dsh-ref',
]);

function normalizeAlertContentChildren(children: Array<Record<string, unknown>>): Array<Record<string, unknown>> {
  const result: Array<Record<string, unknown>> = [];
  let inlineBuf: Array<Record<string, unknown>> = [];
  const flush = () => {
    if (inlineBuf.length === 0) return;
    result.push({
      type: 'paragraph',
      children: inlineBuf,
      direction: 'ltr',
      format: '',
      indent: 0,
      textFormat: 0,
      textStyle: '',
      version: 1,
    });
    inlineBuf = [];
  };
  for (const child of children) {
    const t = typeof child.type === 'string' ? child.type : '';
    if (INLINE_LEXICAL_TYPES.has(t)) {
      inlineBuf.push(child);
    } else {
      flush();
      result.push(child);
    }
  }
  flush();
  if (result.length === 0) {
    result.push({
      type: 'paragraph',
      children: [],
      direction: 'ltr',
      format: '',
      indent: 0,
      textFormat: 0,
      textStyle: '',
      version: 1,
    });
  }
  return result;
}

export function createDshLitexmlRegistry(): LitexmlRegistry {
  const registry = createDefaultRegistry();

  const readAlertLike = (el: Element, ctx: { parseChildren: (el: Element) => unknown[] }) => {
    const rawChildren = ctx.parseChildren(el) as Array<Record<string, unknown>>;
    return {
      type: 'alert-quote',
      ...(el.getAttribute('id') ? { $: { blockId: el.getAttribute('id')! } } : {}),
      alertType: el.getAttribute('type') ?? 'note',
      content: {
        root: {
          type: 'root',
          children: normalizeAlertContentChildren(rawChildren),
          direction: 'ltr',
          format: '',
          indent: 0,
          version: 1,
        },
      },
      version: 1,
    };
  };

  registry.registerReader('alert', readAlertLike);
  registry.registerReader('note', readAlertLike);
  registry.registerReader('footnote', (el) => ({
    type: 'footnote',
    identifier: el.getAttribute('ref') ?? el.getAttribute('identifier') ?? '1',
    version: 1,
  }));

  registry.registerReader('ref', (el) => {
    const attrs = collectElementAttrs(el);
    const knownKinds = ['slides', 'artboard', 'html', 'document', 'whiteboard', 'verify'];
    let targetKind = attrs.kind ?? 'artifact';
    let artifactId = attrs.artifact ?? attrs.id ?? '';
    for (const k of knownKinds) {
      if (attrs[k] && !artifactId) {
        targetKind = k;
        artifactId = attrs[k]!;
      }
    }
    return {
      type: 'dsh-ref',
      artifactId,
      targetKind,
      label: attrs.label ?? (el.textContent?.trim() || undefined),
      group: attrs.group,
      block: attrs.block,
      frame: attrs.frame,
      subId: attrs.sub ?? attrs.slide,
      embed: attrs.embed === 'true',
      rawAttrs: attrs,
      version: 1,
    };
  });

  registry.registerWriter('dsh-ref', (node) => {
    const n = node as unknown as SerializedDshRefNode;
    const attrs: Record<string, string> = { ...(n.rawAttrs ?? {}) };
    if (!attrs.kind && n.targetKind) attrs.kind = n.targetKind;
    if (!attrs.artifact && n.artifactId) attrs.artifact = n.artifactId;
    if (n.label) attrs.label = n.label;
    if (n.embed) attrs.embed = 'true';
    return {
      tag: 'ref',
      attrs,
      selfClosing: true,
    };
  });

  registry.registerReader('ask', (el) => {
    const id = el.getAttribute('id') ?? 'ask_1';
    const promptEl = el.querySelector('prompt');
    const promptText = promptEl?.textContent?.trim() || el.getAttribute('prompt') || undefined;
    const parentEl = el.parentElement;
    const parentBlockId =
      parentEl && parentEl.tagName.toLowerCase() !== 'doc'
        ? parentEl.getAttribute('id') || undefined
        : undefined;
    const options: DshAskOption[] = Array.from(el.querySelectorAll('option')).map((opt) => ({
      value: opt.getAttribute('value') ?? opt.textContent?.trim() ?? '',
      label: opt.textContent?.trim() || opt.getAttribute('value') || '',
    }));
    return {
      type: 'dsh-ask',
      $: { blockId: parentBlockId ?? id },
      askId: id,
      blockId: parentBlockId ?? id,
      ...(promptText ? { prompt: promptText } : {}),
      options,
      recommend: el.getAttribute('recommend') ?? undefined,
      chosenValue: el.getAttribute('chosen') ?? undefined,
      version: 1,
    };
  });

  registry.registerWriter('dsh-ask', (node) => {
    const n = node as unknown as SerializedDshAskNode;
    const attrs: Record<string, string> = { id: n.askId };
    if (n.recommend) attrs.recommend = n.recommend;
    if (n.chosenValue) attrs.chosen = n.chosenValue;
    const children: Array<{ tag: string; attrs: Record<string, string>; children: string[] }> = [];
    if (n.prompt) {
      children.push({ tag: 'prompt', attrs: {}, children: [n.prompt] });
    }
    for (const opt of n.options) {
      children.push({ tag: 'option', attrs: { value: opt.value }, children: [opt.label] });
    }
    return {
      tag: 'ask',
      attrs,
      children,
    };
  });

  registry.registerReader('pending', (el) => ({
    type: 'dsh-pending',
    intent: el.getAttribute('intent') ?? '待补充',
    version: 1,
  }));

  registry.registerWriter('dsh-pending', (node) => {
    const n = node as unknown as SerializedDshPendingNode;
    return {
      tag: 'pending',
      attrs: { intent: n.intent },
      selfClosing: true,
    };
  });

  return registry;
}
