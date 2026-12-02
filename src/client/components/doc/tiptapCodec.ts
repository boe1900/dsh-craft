import type { JSONContent } from '@tiptap/core';
import type { XmlNode } from '../../../shared/doc-xml.js';
import {
  decodeXmlEntities,
  escapeXmlAttr,
  escapeXmlText,
  parseDocXml,
  parseRefAttrs,
  parseXmlFragment,
  sanitizeSafeHref,
} from '../../../shared/doc-xml.js';

function newStableId(prefix = 'blk'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

// ============================================================================
// LiteXML -> Tiptap JSONContent
// ============================================================================

type TiptapMark = { type: string; attrs?: Record<string, unknown> };

function inlineXmlToTiptapNodes(
  nodes: Array<XmlNode | string>,
  activeMarks: TiptapMark[] = [],
): JSONContent[] {
  const out: JSONContent[] = [];

  for (const node of nodes) {
    if (typeof node === 'string') {
      if (node.length > 0) {
        out.push({
          type: 'text',
          text: node,
          ...(activeMarks.length > 0 ? { marks: activeMarks.map((m) => ({ ...m })) } : {}),
        });
      }
      continue;
    }

    const tag = node.tag;
    if (tag === 'b' || tag === 'strong') {
      out.push(...inlineXmlToTiptapNodes(node.children, [...activeMarks, { type: 'bold' }]));
    } else if (tag === 'i' || tag === 'em') {
      out.push(...inlineXmlToTiptapNodes(node.children, [...activeMarks, { type: 'italic' }]));
    } else if (tag === 'u') {
      out.push(...inlineXmlToTiptapNodes(node.children, [...activeMarks, { type: 'underline' }]));
    } else if (tag === 's' || tag === 'del') {
      out.push(...inlineXmlToTiptapNodes(node.children, [...activeMarks, { type: 'strike' }]));
    } else if (tag === 'code') {
      out.push(...inlineXmlToTiptapNodes(node.children, [...activeMarks, { type: 'code' }]));
    } else if (tag === 'mark') {
      out.push(...inlineXmlToTiptapNodes(node.children, [...activeMarks, { type: 'highlight' }]));
    } else if (tag === 'a') {
      const href = sanitizeSafeHref(node.attrs.href);
      out.push(
        ...inlineXmlToTiptapNodes(node.children, [
          ...activeMarks,
          { type: 'link', attrs: { href } },
        ]),
      );
    } else if (tag === 'br') {
      out.push({ type: 'hardBreak' });
    } else if (tag === 'math') {
      out.push({
        type: 'inlineMath',
        attrs: {
          tex: decodeXmlEntities(node.rawInner),
          display: node.attrs.display === 'block',
        },
      });
    } else if (tag === 'footnote') {
      out.push({
        type: 'footnoteRef',
        attrs: { ref: node.attrs.ref ?? '1' },
      });
    } else if (tag === 'ref') {
      const parsed = parseRefAttrs(node);
      if (parsed) {
        out.push({
          type: 'docRef',
          attrs: {
            targetKind: parsed.targetKind,
            artifactId: parsed.artifactId,
            label: parsed.label ?? '',
            subId: parsed.subId ?? '',
            group: parsed.group ?? '',
            block: parsed.block ?? '',
            frame: parsed.frame ?? '',
            to: parsed.to ?? '',
            shot: parsed.shot ?? '',
            embed: Boolean(parsed.embed),
          },
        });
      }
    } else if (tag === 'ask') {
      const options = node.children
        .filter((c): c is XmlNode => typeof c !== 'string' && c.tag === 'option')
        .map((opt) => ({
          value: opt.attrs.value ?? opt.rawInner.trim(),
          label: opt.rawInner.trim() || opt.attrs.value || '',
        }));
      out.push({
        type: 'docAsk',
        attrs: {
          askId: node.attrs.id ?? newStableId('ask'),
          prompt: node.attrs.prompt ?? '',
          recommend: node.attrs.recommend ?? '',
          chosen: node.attrs.chosen ?? '',
          submitted: node.attrs.submitted === 'true',
          optionsJson: JSON.stringify(options),
        },
      });
    } else {
      out.push(...inlineXmlToTiptapNodes(node.children, activeMarks));
    }
  }

  return out;
}

function xmlBlockToTiptapNode(node: XmlNode, fallbackIdx: number): JSONContent {
  const tag = node.tag;
  const blockId = node.attrs.id || `${tag}_${fallbackIdx + 1}`;
  const align = node.attrs.align;
  const textAlign = align === 'left' || align === 'center' || align === 'right' || align === 'justify' ? align : null;

  if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
    const level = Number(tag.slice(1));
    const content = inlineXmlToTiptapNodes(node.children);
    return {
      type: 'heading',
      attrs: { level, blockId, textAlign },
      ...(content.length > 0 ? { content } : {}),
    };
  }

  if (tag === 'p') {
    const content = inlineXmlToTiptapNodes(node.children);
    return {
      type: 'paragraph',
      attrs: { blockId, textAlign },
      ...(content.length > 0 ? { content } : {}),
    };
  }

  if (tag === 'alert') {
    const innerEls = node.children.filter((c): c is XmlNode => typeof c !== 'string');
    const content =
      innerEls.length > 0
        ? innerEls.map((ch, idx) =>
            ch.tag === 'p'
              ? xmlBlockToTiptapNode({ ...ch, attrs: { ...ch.attrs, id: ch.attrs.id || `${blockId}_p${idx}` } }, idx)
              : xmlBlockToTiptapNode(ch, idx),
          )
        : [
            {
              type: 'paragraph',
              content: inlineXmlToTiptapNodes(node.children),
            },
          ];
    return {
      type: 'docAlert',
      attrs: {
        blockId,
        alertType: node.attrs.type ?? 'note',
      },
      content,
    };
  }

  if (tag === 'blockquote') {
    const innerEls = node.children.filter((c): c is XmlNode => typeof c !== 'string');
    const content =
      innerEls.length > 0
        ? innerEls.map((ch, idx) => xmlBlockToTiptapNode(ch, idx))
        : [{ type: 'paragraph', content: inlineXmlToTiptapNodes(node.children) }];
    return {
      type: 'blockquote',
      attrs: { blockId },
      content,
    };
  }

  if (tag === 'ul' || tag === 'ol') {
    const liNodes = node.children.filter((c): c is XmlNode => typeof c !== 'string' && c.tag === 'li');
    const taskList = liNodes.some((li) => li.attrs.checked !== undefined);
    return {
      type: taskList ? 'taskList' : tag === 'ol' ? 'orderedList' : 'bulletList',
      attrs: {
        blockId,
        ...(tag === 'ol' && node.attrs.start ? { start: Number(node.attrs.start) } : {}),
      },
      content: liNodes.map((li) => {
        const blocks = li.children.filter((c): c is XmlNode =>
          typeof c !== 'string' && ['p', 'ul', 'ol', 'blockquote', 'codeblock'].includes(c.tag));
        const content = blocks.length
          ? blocks.map((child, index) => xmlBlockToTiptapNode(child, index))
          : [{ type: 'paragraph', content: inlineXmlToTiptapNodes(li.children) }];
        if (content[0]?.type !== 'paragraph') content.unshift({ type: 'paragraph' });
        return {
          type: taskList ? 'taskItem' : 'listItem',
          ...(taskList ? { attrs: { checked: li.attrs.checked === 'true' } } : {}),
          content,
        };
      }),
    };
  }

  if (tag === 'codeblock' || tag === 'pre') {
    const codeChild = node.children.find((c): c is XmlNode => typeof c !== 'string' && c.tag === 'code');
    const text = (codeChild ? decodeXmlEntities(codeChild.rawInner) : decodeXmlEntities(node.rawInner))
      .replace(/^\n+|\n+$/g, '');
    return {
      type: 'codeBlock',
      attrs: { blockId, language: node.attrs.lang ?? codeChild?.attrs.lang ?? null },
      ...(text ? { content: [{ type: 'text', text }] } : {}),
    };
  }

  if (tag === 'hr') {
    return { type: 'horizontalRule', attrs: { blockId } };
  }

  if (tag === 'mermaid') {
    return {
      type: 'docMermaid',
      attrs: { blockId, code: decodeXmlEntities(node.rawInner).trim() },
    };
  }

  if (tag === 'chart') {
    const rawJson = node.children.map((c) => (typeof c === 'string' ? c : c.rawOuter)).join('').trim();
    return {
      type: 'docChart',
      attrs: { blockId, specJson: rawJson },
    };
  }

  if (tag === 'steps') {
    const steps = node.children
      .filter((c): c is XmlNode => typeof c !== 'string' && c.tag === 'step')
      .map((st, sIdx) => ({
        id: st.attrs.id ?? `${blockId}_step_${sIdx + 1}`,
        title: st.attrs.title ?? `Step ${sIdx + 1}`,
        bodyXml: st.rawInner,
      }));
    return {
      type: 'docSteps',
      attrs: { blockId, stepsJson: JSON.stringify(steps) },
    };
  }

  if (tag === 'table') {
    const rows = node.children
      .filter((c): c is XmlNode => typeof c !== 'string' && c.tag === 'tr')
      .map((tr) =>
        tr.children
          .filter((c): c is XmlNode => typeof c !== 'string' && (c.tag === 'th' || c.tag === 'td'))
          .map((cell) => ({ isHeader: cell.tag === 'th', contentXml: cell.rawInner.trim() })),
      )
      .filter((r) => r.length > 0);
    return {
      type: 'docTable',
      attrs: { blockId, rowsJson: JSON.stringify(rows) },
    };
  }

  if (tag === 'details') {
    const innerCode = node.children.find(
      (c): c is XmlNode => typeof c !== 'string' && c.tag === 'codeblock',
    );
    return {
      type: 'docDetails',
      attrs: {
        blockId,
        summary: node.attrs.summary ?? '查看详情',
        open: node.attrs.open === 'true',
        codeLang: innerCode?.attrs.lang ?? '',
        code: innerCode ? decodeXmlEntities(innerCode.rawInner).replace(/^\n+|\n+$/g, '') : '',
        bodyXml: innerCode ? '' : node.rawInner,
      },
    };
  }

  if (tag === 'math') {
    return {
      type: 'docMathBlock',
      attrs: { blockId, tex: decodeXmlEntities(node.rawInner).trim() },
    };
  }

  if (tag === 'img') {
    return {
      type: 'docImage',
      attrs: {
        blockId,
        src: node.attrs.src ?? '',
        alt: node.attrs.alt ?? '',
        width: node.attrs.width ?? '',
        height: node.attrs.height ?? '',
        caption: node.attrs.caption ?? '',
      },
    };
  }

  if (tag === 'footnote-section') {
    const defs = node.children
      .filter((c): c is XmlNode => typeof c !== 'string' && c.tag === 'def')
      .map((d, fIdx) => ({ ref: d.attrs.ref ?? String(fIdx + 1), contentXml: d.rawInner.trim() }));
    return {
      type: 'docFootnoteSection',
      attrs: { blockId, defsJson: JSON.stringify(defs) },
    };
  }

  // Fallback paragraph
  const content = inlineXmlToTiptapNodes(node.children);
  return {
    type: 'paragraph',
    attrs: { blockId },
    ...(content.length > 0 ? { content } : {}),
  };
}

