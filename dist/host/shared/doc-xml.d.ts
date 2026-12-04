import type { DocBlock, DocRef } from './schema.js';
export interface XmlNode {
    tag: string;
    attrs: Record<string, string>;
    children: Array<XmlNode | string>;
    rawInner: string;
    rawOuter: string;
    offset: number;
}
export declare function normalizeDocCalloutType(type: string | undefined): NonNullable<DocBlock['alertType']>;
export declare function sanitizeSafeHref(raw: string | undefined): string;
export declare function sanitizeSafeImageSrc(raw: string | undefined): string | null;
export declare function sanitizeSvgMarkup(rawSvg: string): string;
export declare function decodeXmlEntities(input: string): string;
export declare function escapeXmlAttr(value: string): string;
export declare function escapeXmlText(value: string): string;
/** Haklex reads this markup with an HTML parser, which treats CDATA as a bogus comment. */
export declare function normalizeXmlForLitexml(xml: string): string;
/**
 * Pure TypeScript LiteXML tokenizer tolerant of unescaped `<` / `&` in LLM prose
 * (`x < 10 && y > 0`), raw-text tags (`<math>`, `<mermaid>`, `<codeblock>`), and CDATA.
 */
export declare function parseXmlFragment(xml: string): Array<XmlNode | string>;
export declare function extractPlainText(nodes: Array<XmlNode | string>): string;
export declare function parseRefAttrs(node: XmlNode): DocRef | null;
export declare function parseDocXml(xml: string): {
    blocks: DocBlock[];
    warnings: string[];
};
/**
 * Lossless serialization: whenever a block still carries `rawOuterXml`
 * (untouched since parse/creation), emit its exact original outer XML verbatim
 * instead of lossily regenerating tags/attributes/comments.
 */
export declare function serializeDocToXml(blocks: DocBlock[]): string;
export declare function preserveUneditedDocXml(source: string, before: string, after: string): string;
export declare function updateAskInXml(xml: string, askId: string, { chosenValue, submitted }: {
    chosenValue?: string;
    submitted?: boolean;
}): string;
export declare function extractMarkdownFromBlocks(blocks: DocBlock[]): string;
