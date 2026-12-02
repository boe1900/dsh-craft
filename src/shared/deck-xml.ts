import {
  decodeXmlEntities,
  escapeXmlAttr,
  escapeXmlText,
  extractPlainText,
  parseRefAttrs,
  parseXmlFragment,
  type XmlNode,
} from './doc-xml.js';
import { SlideBlockStyleSchema, SlideTransitionSchema, type Slide, type SlideBlock, type SlideGroup, type SlidesPayload } from './schema.js';

function mapDeckLayout(raw?: string): Slide['layout'] {
  switch ((raw ?? '').toLowerCase()) {
    case 'cover':
      return 'cover';
    case 'section':
      return 'section';
    case 'statement':
      return 'statement';
    case 'two-cols':
    case 'two_column':
    case 'two-column':
      return 'two_column';
    case 'image':
      return 'image';
    case 'quote':
      return 'quote';
    case 'fact':
      return 'fact';
    case 'code':
      return 'code';
    case 'metrics_grid':
    case 'metrics-grid':
      return 'metrics_grid';
    case 'end':
      return 'end';
    default:
      return 'blank';
  }
}

function parseSlideElement(
  el: XmlNode,
  slideIdx: number,
  groupId?: string,
  sources?: Map<string, XmlNode>,
): Slide {
  const slideId = el.attrs.id || `slide_${slideIdx + 1}`;
  const layout = mapDeckLayout(el.attrs.layout);
  const blocks: SlideBlock[] = [];
  let notes = '';
  let blkCounter = 0;

  let currentNode: XmlNode;
  const nextId = (prefix: string) => {
    const fallback = `${slideId}_${prefix}_${++blkCounter}`;
    const id = currentNode.attrs.id || fallback;
    blockNodes.set(id, currentNode);
    return id;
  };
  const blockNodes = new Map<string, XmlNode>();

  const collectChildren = (
    children: Array<XmlNode | string>,
    slot: SlideBlock['slot'] = 'main',
  ) => {
    for (const child of children) {
      if (typeof child === 'string') continue;
      currentNode = child;
      const tag = child.tag;

      if (tag === 'notes') {
        notes = extractPlainText(child.children).trim();
        continue;
      }
      if (tag === 'kicker' || tag === 'label') {
        blocks.push({
          blockId: nextId('lbl'),
          type: 'label',
          content: extractPlainText(child.children).trim(),
          slot,
        });
        continue;
      }
      if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
        blocks.push({
          blockId: nextId('ttl'),
          type: tag === 'h3' ? 'subtitle' : 'title',
          content: extractPlainText(child.children).trim(),
          ...(child.attrs.morph ? { morphKey: child.attrs.morph } : {}),
          slot,
        });
        continue;
      }
      if (tag === 'subtitle') {
        blocks.push({
          blockId: nextId('sub'),
          type: 'subtitle',
          content: extractPlainText(child.children).trim(),
          slot,
        });
        continue;
      }
      if (tag === 'p') {
        const iconNode = child.children.find(
          (c): c is XmlNode => typeof c !== 'string' && c.tag === 'icon',
        );
        const iconName = iconNode?.attrs.name ?? '';
        const iconPrefix =
          iconName.includes('check') || iconName.includes('shield')
            ? '✓ '
            : iconName.includes('alert') || iconName.includes('warn')
              ? '⚠ '
              : iconName
                ? '✦ '
                : '';
        const text = `${iconPrefix}${extractPlainText(child.children).trim()}`.trim();
        const refNode = child.children.find(
          (c): c is XmlNode => typeof c !== 'string' && c.tag === 'ref',
        );
        const parsedRef = refNode ? parseRefAttrs(refNode) : null;
        if (text) {
          blocks.push({
            blockId: nextId('txt'),
            type: 'text',
            content: text,
            ...(child.attrs.step === 'true' ? { step: 1 } : {}),
            ...(parsedRef
              ? {
                  embedTarget: {
                    kind: parsedRef.targetKind,
                    artifactId: parsedRef.artifactId,
                    ...(parsedRef.subId ? { subId: parsedRef.subId } : {}),
                  },
                }
              : {}),
            slot,
          });
        }
        continue;
      }
      if (tag === 'ul' || tag === 'ol') {
        const items = child.children
          .filter((c): c is XmlNode => typeof c !== 'string' && c.tag === 'li')
          .map((li) => extractPlainText(li.children).trim())
          .filter(Boolean);
        blocks.push({
          blockId: nextId('bul'),
          type: 'bullets',
          content: items.join('\n'),
          items,
          ...(child.attrs.steps === 'true' ? { steps: true } : {}),
          slot,
        });
        continue;
      }
      if (tag === 'big' || tag === 'fact') {
        const val = child.attrs.value ?? extractPlainText(child.children).trim();
        const label = child.attrs.unit ?? child.attrs.label ?? '';
        blocks.push({
          blockId: nextId('met'),
          type: 'metric',
          content: label ? `${val}\n${label}` : val,
          ...(tag === 'big' ? { style: { size: 56 } } : {}),
          slot,
        });
        continue;
      }
      if (tag === 'magic') {
        const steps = child.children
          .filter((c): c is XmlNode => typeof c !== 'string' && c.tag === 'step')
          .map((st) => decodeXmlEntities(st.rawInner).replace(/^\n+|\n+$/g, ''));
        if (steps.length >= 2) {
          blocks.push({
            blockId: nextId('mag'),
            type: 'magic_move',
            content: steps[0] ?? '',
            codeLang: child.attrs.lang ?? 'ts',
            magicSteps: steps,
            slot,
          });
        } else if (steps.length === 1) {
          blocks.push({
            blockId: nextId('cod'),
            type: 'code',
            content: steps[0] ?? '',
            codeLang: child.attrs.lang ?? 'ts',
            slot,
          });
        }
        continue;
      }
      if (tag === 'mermaid') {
        const content = child.children.filter((line) => typeof line === 'string').join('').trim();
        blocks.push({ blockId: nextId('diagram'), type: 'mermaid', content, slot });
        continue;
      }
      if (tag === 'code' || tag === 'codeblock' || tag === 'pre') {
        blocks.push({
          blockId: nextId('cod'),
          type: 'code',
          content: decodeXmlEntities(child.rawInner).replace(/^\n+|\n+$/g, ''),
          codeLang: child.attrs.lang ?? 'ts',
          slot,
        });
        continue;
      }
      if (tag === 'quote') {
        const nextSiblingCite = children.find(
          (c): c is XmlNode => typeof c !== 'string' && c.tag === 'cite',
        );
        const quoteText = extractPlainText(child.children).trim();
        const citeText = nextSiblingCite ? extractPlainText(nextSiblingCite.children).trim() : '';
        blocks.push({
          blockId: nextId('quo'),
          type: 'quote',
          content: citeText ? `${quoteText}\n— ${citeText}` : quoteText,
          slot,
        });
        continue;
      }
      if (tag === 'cite') {
        // Consumed alongside <quote> when present
        continue;
      }
      if (tag === 'embed' || tag === 'ref') {
        const ref = parseRefAttrs(child);
        if (ref) {
          blocks.push({
            blockId: nextId('emb'),
            type: 'artifact_embed',
            content: ref.label || `${ref.targetKind}:${ref.artifactId}`,
            embedTarget: {
              kind: ref.targetKind,
              artifactId: ref.artifactId,
              ...(ref.frame ? { frame: ref.frame } : {}),
              ...(ref.subId ? { subId: ref.subId } : {}),
            },
            slot,
          });
        }
        continue;
      }
    }
  };

  const cols = el.children.filter((c): c is XmlNode => typeof c !== 'string' && c.tag === 'col');
  if (cols.length >= 2) {
    const nonCol = el.children.filter((c) => typeof c === 'string' || c.tag !== 'col');
    collectChildren(nonCol, 'header');
    collectChildren(cols[0]!.children, 'left');
    collectChildren(cols[1]!.children, 'right');
    for (let i = 2; i < cols.length; i++) {
      collectChildren(cols[i]!.children, 'main');
    }
  } else {
    collectChildren(el.children, 'main');
  }

  for (const block of blocks) {
    const node = blockNodes.get(block.blockId)!;
    sources?.set(block.blockId, node);
    const style = { ...block.style };
    for (const [name, schema] of Object.entries(SlideBlockStyleSchema.shape)) {
      const attr = node.attrs[name];
      if (attr === undefined) continue;
      const parsed = schema.safeParse(attr);
      const typed = parsed.success ? parsed : schema.safeParse(Number(attr));
      if (typed.success) Object.assign(style, { [name]: typed.data });
    }
    if (Object.keys(style).length) block.style = style;
    const rawStep = node.attrs.step;
    if (rawStep === 'with' || (rawStep && /^\d+$/.test(rawStep) && Number(rawStep) >= 1)) {
      block.step = rawStep === 'with' ? rawStep : Number(rawStep);
    }
  }
  const zoom = Number(el.attrs.zoom);
  const transition = SlideTransitionSchema.safeParse(el.attrs.transition);
  return {
    slideId,
    layout,
    ...(groupId ? { groupId } : {}),
    ...(el.attrs.title ? { title: el.attrs.title } : {}),
    free: el.attrs.free === 'true',
    hidden: el.attrs.hidden === 'true',
    ...(zoom >= 0.3 && zoom <= 1 ? { zoom } : {}),
    ...(transition.success ? { transition: transition.data } : {}),
    notes,
    blocks,
  };
}