export function docXmlToTiptapJson(xml: string): JSONContent {
  if (xml && xml.trim()) {
    const top = parseXmlFragment(xml);
    const docNode = top.find((n): n is XmlNode => typeof n !== 'string' && n.tag === 'doc');
    const elements = docNode
      ? docNode.children.filter((n): n is XmlNode => typeof n !== 'string')
      : top.filter((n): n is XmlNode => typeof n !== 'string');
    if (elements.length > 0) {
      return {
        type: 'doc',
        content: elements.map((el, idx) => xmlBlockToTiptapNode(el, idx)),
      };
    }
  }

  return {
    type: 'doc',
    content: [{ type: 'paragraph', attrs: { blockId: newStableId('p') } }],
  };
}

// ============================================================================
// Tiptap JSONContent -> Artideck LiteXML (`<doc>...</doc>`)
// ============================================================================

function serializeTiptapMarks(text: string, marks: TiptapMark[] = []): string {
  let out = escapeXmlText(text);
  for (const m of marks) {
    if (m.type === 'code') out = `<code>${out}</code>`;
    else if (m.type === 'bold') out = `<b>${out}</b>`;
    else if (m.type === 'italic') out = `<i>${out}</i>`;
    else if (m.type === 'underline') out = `<u>${out}</u>`;
    else if (m.type === 'strike') out = `<s>${out}</s>`;
    else if (m.type === 'highlight') out = `<mark>${out}</mark>`;
    else if (m.type === 'link') {
      const href = sanitizeSafeHref(String(m.attrs?.href ?? '#'));
      out = `<a href="${escapeXmlAttr(href)}">${out}</a>`;
    }
  }
  return out;
}

