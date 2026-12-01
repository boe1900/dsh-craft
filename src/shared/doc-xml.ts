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
}

const VOID_TAGS = new Set([
  'hr',
  'br',
  'img',
  'ref',
  'footnote',
]);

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
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function escapeXmlText(value: string): string {
  return value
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

/**
 * Pure TypeScript LiteXML tokenizer supporting nested tags, self-closing tags,
 * attributes, and `<![CDATA[...]]>` sections without relying on browser DOMParser.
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
    if (xml.startsWith('<!--', i)) {
      const end = xml.indexOf('-->', i + 4);
      i = end === -1 ? len : end + 3;
      continue;
    }

    if (xml.startsWith('<![CDATA[', i)) {
      const end = xml.indexOf(']]>', i + 9);
      const cdata = end === -1 ? xml.slice(i + 9) : xml.slice(i + 9, end);
      pushNode(cdata);
      i = end === -1 ? len : end + 3;
      continue;
    }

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

    if (xml.startsWith('</', lt)) {
      const gt = xml.indexOf('>', lt + 2);
      if (gt === -1) break;
      const closeTag = xml.slice(lt + 2, gt).trim().toLowerCase();
      // Unwind matching tag cleanly even if an inner tag wasn't closed.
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
          const finished: XmlNode = {
            tag: popped.tag,
            attrs: popped.attrs,
            children: popped.children,
            rawInner: xml.slice(popped.innerStartIdx, lt),
            rawOuter: xml.slice(popped.startIdx, gt + 1),
          };
          pushNode(finished);
        }
      }
      i = gt + 1;
      continue;
    }

    // Opening or self-closing tag
    let gt = lt + 1;
    let inQuote: '"' | "'" | null = null;
    while (gt < len) {
      const ch = xml[gt]!;
      if (inQuote) {
        if (ch === inQuote) inQuote = null;
      } else if (ch === '"' || ch === "'") {
        inQuote = ch;
      } else if (ch === '>') {
        break;
      }
      gt++;
    }
    if (gt >= len) break;

    const rawTagContent = xml.slice(lt + 1, gt).trim();
    const selfClosing = rawTagContent.endsWith('/') || VOID_TAGS.has(rawTagContent.split(/\s/)[0]!.toLowerCase());
    const cleanContent = rawTagContent.endsWith('/') ? rawTagContent.slice(0, -1).trim() : rawTagContent;
    const spaceIdx = cleanContent.search(/\s/);
    const tagName = (spaceIdx === -1 ? cleanContent : cleanContent.slice(0, spaceIdx)).toLowerCase();
    const attrStr = spaceIdx === -1 ? '' : cleanContent.slice(spaceIdx + 1);
    const attrs = parseAttributes(attrStr);

    if (!tagName) {
      i = gt + 1;
      continue;
    }

    if (selfClosing) {
      pushNode({
        tag: tagName,
        attrs,
        children: [],
        rawInner: '',
        rawOuter: xml.slice(lt, gt + 1),
      });
    } else {
      stack.push({
        tag: tagName,
        attrs,
        children: [],
        startIdx: lt,
        innerStartIdx: gt + 1,
      });
    }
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
  const cleaned = (rawId ?? '').replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned.length > 0 ? cleaned : `${prefix}_${idx + 1}`;
}

export function parseDocXml(xml: string): { blocks: DocBlock[]; warnings: string[] } {
  const warnings: string[] = [];
  const topNodes = parseXmlFragment(xml);
  const docNode = topNodes.find((n): n is XmlNode => typeof n !== 'string' && n.tag === 'doc');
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

    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
      const level = Number(tag.slice(1)) as 1 | 2 | 3 | 4;
      blocks.push({
        blockId,
        type: 'heading',
        level,
        markdown: extractPlainText(node.children),
        rawXml: node.rawOuter,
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
        ...(asks.length ? { asks } : {}),
        ...(refs.length ? { refs } : {}),
      });
      return;
    }

    if (tag === 'alert') {
      const t = node.attrs.type;
      const alertType =
        t === 'tip' || t === 'important' || t === 'warning' || t === 'caution' ? t : 'note';
      blocks.push({
        blockId,
        type: 'callout',
        alertType,
        markdown: extractPlainText(node.children),
        rawXml: node.rawInner,
        ...(asks.length ? { asks } : {}),
        ...(refs.length ? { refs } : {}),
      });
      return;
    }

    if (tag === 'mermaid') {
      blocks.push({
        blockId,
        type: 'mermaid',
        markdown: decodeXmlEntities(node.rawInner).trim(),
        rawXml: node.rawOuter,
      });
      return;
    }

    if (tag === 'math') {
      blocks.push({
        blockId,
        type: 'math',
        markdown: decodeXmlEntities(node.rawInner).trim(),
        rawXml: node.rawOuter,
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
        rawXml: node.rawOuter,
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
        rawXml: node.rawOuter,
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
        rawXml: node.rawOuter,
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
        rawXml: node.rawOuter,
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
        codeLang,
        markdown,
        rawXml: node.rawInner,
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
        rawXml: node.rawOuter,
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
        ...(refs.length ? { refs } : {}),
      });
      return;
    }

    if (tag === 'hr') {
      blocks.push({
        blockId,
        type: 'hr',
        markdown: '---',
        rawXml: node.rawOuter,
      });
      return;
    }

    if (tag === 'img') {
      blocks.push({
        blockId,
        type: 'image',
        imageSrc: node.attrs.src ?? '',
        imageWidth: node.attrs.width,
        imageHeight: node.attrs.height,
        imageCaption: node.attrs.caption,
        markdown: node.attrs.caption ?? node.attrs.alt ?? '',
        rawXml: node.rawOuter,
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
        rawXml: node.rawOuter,
      });
      return;
    }

    // Fallback generic block
    warnings.push(`Unsupported LiteXML top tag <${tag}> mapped to paragraph.`);
    blocks.push({
      blockId,
      type: 'paragraph',
      markdown: extractPlainText(node.children),
      rawXml: node.rawOuter,
      ...(asks.length ? { asks } : {}),
      ...(refs.length ? { refs } : {}),
    });
  });

  return { blocks, warnings };
}

export function serializeDocToXml(blocks: DocBlock[]): string {
  const lines: string[] = ['<doc>'];
  for (const b of blocks) {
    const idAttr = ` id="${escapeXmlAttr(b.blockId)}"`;
    if (b.type === 'heading') {
      const lvl = Math.min(Math.max(b.level ?? 1, 1), 4);
      const inner = b.rawXml && b.rawXml.startsWith('<h')
        ? parseXmlFragment(b.rawXml).find((n): n is XmlNode => typeof n !== 'string')?.rawInner ?? escapeXmlText(b.markdown)
        : escapeXmlText(b.markdown);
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
      const inner = b.codeLang
        ? `<codeblock lang="${escapeXmlAttr(b.codeLang)}">${escapeXmlText(b.markdown)}</codeblock>`
        : (b.rawXml ?? `<p>${escapeXmlText(b.markdown)}</p>`);
      lines.push(`  <details${idAttr}${sumAttr}>${inner}</details>`);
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
      lines.push(`  <img${idAttr} src="${escapeXmlAttr(b.imageSrc ?? '')}"${cap} />`);
    } else if (b.type === 'footnote_section' && b.footnotes) {
      lines.push(`  <footnote-section${idAttr}>`);
      for (const f of b.footnotes) {
        lines.push(`    <def ref="${escapeXmlAttr(f.ref)}">${f.contentXml}</def>`);
      }
      lines.push('  </footnote-section>');
    } else if (b.rawXml) {
      lines.push(`  ${b.rawXml}`);
    } else {
      lines.push(`  <p${idAttr}>${escapeXmlText(b.markdown)}</p>`);
    }
  }
  lines.push('</doc>');
  return lines.join('\n');
}

export function updateAskInXml(xml: string, askId: string, chosenValue: string): string {
  const escapedId = askId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(<ask\\b[^>]*\\bid=["']${escapedId}["'][^>]*)(>)`, 'i');
  return xml.replace(re, (_m, prefix: string, suffix: string) => {
    const cleaned = prefix.replace(/\s+chosen=["'][^"']*["']/i, '');
    return `${cleaned} chosen="${escapeXmlAttr(chosenValue)}"${suffix}`;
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