export function parseDeckXml(xml: string): {
  title?: string;
  aspectRatio: '16:9' | '4:3';
  themePreset: 'paper' | 'mono';
  theme: 'auto' | 'light' | 'dark';
  defaultTransition: SlidesPayload['defaultTransition'];
  accentColor: string;
  groups: SlideGroup[];
  slides: Slide[];
} {
  const top = parseXmlFragment(xml);
  const deckEl = top.find((n): n is XmlNode => typeof n !== 'string' && n.tag === 'deck');
  const rootChildren = deckEl ? deckEl.children : top;

  const themeEl = rootChildren.find((n): n is XmlNode => typeof n !== 'string' && n.tag === 'theme');
  const themePreset = themeEl?.attrs.name === 'mono' ? 'mono' : 'paper';
  const appearance = themeEl?.attrs.appearance;
  const theme = appearance === 'dark' || appearance === 'light' ? appearance : 'auto';
  const accentColor = themeEl?.attrs.accent || '#3186ff';
  const transition = SlideTransitionSchema.safeParse(themeEl?.attrs.transition);

  const groups: SlideGroup[] = [];
  const slides: Slide[] = [];

  for (const child of rootChildren) {
    if (typeof child === 'string') continue;
    if (child.tag === 'slide') {
      slides.push(parseSlideElement(child, slides.length));
    } else if (child.tag === 'group') {
      const gid = child.attrs.id || `grp_${groups.length + 1}`;
      groups.push({ id: gid, title: child.attrs.title || gid });
      for (const gs of child.children) {
        if (typeof gs !== 'string' && gs.tag === 'slide') {
          slides.push(parseSlideElement(gs, slides.length, gid));
        }
      }
    }
  }

  return {
    title: deckEl?.attrs.title,
    aspectRatio: deckEl?.attrs.aspect === '4:3' ? '4:3' : '16:9',
    defaultTransition: transition.success ? transition.data : 'view',
    themePreset,
    theme,
    accentColor,
    groups,
    slides,
  };
}