function serializeTiptapInline(content: JSONContent[] = []): string {
  const parts: string[] = [];
  for (const n of content) {
    if (n.type === 'text') {
      parts.push(serializeTiptapMarks(n.text ?? '', (n.marks as TiptapMark[] | undefined) ?? []));
    } else if (n.type === 'hardBreak') {
      parts.push('<br />');
    } else if (n.type === 'inlineMath') {
      const disp = n.attrs?.display ? ' display="block"' : '';
      parts.push(`<math${disp}>${escapeXmlText(String(n.attrs?.tex ?? ''))}</math>`);
    } else if (n.type === 'footnoteRef') {
      parts.push(`<footnote ref="${escapeXmlAttr(String(n.attrs?.ref ?? '1'))}" />`);
    } else if (n.type === 'docRef') {
      const a = n.attrs ?? {};
      const kind = String(a.targetKind || 'document');
      const attrs: string[] = [`${kind}="${escapeXmlAttr(String(a.artifactId ?? ''))}"`];
      if (a.to) attrs.push(`to="${escapeXmlAttr(String(a.to))}"`);
      if (a.frame) attrs.push(`frame="${escapeXmlAttr(String(a.frame))}"`);
      if (a.group) attrs.push(`group="${escapeXmlAttr(String(a.group))}"`);
      if (a.block) attrs.push(`block="${escapeXmlAttr(String(a.block))}"`);
      if (a.shot) attrs.push(`shot="${escapeXmlAttr(String(a.shot))}"`);
      if (a.embed) attrs.push(`embed="true"`);
      const label = String(a.label ?? '').trim();
      parts.push(label ? `<ref ${attrs.join(' ')}>${escapeXmlText(label)}</ref>` : `<ref ${attrs.join(' ')} />`);
    } else if (n.type === 'docAsk') {
      const a = n.attrs ?? {};
      const attrs: string[] = [`id="${escapeXmlAttr(String(a.askId ?? 'ask'))}"`];
      if (a.prompt) attrs.push(`prompt="${escapeXmlAttr(String(a.prompt))}"`);
      if (a.recommend) attrs.push(`recommend="${escapeXmlAttr(String(a.recommend))}"`);
      if (a.chosen) attrs.push(`chosen="${escapeXmlAttr(String(a.chosen))}"`);
      if (a.submitted) attrs.push(`submitted="true"`);
      let options: Array<{ value: string; label: string }> = [];
      try {
        options = JSON.parse(String(a.optionsJson ?? '[]')) as Array<{ value: string; label: string }>;
      } catch {
        options = [];
      }
      const optsXml = options
        .map((o) => `<option value="${escapeXmlAttr(o.value)}">${escapeXmlText(o.label)}</option>`)
        .join('');
      parts.push(`<ask ${attrs.join(' ')}>${optsXml}</ask>`);
    }
  }
  return parts.join('');
}

