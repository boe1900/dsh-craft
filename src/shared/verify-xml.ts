import {
  escapeXmlAttr,
  escapeXmlText,
  extractPlainText,
  parseRefAttrs,
  parseXmlFragment,
  type XmlNode,
} from './xml-utils.js';
import type { DocRef, VerifyClaim, VerifyGap, VerifyPayload } from './schema.js';

export function parseVerifyXml(
  xml: string,
  readEvidence?: (relSrc: string) => string | undefined,
): {
  title?: string;
  summaryXml?: string;
  linkedArtifactIds: string[];
  refs: DocRef[];
  claims: VerifyClaim[];
  gaps: VerifyGap[];
} {
  const top = parseXmlFragment(xml);
  const root = top.find((n): n is XmlNode => typeof n !== 'string' && n.tag === 'verify');
  const children = root ? root.children : top;

  const summaryParts: string[] = [];
  const refs: DocRef[] = [];
  const linkedArtifactIds = new Set<string>();
  const claims: VerifyClaim[] = [];
  const gaps: VerifyGap[] = [];

  for (const node of children) {
    if (typeof node === 'string') continue;

    if (node.tag === 'p') {
      summaryParts.push(node.rawOuter);
      continue;
    }

    if (node.tag === 'ref') {
      const ref = parseRefAttrs(node);
      if (ref) {
        refs.push(ref);
        linkedArtifactIds.add(ref.artifactId);
      }
      continue;
    }

    if (node.tag === 'claim') {
      const id = node.attrs.id || `claim_${claims.length + 1}`;
      const judge = node.attrs.judge === 'human' ? 'human' : 'agent';
      const titleEl = node.children.find((c): c is XmlNode => typeof c !== 'string' && c.tag === 'title');
      const resultEl = node.children.find((c): c is XmlNode => typeof c !== 'string' && c.tag === 'result');
      const outputEl = node.children.find((c): c is XmlNode => typeof c !== 'string' && c.tag === 'output');
      const askEl = node.children.find((c): c is XmlNode => typeof c !== 'string' && c.tag === 'ask');

      const detailParts = node.children
        .filter(
          (c): c is XmlNode =>
            typeof c !== 'string' && (c.tag === 'p' || c.tag === 'table'),
        )
        .map((c) => c.rawOuter);

      for (const pNode of node.children) {
        if (typeof pNode === 'string') continue;
        for (const sub of pNode.children) {
          if (typeof sub !== 'string' && sub.tag === 'ref') {
            const parsedRef = parseRefAttrs(sub);
            if (parsedRef) {
              refs.push(parsedRef);
              linkedArtifactIds.add(parsedRef.artifactId);
            }
          }
        }
      }

      const outputSrc = outputEl?.attrs.src;
      const inlineOutput = outputEl ? extractPlainText(outputEl.children).trim() : '';
      const rawOutput =
        (outputSrc ? readEvidence?.(outputSrc) : undefined) ?? (inlineOutput || undefined);

      const resultText = resultEl ? extractPlainText(resultEl.children).trim() : undefined;
      const copiedScalars = resultText ? [resultText] : [];

      claims.push({
        id,
        judge,
        claim: titleEl ? extractPlainText(titleEl.children).trim() : id,
        ...(resultText ? { resultSummary: resultText } : {}),
        copiedScalars,
        ...(node.attrs.from ? { from: node.attrs.from } : {}),
        ...(node.attrs.capturedAt ? { capturedAt: node.attrs.capturedAt } : {}),
        status: judge === 'human' ? 'unverified' : rawOutput ? 'verified' : 'unverified',
        ...(rawOutput ? { rawOutput } : {}),
        ...(outputSrc ? { outputSrc } : {}),
        ...(detailParts.length > 0 ? { detailXml: detailParts.join('\n') } : {}),
        ...(askEl ? { askText: extractPlainText(askEl.children).trim() } : {}),
        userVerdict: 'pending',
        humanLockedRejected: false,
      });
      continue;
    }

    if (node.tag === 'gap') {
      const id = node.attrs.id || `gap_${gaps.length + 1}`;
      const titleEl = node.children.find((c): c is XmlNode => typeof c !== 'string' && c.tag === 'title');
      const whyEl = node.children.find((c): c is XmlNode => typeof c !== 'string' && c.tag === 'why');
      const needsEl = node.children.find((c): c is XmlNode => typeof c !== 'string' && c.tag === 'needs');
      gaps.push({
        id,
        title: titleEl ? extractPlainText(titleEl.children).trim() : id,
        why: whyEl ? extractPlainText(whyEl.children).trim() : '',
        needs: needsEl ? extractPlainText(needsEl.children).trim() : '',
        waived: false,
      });
    }
  }

  return {
    title: root?.attrs.title,
    ...(summaryParts.length > 0 ? { summaryXml: summaryParts.join('\n') } : {}),
    linkedArtifactIds: [...linkedArtifactIds],
    refs,
    claims,
    gaps,
  };
}

export function serializeVerifyToXml(payload: VerifyPayload, title?: string): string {
  const lines: string[] = [`<verify title="${escapeXmlAttr(title || 'Verify Report')}">`];
  if (payload.summaryXml) {
    lines.push(`  ${payload.summaryXml}`);
  }

  for (const c of payload.claims) {
    const attrs = [
      `id="${escapeXmlAttr(c.id)}"`,
      `judge="${c.judge}"`,
      ...(c.from ? [`from="${escapeXmlAttr(c.from)}"`] : []),
      ...(c.capturedAt ? [`capturedAt="${escapeXmlAttr(c.capturedAt)}"`] : []),
    ].join(' ');
    lines.push(`  <claim ${attrs}>`);
    lines.push(`    <title>${escapeXmlText(c.claim)}</title>`);
    if (c.resultSummary) {
      lines.push(`    <result><code>${escapeXmlText(c.resultSummary)}</code></result>`);
    }
    if (c.detailXml) {
      lines.push(`    ${c.detailXml}`);
    }
    if (c.askText) {
      lines.push(`    <ask>${escapeXmlText(c.askText)}</ask>`);
    }
    if (c.outputSrc || c.rawOutput) {
      const src = c.outputSrc ?? `evidence/${c.id}.txt`;
      lines.push(`    <output src="${escapeXmlAttr(src)}" />`);
    }
    lines.push('  </claim>');
  }

  for (const g of payload.gaps) {
    lines.push(`  <gap id="${escapeXmlAttr(g.id)}">`);
    lines.push(`    <title>${escapeXmlText(g.title)}</title>`);
    lines.push(`    <why>${escapeXmlText(g.why)}</why>`);
    lines.push(`    <needs>${escapeXmlText(g.needs)}</needs>`);
    lines.push('  </gap>');
  }

  for (const r of payload.refs ?? []) {
    const gAttr = r.group ? ` group="${escapeXmlAttr(r.group)}"` : '';
    lines.push(`  <ref ${r.targetKind}="${escapeXmlAttr(r.artifactId)}"${gAttr} />`);
  }

  lines.push('</verify>');
  return lines.join('\n');
}