function xmlAttributes(attrs: Record<string, string | number | undefined>): string {
  return Object.entries(attrs).map(([name, value]) => value === undefined
    ? '' : ` ${name}="${escapeXmlAttr(String(value))}"`).join('');
}

function slideAttributes(slide: Slide) {
  return {
    id: slide.slideId, layout: slide.layout === 'two_column' ? 'two-cols' : slide.layout,
    title: slide.title, free: slide.free ? 'true' : undefined,
    hidden: slide.hidden ? 'true' : undefined, zoom: slide.zoom, transition: slide.transition,
  };
}

function serializeSlideBlocksToXml(slide: Slide): string {
  const indent = '    ';
  const lines: string[] = [];

  const emitBlock = (b: SlideBlock, pad: string) => {
    const start = lines.length;
    switch (b.type) {
      case 'label':
        lines.push(`${pad}<kicker>${escapeXmlText(b.content)}</kicker>`);
        break;
      case 'title':
        lines.push(`${pad}<h1>${escapeXmlText(b.content)}</h1>`);
        break;
      case 'subtitle':
        lines.push(`${pad}<subtitle>${escapeXmlText(b.content)}</subtitle>`);
        break;
      case 'text':
        lines.push(`${pad}<p>${escapeXmlText(b.content)}</p>`);
        break;
      case 'bullets': {
        const items = b.items ?? b.content.split('\n').filter(Boolean);
        lines.push(`${pad}<ul${b.steps ? ' steps="true"' : ''}>`);
        for (const it of items) lines.push(`${pad}  <li>${escapeXmlText(it)}</li>`);
        lines.push(`${pad}</ul>`);
        break;
      }
      case 'metric': {
        const [val = '', ...rest] = b.content.split('\n');
        const lbl = rest.join(' ');
        const big = (b.style?.size ?? 0) >= 50;
        lines.push(`${pad}<${big ? 'big' : 'fact'} value="${escapeXmlAttr(val)}" ${big ? 'unit' : 'label'}="${escapeXmlAttr(lbl)}" />`);
        break;
      }
      case 'magic_move': {
        const steps = b.magicSteps ?? [b.content];
        lines.push(`${pad}<magic lang="${escapeXmlAttr(b.codeLang ?? 'ts')}">`);
        for (const st of steps) lines.push(`${pad}  <step><![CDATA[${st}]]></step>`);
        lines.push(`${pad}</magic>`);
        break;
      }
      case 'mermaid':
        lines.push(`${pad}<mermaid>${escapeXmlText(b.content)}</mermaid>`);
        break;
      case 'code':
        lines.push(
          `${pad}<codeblock lang="${escapeXmlAttr(b.codeLang ?? 'ts')}"><![CDATA[${b.content}]]></codeblock>`,
        );
        break;
      case 'quote': {
        const parts = b.content.split(/\n—\s*/);
        lines.push(`${pad}<quote>${escapeXmlText(parts[0] ?? b.content)}</quote>`);
        if (parts[1]) lines.push(`${pad}<cite>${escapeXmlText(parts[1])}</cite>`);
        break;
      }
      case 'artifact_embed':
        if (b.embedTarget) {
          const kind = b.embedTarget.kind || 'whiteboard';
          const frameAttr = b.embedTarget.frame
            ? ` frame="${escapeXmlAttr(b.embedTarget.frame)}"`
            : '';
          lines.push(
            `${pad}<embed ${kind}="${escapeXmlAttr(b.embedTarget.artifactId)}"${frameAttr} />`,
          );
        }
        break;
      default:
        if (b.content) lines.push(`${pad}<p>${escapeXmlText(b.content)}</p>`);
        break;
    }
    if (lines[start]) {
      const { size, ...style } = b.style ?? {};
      const attributes = {
        id: b.blockId, step: b.step, morph: b.morphKey, ...style,
        ...(b.type === 'metric' && size === 56 ? {} : { size }),
      };
      lines[start] = lines[start]!.replace(/^(\s*<[\w-]+)/, (tag) => tag + xmlAttributes(attributes));
    }
  };

  const positioned = (b: SlideBlock) => slide.free && b.style?.x !== undefined;
  if (slide.layout === 'two_column') {
    const headers = slide.blocks.filter((b) => b.slot === 'header' || positioned(b));
    const lefts = slide.blocks.filter((b) => !positioned(b) && (b.slot === 'left' || b.slot === 'main'));
    const rights = slide.blocks.filter((b) => !positioned(b) && b.slot === 'right');
    for (const b of headers) emitBlock(b, indent);
    lines.push(`${indent}<col>`);
    for (const b of lefts) emitBlock(b, `${indent}  `);
    lines.push(`${indent}</col>`);
    lines.push(`${indent}<col>`);
    for (const b of rights) emitBlock(b, `${indent}  `);
    lines.push(`${indent}</col>`);
  } else {
    for (const b of slide.blocks) emitBlock(b, indent);
  }

  if (slide.notes) {
    lines.push(`${indent}<notes>${escapeXmlText(slide.notes)}</notes>`);
  }

  return `  <slide${xmlAttributes(slideAttributes(slide))}>\n${lines.join('\n')}\n  </slide>`;
}

