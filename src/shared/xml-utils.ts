import type { DocRef } from './schema.js';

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

