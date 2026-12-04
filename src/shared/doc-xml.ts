import type {
  DocAsk,
  DocBlock,
  DocFootnoteDef,
  DocRef,
  DocStepItem,
  DocTableCell,
} from './schema.js';

export interface XmlNode {
  tag: string;
  attrs: Record<string, string>;
  children: Array<XmlNode | string>;
  rawInner: string;
  rawOuter: string;
  offset: number;
}

const VOID_TAGS = new Set(['hr', 'br', 'img', 'ref', 'footnote']);
const RAW_TEXT_TAGS = new Set(['mermaid', 'codeblock', 'math']);

export function normalizeDocCalloutType(type: string | undefined): NonNullable<DocBlock['alertType']> {
  return type === 'tip' || type === 'important' || type === 'warning' || type === 'caution' ? type : 'note';
}

// ============================================================================
// URL / SVG Sanitization (XSS & Protocol Allowlist)
// ============================================================================

export function sanitizeSafeHref(raw: string | undefined): string {
  if (!raw) return '#';
  const trimmed = raw.trim();
  if (!trimmed) return '#';
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) {
    return trimmed.startsWith('//') ? '#' : trimmed;
  }
  const colonIdx = trimmed.indexOf(':');
  if (colonIdx === -1) return trimmed;
  const scheme = trimmed.slice(0, colonIdx + 1).toLowerCase();
  if (scheme === 'http:' || scheme === 'https:' || scheme === 'mailto:') {
    return trimmed;
  }
  return '#';
}