export function patchDeckSlideXml(xml: string, before: Slide, after: Slide): string {
  const isNode = (node: XmlNode | string): node is XmlNode => typeof node !== 'string';
  const top = parseXmlFragment(xml).filter(isNode);
  const nodes = (top.find((node) => node.tag === 'deck')?.children ?? top).filter(isNode);
  const slides = nodes.flatMap((node) => node.tag === 'group' ? node.children.filter(isNode) : [node])
    .filter((node) => node.tag === 'slide');
  const index = slides.findIndex((node, i) => (node.attrs.id || `slide_${i + 1}`) === before.slideId);
  const node = slides[index];
  if (!node) return xml;
  const sources = new Map<string, XmlNode>();
  parseSlideElement(node, index, before.groupId, sources);
  const close = node.rawOuter.match(/<\/slide\s*>$/i)?.[0];
  if (!close) return xml;
  const open = node.rawOuter.slice(0, node.rawOuter.length - node.rawInner.length - close.length);
  const replaceAttrs = (tag: string, current: Record<string, string>, updates: Record<string, string | number | undefined>) => {
    const attrs: Record<string, string | number | undefined> = { ...current, ...updates };
    return `<${tag}${xmlAttributes(attrs)}>`;
  };
  const edits: Array<{ offset: number; length: number; content: string }> = [];
  const append: string[] = [];
  const replace = (child: XmlNode, content: string) => {
    edits.push({ offset: child.offset - node.offset - open.length, length: child.rawOuter.length, content });
  };
  if (before.notes !== after.notes) {
    const notes = node.children.filter(isNode).find((child) => child.tag === 'notes');
    const content = after.notes ? `<notes>${escapeXmlText(after.notes)}</notes>` : '';
    if (notes) replace(notes, content);
    else if (content) append.push(content);
  }
  const oldBlocks = new Map(before.blocks.map((block) => [block.blockId, block]));
  for (const block of after.blocks) {
    const previous = oldBlocks.get(block.blockId);
    if (previous === block || (previous && JSON.stringify(previous) === JSON.stringify(block))) continue;
    const source = sources.get(block.blockId);
    if (!source && previous) continue;
    if (source && previous) {
      const changedText = previous.content !== block.content || JSON.stringify(previous.items) !== JSON.stringify(block.items);
      let innerText = source.rawInner;
      const attrs = { ...block.style, id: block.blockId };
      if (changedText && block.type === 'metric') {
        const [value = '', ...label] = block.content.split('\n');
        Object.assign(attrs, { value, [source.tag === 'big' ? 'unit' : 'label']: label.join(' ') });
      } else if (changedText && block.type === 'bullets') {
        innerText = (block.items ?? []).map((item) => `<li>${escapeXmlText(item)}</li>`).join('');
      } else if (changedText) {
        innerText = escapeXmlText(block.content);
      }
      replace(source, replaceAttrs(source.tag, source.attrs, attrs) + innerText + `</${source.tag}>`);
    } else {
      const snippet = serializeSlideBlocksToXml({ ...after, layout: 'blank', notes: '', blocks: [block] });
      append.push(snippet.slice(snippet.indexOf('>') + 1, snippet.lastIndexOf('</slide>')).trim());
    }
  }
  let inner = node.rawInner;
  for (const edit of edits.sort((a, b) => b.offset - a.offset)) {
    inner = inner.slice(0, edit.offset) + edit.content + inner.slice(edit.offset + edit.length);
  }
  if (append.length) inner = inner.trimEnd() + `\n    ${append.join('\n    ')}\n  `;
  const beforeAttrs = slideAttributes(before);
  const afterAttrs = slideAttributes(after);
  const updated = Object.fromEntries(Object.entries(afterAttrs).filter(([key, value]) =>
    beforeAttrs[key as keyof typeof beforeAttrs] !== value,
  ));
  const opening = Object.keys(updated).length ? replaceAttrs('slide', node.attrs, updated) : open;
  return xml.slice(0, node.offset) + opening + inner + close + xml.slice(node.offset + node.rawOuter.length);
}

