import type { JSONContent } from '@tiptap/core';
import { parseDocXml } from '../../../shared/doc-xml.js';
export declare function docXmlToTiptapJson(xml: string): JSONContent;
export declare function tiptapJsonToDocXml(doc: JSONContent, sourceXml?: string): string;
export declare function tiptapJsonToLiveHeadings(doc: JSONContent): Array<{
    blockId: string;
    level: number;
    text: string;
}>;
export { parseDocXml };