function serializeTiptapBlock(node: JSONContent, nested = false): string {
  const id = node.attrs?.blockId || (nested ? '' : newStableId('b'));
  const idAttr = id ? ` id="${escapeXmlAttr(String(id))}"` : '';

  const align = node.attrs?.textAlign;
  const alignAttr = align === 'left' || align === 'center' || align === 'right' || align === 'justify'
    ? ` align="${align}"`
    : '';

  switch (node.type) {
    case 'heading': {
      const lvl = Math.min(Math.max(Number(node.attrs?.level ?? 2), 1), 4);
      return `  <h${lvl}${idAttr}${alignAttr}>${serializeTiptapInline(node.content)}</h${lvl}>`;
    }
    case 'paragraph':
      return `  <p${idAttr}${alignAttr}>${serializeTiptapInline(node.content)}</p>`;
    case 'docAlert': {
      const typeAttr = ` type="${escapeXmlAttr(String(node.attrs?.alertType ?? 'note'))}"`;
      const inner = (node.content ?? []).map((c) => serializeTiptapBlock(c, true).trim()).join('');
      return `  <alert${idAttr}${typeAttr}>${inner}</alert>`;
    }
    case 'blockquote': {
      const inner = (node.content ?? []).map((c) => serializeTiptapBlock(c, true).trim()).join('');
      return `  <blockquote${idAttr}>${inner}</blockquote>`;
    }
    case 'bulletList':
    case 'taskList':
    case 'orderedList': {
      const tag = node.type === 'orderedList' ? 'ol' : 'ul';
      const startAttr = tag === 'ol' && node.attrs?.start ? ` start="${node.attrs.start}"` : '';
      const items = (node.content ?? [])
        .map((li) => {
          const children = li.content ?? [];
          const inlineParagraph = children.length === 1 && children[0]?.type === 'paragraph' && !children[0].attrs?.textAlign;
          const inner = inlineParagraph ? serializeTiptapInline(children[0]?.content)
            : children.map((child) => serializeTiptapBlock(child, true).trim()).join('');
          const checked = node.type === 'taskList' ? ` checked="${Boolean(li.attrs?.checked)}"` : '';
          return `    <li${checked}>${inner}</li>`;
        })
        .join('\n');
      return `  <${tag}${idAttr}${startAttr}>\n${items}\n  </${tag}>`;
    }
    case 'codeBlock': {
      const lang = node.attrs?.language ? ` lang="${escapeXmlAttr(String(node.attrs.language))}"` : '';
      const text = (node.content ?? []).map((c) => c.text ?? '').join('');
      return `  <codeblock${idAttr}${lang}>${escapeXmlText(text)}</codeblock>`;
    }
    case 'horizontalRule':
      return `  <hr${idAttr} />`;
    case 'docMermaid':
      return `  <mermaid${idAttr}>\n${escapeXmlText(String(node.attrs?.code ?? ''))}\n  </mermaid>`;
    case 'docChart':
      return `  <chart${idAttr}><![CDATA[${String(node.attrs?.specJson ?? '{}').replaceAll(']]>', ']]\\u003e')}]]></chart>`;
    case 'docSteps': {
      let steps: Array<{ id: string; title: string; bodyXml: string }> = [];
      try {
        steps = JSON.parse(String(node.attrs?.stepsJson ?? '[]'));
      } catch {
        steps = [];
      }
      const body = steps
        .map(
          (st) =>
            `    <step id="${escapeXmlAttr(st.id)}" title="${escapeXmlAttr(st.title)}">${st.bodyXml}</step>`,
        )
        .join('\n');
      return `  <steps${idAttr}>\n${body}\n  </steps>`;
    }
    case 'docTable': {
      let rows: Array<Array<{ isHeader: boolean; contentXml: string }>> = [];
      try {
        rows = JSON.parse(String(node.attrs?.rowsJson ?? '[]'));
      } catch {
        rows = [];
      }
      const rowsXml = rows
        .map(
          (r) =>
            `    <tr>\n${r
              .map((c) => `      <${c.isHeader ? 'th' : 'td'}>${c.contentXml}</${c.isHeader ? 'th' : 'td'}>`)
              .join('\n')}\n    </tr>`,
        )
        .join('\n');
      return `  <table${idAttr}>\n${rowsXml}\n  </table>`;
    }
    case 'docDetails': {
      const summary = escapeXmlAttr(String(node.attrs?.summary ?? '查看详情'));
      const openAttr = node.attrs?.open ? ' open="true"' : ' open="false"';
      const inner = node.attrs?.codeLang || node.attrs?.code
        ? `<codeblock lang="${escapeXmlAttr(String(node.attrs?.codeLang ?? 'ts'))}">${escapeXmlText(String(node.attrs?.code ?? ''))}</codeblock>`
        : String(node.attrs?.bodyXml ?? '');
      return `  <details${idAttr} summary="${summary}"${openAttr}>${inner}</details>`;
    }
    case 'docMathBlock':
      return `  <math${idAttr} display="block">${escapeXmlText(String(node.attrs?.tex ?? ''))}</math>`;
    case 'docImage': {
      const attrs: string[] = [`src="${escapeXmlAttr(String(node.attrs?.src ?? ''))}"`];
      if (node.attrs?.alt) attrs.push(`alt="${escapeXmlAttr(String(node.attrs.alt))}"`);
      if (node.attrs?.width) attrs.push(`width="${escapeXmlAttr(String(node.attrs.width))}"`);
      if (node.attrs?.height) attrs.push(`height="${escapeXmlAttr(String(node.attrs.height))}"`);
      if (node.attrs?.caption) attrs.push(`caption="${escapeXmlAttr(String(node.attrs.caption))}"`);
      return `  <img${idAttr} ${attrs.join(' ')} />`;
    }
    case 'docFootnoteSection': {
      let defs: Array<{ ref: string; contentXml: string }> = [];
      try {
        defs = JSON.parse(String(node.attrs?.defsJson ?? '[]'));
      } catch {
        defs = [];
      }
      const defsXml = defs
        .map((d) => `    <def ref="${escapeXmlAttr(d.ref)}">${d.contentXml}</def>`)
        .join('\n');
      return `  <footnote-section${idAttr}>\n${defsXml}\n  </footnote-section>`;
    }
    default:
      return '';
  }
}