export function sanitizeSafeImageSrc(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('assets/') || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
    return trimmed;
  }
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('https://') || lower.startsWith('http://')) {
    return trimmed;
  }
  if (/^data:image\/(?:png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export function sanitizeSvgMarkup(rawSvg: string): string {
  return rawSvg
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject\b[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<iframe\b[\s\S]*?<\/iframe>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:href|xlink:href)\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*')/gi, 'href="#"');
}

// ============================================================================
// LiteXML Entity Helpers & Dirty-Input Tolerant Tokenizer
// ============================================================================

export function decodeXmlEntities(input: string): string {
  return input
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
}

export function escapeXmlAttr(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function escapeXmlText(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Haklex reads this markup with an HTML parser, which treats CDATA as a bogus comment. */
export function normalizeXmlForLitexml(xml: string): string {
  const source = xml.trim();
  if (!source) return '<doc><p></p></doc>';
  const markup = source.replace(
    /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>/g,
    (token, content: string | undefined) => content === undefined ? token : escapeXmlText(content),
  );
  return /^<doc[\s>]/i.test(markup) ? markup : '<doc>\n' + markup + '\n</doc>';
}

function parseAttributes(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([a-zA-Z_][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(raw)) !== null) {
    attrs[m[1]!] = decodeXmlEntities(m[2] ?? m[3] ?? '');
  }
  return attrs;
}

function findTagClose(xml: string, openLt: number): number {
  let gt = openLt + 1;
  let inQuote: '"' | "'" | null = null;
  while (gt < xml.length) {
    const ch = xml[gt]!;
    if (inQuote) {
      if (ch === inQuote) inQuote = null;
    } else if (ch === '"' || ch === "'") {
      inQuote = ch;
    } else if (ch === '>') {
      return gt;
    } else if (ch === '<' && !inQuote) {
      // Unescaped '<' encountered before '>', meaning openLt was likely a literal comparison operator.
      return -1;
    }
    gt++;
  }
  return -1;
}

function isPlausibleOpenTag(inner: string): boolean {
  return /^[A-Za-z_][A-Za-z0-9_:-]*(?:\s+[\s\S]*)?$/.test(inner);
}

function readRawXmlText(raw: string): string {
  let text = '';
  let offset = 0;
  for (const match of raw.matchAll(/<!\[CDATA\[([\s\S]*?)\]\]>/g)) {
    text += decodeXmlEntities(raw.slice(offset, match.index)) + match[1];
    offset = match.index + match[0].length;
  }
  return text + decodeXmlEntities(raw.slice(offset));
}

/**
 * Pure TypeScript LiteXML tokenizer tolerant of unescaped `<` / `&` in LLM prose
 * (`x < 10 && y > 0`), raw-text tags (`<math>`, `<mermaid>`, `<codeblock>`), and CDATA.
 */
export function parseXmlFragment(xml: string): Array<XmlNode | string> {
  const root: Array<XmlNode | string> = [];
  const stack: Array<{
    tag: string;
    attrs: Record<string, string>;
    children: Array<XmlNode | string>;
    startIdx: number;
    innerStartIdx: number;
  }> = [];

  const pushNode = (node: XmlNode | string) => {
    const parent = stack[stack.length - 1];
    if (parent) parent.children.push(node);
    else root.push(node);
  };

  let i = 0;
  const len = xml.length;
  while (i < len) {
    const lt = xml.indexOf('<', i);
    if (lt === -1) {
      const txt = decodeXmlEntities(xml.slice(i));
      if (txt) pushNode(txt);
      break;
    }

    if (lt > i) {
      const txt = decodeXmlEntities(xml.slice(i, lt));
      if (txt) pushNode(txt);
    }

    if (xml.startsWith('<!--', lt)) {
      const end = xml.indexOf('-->', lt + 4);
      i = end === -1 ? len : end + 3;
      continue;
    }

    if (xml.startsWith('<![CDATA[', lt)) {
      const end = xml.indexOf(']]>', lt + 9);
      pushNode(end === -1 ? xml.slice(lt + 9) : xml.slice(lt + 9, end));
      i = end === -1 ? len : end + 3;
      continue;
    }

    // Closing tag `</tag>`
    if (xml.startsWith('</', lt)) {
      const closeMatch = xml.slice(lt).match(/^<\/([A-Za-z_][A-Za-z0-9_:-]*)\s*>/);
      if (closeMatch) {
        const closeTag = closeMatch[1]!.toLowerCase();
        const closeEnd = lt + closeMatch[0].length;
        let matchIdx = -1;
        for (let s = stack.length - 1; s >= 0; s--) {
          if (stack[s]!.tag === closeTag) {
            matchIdx = s;
            break;
          }
        }
        if (matchIdx !== -1) {
          while (stack.length > matchIdx) {
            const popped = stack.pop()!;
            pushNode({
              tag: popped.tag,
              attrs: popped.attrs,
              children: popped.children,
              rawInner: xml.slice(popped.innerStartIdx, lt),
              rawOuter: xml.slice(popped.startIdx, closeEnd),
              offset: popped.startIdx,
            });
          }
        }
        i = closeEnd;
        continue;
      }
      // Malformed closing sequence: emit literal '<'
      pushNode('<');
      i = lt + 1;
      continue;
    }

    // Must start with `[A-Za-z_]` to be an XML opening tag; otherwise treat `<` as literal (e.g. `x < 10`)
    const nextCh = xml[lt + 1] ?? '';
    if (!/[A-Za-z_]/.test(nextCh)) {
      pushNode('<');
      i = lt + 1;
      continue;
    }

    const gt = findTagClose(xml, lt);
    if (gt === -1) {
      pushNode('<');
      i = lt + 1;
      continue;
    }

    const rawTagContent = xml.slice(lt + 1, gt).trim();
    const selfClosingExplicit = rawTagContent.endsWith('/');
    const cleanContent = selfClosingExplicit
      ? rawTagContent.slice(0, -1).trim()
      : rawTagContent;

    if (!isPlausibleOpenTag(cleanContent)) {
      pushNode('<');
      i = lt + 1;
      continue;
    }

    const spaceIdx = cleanContent.search(/\s/);
    const tagName = (spaceIdx === -1 ? cleanContent : cleanContent.slice(0, spaceIdx)).toLowerCase();
    const attrStr = spaceIdx === -1 ? '' : cleanContent.slice(spaceIdx + 1);
    const attrs = parseAttributes(attrStr);
    const isVoid = selfClosingExplicit || VOID_TAGS.has(tagName);

    if (isVoid) {
      pushNode({
        tag: tagName,
        attrs,
        children: [],
        rawInner: '',
        rawOuter: xml.slice(lt, gt + 1),
        offset: lt,
      });
      i = gt + 1;
      continue;
    }

    // For raw-text tags (<math>, <mermaid>, <codeblock>), scan directly for their matching `</tag>`
    // so expressions like `<math>a < b && c > d</math>` don't parse `< b` as markup.
    if (RAW_TEXT_TAGS.has(tagName)) {
      const closeRe = new RegExp(`<!\\[CDATA\\[[\\s\\S]*?\\]\\]>|</${tagName}\\s*>`, 'gi');
      const rest = xml.slice(gt + 1);
      let closeHit = closeRe.exec(rest);
      while (closeHit?.[0].startsWith('<![CDATA[')) closeHit = closeRe.exec(rest);
      if (closeHit) {
        const rawInner = rest.slice(0, closeHit.index);
        const endPos = gt + 1 + closeHit.index + closeHit[0].length;
        pushNode({
          tag: tagName,
          attrs,
          children: [readRawXmlText(rawInner)],
          rawInner,
          rawOuter: xml.slice(lt, endPos),
          offset: lt,
        });
        i = endPos;
        continue;
      }
    }

    stack.push({
      tag: tagName,
      attrs,
      children: [],
      startIdx: lt,
      innerStartIdx: gt + 1,
    });
    i = gt + 1;
  }

  while (stack.length > 0) {
    const popped = stack.pop()!;
    pushNode({
      tag: popped.tag,
      attrs: popped.attrs,
      children: popped.children,
      rawInner: xml.slice(popped.innerStartIdx),
      rawOuter: xml.slice(popped.startIdx),
      offset: popped.startIdx,
    });
  }

  return root;
}

export function extractPlainText(nodes: Array<XmlNode | string>): string {
  const parts: string[] = [];
  for (const n of nodes) {
    if (typeof n === 'string') {
      parts.push(n);
    } else if (n.tag === 'ref') {
      const inner = extractPlainText(n.children).trim();
      const target =
        n.attrs.whiteboard ??
        n.attrs.artboard ??
        n.attrs.html ??
        n.attrs.verify ??
        n.attrs.report ??
        n.attrs.storyboard ??
        n.attrs.document ??
        n.attrs.slides ??
        '';
      parts.push(inner || target);
    } else if (n.tag === 'ask') {
      const opts = n.children
        .filter((c): c is XmlNode => typeof c !== 'string' && c.tag === 'option')
        .map((c) => extractPlainText(c.children).trim());
      parts.push(`[${opts.join(' / ')}]`);
    } else {
      parts.push(extractPlainText(n.children));
    }
  }
  return parts.join('').replace(/\s+/g, ' ').trim();
}

const REF_KIND_KEYS = [
  'whiteboard',
  'artboard',
  'html',
  'document',
  'slides',
  'verify',
  'report',
  'storyboard',
] as const;

export function parseRefAttrs(node: XmlNode): DocRef | null {
  for (const kindKey of REF_KIND_KEYS) {
    const artifactId = node.attrs[kindKey];
    if (artifactId) {
      const label = extractPlainText(node.children).trim() || undefined;
      return {
        targetKind: kindKey,
        artifactId,
        subId: node.attrs.block ?? node.attrs.group ?? node.attrs.frame ?? node.attrs.shot ?? undefined,
        label,
        group: node.attrs.group,
        block: node.attrs.block,
        frame: node.attrs.frame,
        to: node.attrs.to,
        shot: node.attrs.shot,
        embed: node.attrs.embed === 'true',
      };
    }
  }
  return null;
}

function collectAsksAndRefs(
  nodes: Array<XmlNode | string>,
  asks: DocAsk[],
  refs: DocRef[],
): void {
  for (const n of nodes) {
    if (typeof n === 'string') continue;
    if (n.tag === 'ask' && n.attrs.id) {
      const options = n.children
        .filter((c): c is XmlNode => typeof c !== 'string' && c.tag === 'option')
        .map((opt) => ({
          value: opt.attrs.value ?? extractPlainText(opt.children).trim(),
          label: extractPlainText(opt.children).trim() || opt.attrs.value || '',
        }));
      asks.push({
        askId: n.attrs.id,
        prompt: n.attrs.prompt ?? n.attrs.id,
        options: options.length > 0 ? options : undefined,
        recommend: n.attrs.recommend,
        chosenValue: n.attrs.chosen,
        submitted: n.attrs.submitted === 'true',
      });
    } else if (n.tag === 'ref') {
      const ref = parseRefAttrs(n);
      if (ref) refs.push(ref);
    }
    if (n.children.length > 0) {
      collectAsksAndRefs(n.children, asks, refs);
    }
  }
}

function makeStableBlockId(rawId: string | undefined, idx: number, prefix: string): string {
  const cleaned = (rawId ?? '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
  if (cleaned.length > 0) return cleaned;
  const safePrefix = prefix.replace(/^[^a-zA-Z0-9]+/, '').replace(/[^a-zA-Z0-9_-]/g, '') || 'blk';
  return `${safePrefix}_${idx + 1}`.slice(0, 64);
}

export function parseDocXml(xml: string): { blocks: DocBlock[]; warnings: string[] } {
  const warnings: string[] = [];
  const topNodes = parseXmlFragment(xml);
  const docNode = topNodes.find((n): n is XmlNode => typeof n !== 'string' && n.tag === 'doc');

  // Detect unclosed or dangling root structure if non-trivial text ended up outside tags
  if (docNode) {
    const danglingText = docNode.children.filter((n): n is string => typeof n === 'string' && n.trim().length > 0);
    if (danglingText.length > 0) {
      warnings.push(`Document contains unwrapped text outside block tags: "${danglingText[0]!.trim().slice(0, 60)}"`);
    }
  }

  const elements = docNode
    ? docNode.children.filter((n): n is XmlNode => typeof n !== 'string')
    : topNodes.filter((n): n is XmlNode => typeof n !== 'string');

  const blocks: DocBlock[] = [];
  elements.forEach((node, idx) => {
    const tag = node.tag;
    const blockId = makeStableBlockId(node.attrs.id, idx, tag || 'blk');
    const asks: DocAsk[] = [];
    const refs: DocRef[] = [];
    collectAsksAndRefs(node.children, asks, refs);

    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4' || tag === 'h5' || tag === 'h6') {
      const level = Math.min(Number(tag.slice(1)), 4) as 1 | 2 | 3 | 4;
      blocks.push({
        blockId,
        type: 'heading',
        level,
        markdown: extractPlainText(node.children),
        rawXml: node.rawInner,
        rawOuterXml: node.rawOuter,
        ...(asks.length ? { asks } : {}),
        ...(refs.length ? { refs } : {}),
      });
      return;
    }

    if (tag === 'p') {
      blocks.push({
        blockId,
        type: 'paragraph',
        markdown: extractPlainText(node.children),
        rawXml: node.rawInner,
        rawOuterXml: node.rawOuter,
        ...(asks.length ? { asks } : {}),
        ...(refs.length ? { refs } : {}),
      });
      return;
    }

    if (tag === 'alert' || tag === 'banner') {
      blocks.push({
        blockId,
        type: 'callout',
        alertType: normalizeDocCalloutType(node.attrs.type),
        markdown: extractPlainText(node.children),
        rawXml: node.rawInner,
        rawOuterXml: node.rawOuter,
        ...(asks.length ? { asks } : {}),
        ...(refs.length ? { refs } : {}),
      });
      return;
    }

    if (tag === 'mermaid') {
      blocks.push({
        blockId,
        type: 'mermaid',
        markdown: readRawXmlText(node.rawInner).trim(),
        rawOuterXml: node.rawOuter,
      });
      return;
    }

    if (tag === 'math') {
      blocks.push({
        blockId,
        type: 'math',
        markdown: decodeXmlEntities(node.rawInner).trim(),
        rawOuterXml: node.rawOuter,
      });
      return;
    }

    if (tag === 'codeblock' || tag === 'pre') {
      const codeChild = node.children.find((c): c is XmlNode => typeof c !== 'string' && c.tag === 'code');
      const codeText = codeChild ? decodeXmlEntities(codeChild.rawInner) : decodeXmlEntities(node.rawInner);
      blocks.push({
        blockId,
        type: 'code',
        codeLang: node.attrs.lang ?? codeChild?.attrs.lang,
        markdown: codeText.replace(/^\n+|\n+$/g, ''),
        rawOuterXml: node.rawOuter,
      });
      return;
    }

    if (tag === 'chart') {
      const rawJson = node.children.map((c) => (typeof c === 'string' ? c : c.rawOuter)).join('').trim();
      let chartSpec: Record<string, unknown> | undefined;
      try {
        chartSpec = JSON.parse(rawJson) as Record<string, unknown>;
      } catch (err) {
        warnings.push(`Chart block "${blockId}" JSON parse failed: ${String(err)}`);
      }
      blocks.push({
        blockId,
        type: 'chart',
        markdown: typeof chartSpec?.title === 'string' ? chartSpec.title : 'Chart',
        chartSpec,
        rawOuterXml: node.rawOuter,
      });
      return;
    }

    if (tag === 'steps') {
      const steps: DocStepItem[] = node.children
        .filter((c): c is XmlNode => typeof c !== 'string' && c.tag === 'step')
        .map((st, sIdx) => ({
          id: st.attrs.id ?? `${blockId}_step_${sIdx + 1}`,
          title: st.attrs.title ?? `Step ${sIdx + 1}`,
          bodyXml: st.rawInner,
        }));
      blocks.push({
        blockId,
        type: 'steps',
        steps,
        markdown: steps.map((s) => `${s.title}: ${extractPlainText(parseXmlFragment(s.bodyXml))}`).join('\n'),
        rawOuterXml: node.rawOuter,
        ...(asks.length ? { asks } : {}),
        ...(refs.length ? { refs } : {}),
      });
      return;
    }

    if (tag === 'table') {
      const tableRows: DocTableCell[][] = [];
      const rowNodes = node.children.filter((c): c is XmlNode => typeof c !== 'string' && c.tag === 'tr');
      for (const tr of rowNodes) {
        const row: DocTableCell[] = tr.children
          .filter((c): c is XmlNode => typeof c !== 'string' && (c.tag === 'th' || c.tag === 'td'))
          .map((cell) => ({
            isHeader: cell.tag === 'th',
            contentXml: cell.rawInner.trim(),
          }));
        if (row.length > 0) tableRows.push(row);
      }
      blocks.push({
        blockId,
        type: 'table',
        tableRows,
        markdown: tableRows
          .map((r) => `| ${r.map((c) => extractPlainText(parseXmlFragment(c.contentXml))).join(' | ')} |`)
          .join('\n'),
        rawOuterXml: node.rawOuter,
        ...(refs.length ? { refs } : {}),
      });
      return;
    }

    if (tag === 'details') {
      const innerCode = node.children.find(
        (c): c is XmlNode => typeof c !== 'string' && c.tag === 'codeblock',
      );
      const codeLang = innerCode?.attrs.lang;
      const markdown = innerCode
        ? decodeXmlEntities(innerCode.rawInner).replace(/^\n+|\n+$/g, '')
        : extractPlainText(node.children);
      blocks.push({
        blockId,
        type: 'details',
        summary: node.attrs.summary ?? '详情',
        detailsOpen: node.attrs.open === 'true',
        codeLang,
        markdown,
        rawXml: node.rawInner,
        rawOuterXml: node.rawOuter,
        ...(asks.length ? { asks } : {}),
        ...(refs.length ? { refs } : {}),
      });
      return;
    }

    if (tag === 'ul' || tag === 'ol') {
      const liNodes = node.children.filter((c): c is XmlNode => typeof c !== 'string' && c.tag === 'li');
      const hasCheckbox = liNodes.some((li) => li.attrs.checked !== undefined);
      const listItems = liNodes.map((li) => ({
        checked:
          li.attrs.checked === 'true'
            ? true
            : li.attrs.checked === 'false'
              ? false
              : undefined,
        contentXml: li.rawInner.trim(),
      }));
      blocks.push({
        blockId,
        type: hasCheckbox ? 'checklist' : 'list',
        ordered: tag === 'ol',
        listStart: node.attrs.start ? Number(node.attrs.start) : undefined,
        listItems,
        markdown: listItems
          .map((li, lIdx) =>
            hasCheckbox
              ? `- [${li.checked ? 'x' : ' '}] ${extractPlainText(parseXmlFragment(li.contentXml))}`
              : tag === 'ol'
                ? `${(Number(node.attrs.start) || 1) + lIdx}. ${extractPlainText(parseXmlFragment(li.contentXml))}`
                : `- ${extractPlainText(parseXmlFragment(li.contentXml))}`,
          )
          .join('\n'),
        rawOuterXml: node.rawOuter,
        ...(refs.length ? { refs } : {}),
      });
      return;
    }

    if (tag === 'blockquote') {
      blocks.push({
        blockId,
        type: 'quote',
        markdown: extractPlainText(node.children),
        rawXml: node.rawInner,
        rawOuterXml: node.rawOuter,
        ...(refs.length ? { refs } : {}),
      });
      return;
    }

    if (tag === 'hr') {
      blocks.push({
        blockId,
        type: 'hr',
        markdown: '---',
        rawOuterXml: node.rawOuter,
      });
      return;
    }

    if (tag === 'img') {
      blocks.push({
        blockId,
        type: 'image',
        imageSrc: node.attrs.src ?? '',
        imageAlt: node.attrs.alt,
        imageWidth: node.attrs.width,
        imageHeight: node.attrs.height,
        imageCaption: node.attrs.caption,
        markdown: node.attrs.caption ?? node.attrs.alt ?? '',
        rawOuterXml: node.rawOuter,
      });
      return;
    }

    if (tag === 'footnote-section') {
      const footnotes: DocFootnoteDef[] = node.children
        .filter((c): c is XmlNode => typeof c !== 'string' && c.tag === 'def')
        .map((def, fIdx) => ({
          ref: def.attrs.ref ?? String(fIdx + 1),
          contentXml: def.rawInner.trim(),
        }));
      blocks.push({
        blockId,
        type: 'footnote_section',
        footnotes,
        markdown: footnotes.map((f) => `[${f.ref}] ${extractPlainText(parseXmlFragment(f.contentXml))}`).join('\n'),
        rawOuterXml: node.rawOuter,
      });
      return;
    }

    if (
      tag === 'grid' ||
      tag === 'nested-doc' ||
      tag === 'code-snippet' ||
      tag === 'link-card' ||
      tag === 'video' ||
      tag === 'attachment' ||
      tag === 'gallery'
    ) {
      blocks.push({
        blockId,
        type: tag === 'code-snippet' ? 'code' : 'paragraph',
        markdown:
          extractPlainText(node.children) ||
          node.attrs.title ||
          node.attrs.name ||
          node.attrs.url ||
          tag,
        rawXml: node.rawInner,
        rawOuterXml: node.rawOuter,
        ...(asks.length ? { asks } : {}),
        ...(refs.length ? { refs } : {}),
      });
      return;
    }

    if (tag === 'pending') {
      blocks.push({
        blockId,
        type: 'callout',
        alertType: 'warning',
        markdown: node.attrs.intent ? `[Pending] ${node.attrs.intent}` : '[Pending]',
        rawXml: node.rawInner,
        rawOuterXml: node.rawOuter,
      });
      return;
    }

    if (tag === 'ask') {
      collectAsksAndRefs([node], asks, refs);
      blocks.push({
        blockId,
        type: 'paragraph',
        markdown: node.attrs.prompt ?? extractPlainText([node]),
        rawXml: node.rawOuter,
        rawOuterXml: node.rawOuter,
        ...(asks.length ? { asks } : {}),
        ...(refs.length ? { refs } : {}),
      });
      return;
    }

    warnings.push(`Unsupported LiteXML top tag <${tag}> mapped to paragraph.`);
    blocks.push({
      blockId,
      type: 'paragraph',
      markdown: extractPlainText(node.children),
      rawXml: node.rawInner,
      rawOuterXml: node.rawOuter,
      ...(asks.length ? { asks } : {}),
      ...(refs.length ? { refs } : {}),
    });
  });

  return { blocks, warnings };
}

/**
 * Lossless serialization: whenever a block still carries `rawOuterXml`
 * (untouched since parse/creation), emit its exact original outer XML verbatim
 * instead of lossily regenerating tags/attributes/comments.
 */
export function serializeDocToXml(blocks: DocBlock[]): string {
  const lines: string[] = ['<doc>'];
  for (const b of blocks) {
    if (b.rawOuterXml) {
      lines.push(`  ${b.rawOuterXml.trim()}`);
      continue;
    }

    const idAttr = ` id="${escapeXmlAttr(b.blockId)}"`;
    if (b.type === 'heading') {
      const lvl = Math.min(Math.max(b.level ?? 1, 1), 4);
      const inner = b.rawXml ?? escapeXmlText(b.markdown);
      lines.push(`  <h${lvl}${idAttr}>${inner}</h${lvl}>`);
    } else if (b.type === 'paragraph') {
      const inner = b.rawXml ?? escapeXmlText(b.markdown);
      lines.push(`  <p${idAttr}>${inner}</p>`);
    } else if (b.type === 'callout') {
      const typeAttr = ` type="${escapeXmlAttr(b.alertType ?? 'note')}"`;
      const inner = b.rawXml ?? `<p>${escapeXmlText(b.markdown)}</p>`;
      lines.push(`  <alert${idAttr}${typeAttr}>${inner}</alert>`);
    } else if (b.type === 'mermaid') {
      lines.push(`  <mermaid${idAttr}>\n${escapeXmlText(b.markdown)}\n  </mermaid>`);
    } else if (b.type === 'chart' && b.chartSpec) {
      lines.push(`  <chart${idAttr}><![CDATA[${JSON.stringify(b.chartSpec, null, 2)}]]></chart>`);
    } else if (b.type === 'code') {
      const langAttr = b.codeLang ? ` lang="${escapeXmlAttr(b.codeLang)}"` : '';
      lines.push(`  <codeblock${idAttr}${langAttr}>${escapeXmlText(b.markdown)}</codeblock>`);
    } else if (b.type === 'math') {
      lines.push(`  <math${idAttr} display="block">${escapeXmlText(b.markdown)}</math>`);
    } else if (b.type === 'details') {
      const sumAttr = ` summary="${escapeXmlAttr(b.summary ?? '详情')}"`;
      const openAttr = b.detailsOpen !== undefined ? ` open="${b.detailsOpen}"` : '';
      const inner = b.codeLang
        ? `<codeblock lang="${escapeXmlAttr(b.codeLang)}">${escapeXmlText(b.markdown)}</codeblock>`
        : (b.rawXml ?? `<p>${escapeXmlText(b.markdown)}</p>`);
      lines.push(`  <details${idAttr}${sumAttr}${openAttr}>${inner}</details>`);
    } else if (b.type === 'steps' && b.steps) {
      lines.push(`  <steps${idAttr}>`);
      for (const st of b.steps) {
        lines.push(`    <step id="${escapeXmlAttr(st.id)}" title="${escapeXmlAttr(st.title)}">${st.bodyXml}</step>`);
      }
      lines.push('  </steps>');
    } else if (b.type === 'table' && b.tableRows) {
      lines.push(`  <table${idAttr}>`);
      for (const row of b.tableRows) {
        lines.push('    <tr>');
        for (const cell of row) {
          const ct = cell.isHeader ? 'th' : 'td';
          lines.push(`      <${ct}>${cell.contentXml}</${ct}>`);
        }
        lines.push('    </tr>');
      }
      lines.push('  </table>');
    } else if ((b.type === 'list' || b.type === 'checklist') && b.listItems) {
      const tag = b.ordered ? 'ol' : 'ul';
      const startAttr = b.ordered && b.listStart ? ` start="${b.listStart}"` : '';
      lines.push(`  <${tag}${idAttr}${startAttr}>`);
      for (const item of b.listItems) {
        const chk = item.checked !== undefined ? ` checked="${item.checked}"` : '';
        lines.push(`    <li${chk}>${item.contentXml}</li>`);
      }
      lines.push(`  </${tag}>`);
    } else if (b.type === 'quote') {
      lines.push(`  <blockquote${idAttr}><p>${b.rawXml ?? escapeXmlText(b.markdown)}</p></blockquote>`);
    } else if (b.type === 'hr') {
      lines.push(`  <hr${idAttr} />`);
    } else if (b.type === 'image') {
      const cap = b.imageCaption ? ` caption="${escapeXmlAttr(b.imageCaption)}"` : '';
      const alt = b.imageAlt ? ` alt="${escapeXmlAttr(b.imageAlt)}"` : '';
      const w = b.imageWidth !== undefined ? ` width="${escapeXmlAttr(String(b.imageWidth))}"` : '';
      const h = b.imageHeight !== undefined ? ` height="${escapeXmlAttr(String(b.imageHeight))}"` : '';
      lines.push(`  <img${idAttr} src="${escapeXmlAttr(b.imageSrc ?? '')}"${alt}${w}${h}${cap} />`);
    } else if (b.type === 'footnote_section' && b.footnotes) {
      lines.push(`  <footnote-section${idAttr}>`);
      for (const f of b.footnotes) {
        lines.push(`    <def ref="${escapeXmlAttr(f.ref)}">${f.contentXml}</def>`);
      }
      lines.push('  </footnote-section>');
    } else {
      lines.push(`  <p${idAttr}>${escapeXmlText(b.markdown)}</p>`);
    }
  }
  lines.push('</doc>');
  return lines.join('\n');
}

export function preserveUneditedDocXml(source: string, before: string, after: string): string {
  if (before === after) return source;
  const original = parseDocXml(source).blocks;
  const previous = new Map(parseDocXml(before).blocks.map((block) => [block.blockId, block.rawOuterXml]));
  const edited = parseDocXml(after).blocks;
  const sourceById = new Map(original.map((block) => [block.blockId, block.rawOuterXml]));
  const hasSameOrder = original.length === edited.length && original.every((block, i) => edited[i]?.blockId === block.blockId);
  const base = hasSameOrder ? source : after;
  const baseBlocks = hasSameOrder ? original : edited;
  let position = 0;
  let result = '';
  for (const [index, block] of baseBlocks.entries()) {
    const raw = block.rawOuterXml;
    if (!raw) continue;
    const start = base.indexOf(raw, position);
    if (start < 0) continue;
    const next = edited[index]!;
    const unchanged = previous.has(next.blockId) && previous.get(next.blockId) === next.rawOuterXml;
    const replacement = unchanged ? sourceById.get(next.blockId) : next.rawOuterXml;
    result += base.slice(position, start) + (replacement ?? raw);
    position = start + raw.length;
  }
  return result + base.slice(position);
}

export function updateAskInXml(
  xml: string,
  askId: string,
  { chosenValue, submitted }: { chosenValue?: string; submitted?: boolean },
): string {
  const tokens = /<!--[^]*?-->|<!\[CDATA\[[^]*?\]\]>|<ask(?=\s|\/?>)(?:[^>"']|"[^"]*"|'[^']*')*>/gi;
  return xml.replace(tokens, (tag) => {
    if (!tag.toLowerCase().startsWith('<ask') || parseAttributes(tag).id !== askId) return tag;
    const attributes = /\s+([\w:-]+)\s*=\s*(?:"[^"]*"|'[^']*')/g;
    const rest = tag.replace(attributes, (attr, name: string) =>
      (name === 'chosen' && chosenValue !== undefined) || (name === 'submitted' && submitted !== undefined) ? '' : attr,
    );
    const chosen = chosenValue === undefined ? '' : ` chosen="${escapeXmlAttr(chosenValue)}"`;
    const status = submitted ? ' submitted="true"' : '';
    return rest.replace(/\/?>$/, (close) => `${chosen}${status}${close}`);
  });
}

export function extractMarkdownFromBlocks(blocks: DocBlock[]): string {
  return blocks
    .map((b) => {
      if (b.type === 'heading') {
        return `${'#'.repeat(b.level ?? 1)} ${b.markdown}`;
      }
      if (b.type === 'code') {
        return `\`\`\`${b.codeLang ?? ''}\n${b.markdown}\n\`\`\``;
      }
      if (b.type === 'mermaid') {
        return `\`\`\`mermaid\n${b.markdown}\n\`\`\``;
      }
      if (b.type === 'callout') {
        return `> [!${(b.alertType ?? 'note').toUpperCase()}]\n> ${b.markdown}`;
      }
      return b.markdown;
    })
    .filter(Boolean)
    .join('\n\n');
}
