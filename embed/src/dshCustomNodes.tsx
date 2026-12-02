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
import { ArrowUpRight } from 'lucide-react';

export interface DshDocActionCallbacks {
  onOpenRef: (artifactId: string, targetKind?: string) => void;
  onSelectAsk: (blockId: string, askId: string, value: string) => void;
}

const defaultCallbacks: DshDocActionCallbacks = {
  onOpenRef: () => {},
  onSelectAsk: () => {},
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
  rawAttrs?: Record<string, string>;
}

export type SerializedDshRefNode = Spread<DshRefPayload, SerializedLexicalNode>;

function RefChipView({ payload }: { payload: DshRefPayload }) {
  const { onOpenRef } = useContext(DshDocActionContext);
  const label = payload.label || `${payload.targetKind}/${payload.artifactId}`;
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
    span.style.display = 'inline-block';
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
  prompt: string;
  options: DshAskOption[];
  recommend?: string;
  chosenValue?: string;
}

export type SerializedDshAskNode = Spread<DshAskPayload, SerializedLexicalNode>;

function AskCardView({ payload }: { payload: DshAskPayload }) {
  const { onSelectAsk } = useContext(DshDocActionContext);
  return (
    <div className="dsh-ask-card" data-ask-id={payload.askId} contentEditable={false}>
      <div style={{ fontSize: 13, fontWeight: 600 }}>{payload.prompt}</div>
      <div className="dsh-ask-options">
        {payload.options.map((opt) => {
          const selected = payload.chosenValue === opt.value;
          const isRec = payload.recommend === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              className="dsh-ask-opt"
              data-selected={selected}
              onClick={() => onSelectAsk(payload.blockId || payload.askId, payload.askId, opt.value)}
            >
              {opt.label}
              {isRec && !selected ? ' · 推荐' : ''}
            </button>
          );
        })}
      </div>
    </div>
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
    const div = document.createElement('div');
    return div;
  }

  updateDOM(): boolean {
    return false;
  }

  isInline(): boolean {
    return false;
  }

  static importJSON(serializedNode: SerializedLexicalNode & Record<string, unknown>): DshAskNode {
    const s = serializedNode as unknown as SerializedDshAskNode;
    return new DshAskNode({
      askId: String(s.askId ?? 'ask_1'),
      blockId: String(s.blockId ?? s.askId ?? 'ask_1'),
      prompt: String(s.prompt ?? ''),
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

export const dshExtraNodes = [DshRefNode, DshAskNode];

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
    return {
      tag: 'ref',
      attrs,
      selfClosing: true,
    };
  });

  registry.registerReader('ask', (el) => {
    const id = el.getAttribute('id') ?? 'ask_1';
    const promptEl = el.querySelector('prompt');
    const promptText = promptEl?.textContent?.trim() || el.getAttribute('prompt') || '请选择方案';
    const options: DshAskOption[] = Array.from(el.querySelectorAll('option')).map((opt) => ({
      value: opt.getAttribute('value') ?? opt.textContent?.trim() ?? '',
      label: opt.textContent?.trim() || opt.getAttribute('value') || '',
    }));
    return {
      type: 'dsh-ask',
      $: { blockId: id },
      askId: id,
      blockId: id,
      prompt: promptText,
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
    return {
      tag: 'ask',
      attrs,
      children: [
        { tag: 'prompt', attrs: {}, children: [n.prompt] },
        ...n.options.map((opt) => ({
          tag: 'option',
          attrs: { value: opt.value },
          children: [opt.label],
        })),
      ],
    };
  });

  return registry;
}