export function tiptapJsonToDocXml(doc: JSONContent, sourceXml = ''): string {
  const top = parseXmlFragment(sourceXml);
  const root = top.find((node): node is XmlNode => typeof node !== 'string' && node.tag === 'doc');
  const original = new Map<string, { canonical: string; raw: string }>();
  (root?.children ?? top).filter((node): node is XmlNode => typeof node !== 'string').forEach((node, index) => {
    if (!node.attrs.id || original.has(node.attrs.id)) return;
    original.set(node.attrs.id, {
      canonical: serializeTiptapBlock(xmlBlockToTiptapNode(node, index)),
      raw: node.rawOuter,
    });
  });
  const attrs = Object.entries(root?.attrs ?? {})
    .map(([key, value]) => ` ${key}="${escapeXmlAttr(value)}"`)
    .join('');
  const body = (doc.content ?? [])
    .map((node) => {
      const formatted = serializeTiptapBlock(node);
      const previous = original.get(String(node.attrs?.blockId ?? ''));
      return previous?.canonical === formatted ? `  ${previous.raw}` : formatted;
    })
    .filter(Boolean)
    .join('\n');
  return `<doc${attrs}>
${body}
</doc>`;
}

export function tiptapJsonToLiveHeadings(doc: JSONContent): Array<{ blockId: string; level: number; text: string }> {
  const out: Array<{ blockId: string; level: number; text: string }> = [];
  for (const n of doc.content ?? []) {
    if (n.type === 'heading') {
      const blockId = String(n.attrs?.blockId ?? '');
      const level = Number(n.attrs?.level ?? 2);
      const text = (n.content ?? []).map((c) => c.text ?? '').join('').trim();
      if (text) out.push({ blockId, level, text });
    }
  }
  return out;
}

export { parseDocXml };