export function serializeSlidesToXml(payload: SlidesPayload, title?: string): string {
  const lines: string[] = [
    `<deck title="${escapeXmlAttr(title || 'Slides')}" lang="zh"${payload.aspectRatio === '4:3' ? ' aspect="4:3"' : ''}>`,
    `  <theme name="${payload.themePreset}" appearance="${payload.theme}" accent="${escapeXmlAttr(payload.accentColor)}" transition="${payload.defaultTransition}" />`,
  ];

  const groupMap = new Map(payload.groups.map((g) => [g.id, g]));
  const emittedGroups = new Set<string>();

  for (const slide of payload.slides) {
    if (slide.groupId && groupMap.has(slide.groupId)) {
      if (emittedGroups.has(slide.groupId)) continue;
      emittedGroups.add(slide.groupId);
      const grp = groupMap.get(slide.groupId)!;
      lines.push(`  <group id="${escapeXmlAttr(grp.id)}" title="${escapeXmlAttr(grp.title)}">`);
      for (const gs of payload.slides.filter((s) => s.groupId === grp.id)) {
        lines.push(serializeSlideBlocksToXml(gs));
      }
      lines.push(`  </group>`);
    } else {
      lines.push(serializeSlideBlocksToXml(slide));
    }
  }

  lines.push('</deck>');
  return lines.join('\n');
}
