import type { JSONContent } from '@tiptap/core';
import { parseDocXml } from '../../../shared/doc-xml.js';
import type { DocBlock } from '../../../shared/schema.js';
export declare function docXmlToTiptapJson(xml: string, fallbackBlocks?: DocBlock[]): JSONContent;
export declare function tiptapJsonToDocXml(doc: JSONContent): string;
export declare function tiptapJsonToLiveHeadings(doc: JSONContent): Array<{
    blockId: string;
    level: number;
    text: string;
}>;
export { parseDocXml };
