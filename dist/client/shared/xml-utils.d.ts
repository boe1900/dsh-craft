import type { DocRef } from './schema.js';
export interface XmlNode {
    tag: string;
    attrs: Record<string, string>;
    children: Array<XmlNode | string>;
    rawInner: string;
    rawOuter: string;
    offset: number;
}
export declare function sanitizeSafeHref(raw: string | undefined): string;
export declare function sanitizeSafeImageSrc(raw: string | undefined): string | null;
export declare function sanitizeSvgMarkup(rawSvg: string): string;
export declare function decodeXmlEntities(input: string): string;
export declare function escapeXmlAttr(value: string): string;
export declare function escapeXmlText(value: string): string;
/**
 * Pure TypeScript LiteXML tokenizer tolerant of unescaped `<` / `&` in LLM prose
 * (`x < 10 && y > 0`), raw-text tags (`<math>`, `<mermaid>`, `<codeblock>`), and CDATA.
 */
export declare function parseXmlFragment(xml: string): Array<XmlNode | string>;
export declare function extractPlainText(nodes: Array<XmlNode | string>): string;
export declare function parseRefAttrs(node: XmlNode): DocRef | null;
