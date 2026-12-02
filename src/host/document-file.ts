import { constants } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { SaxesParser } from 'saxes';
import { escapeXmlAttr, escapeXmlText } from '../shared/doc-xml.js';

const MAX_XML_BYTES = 8 * 1024 * 1024;

export function makeDocumentOutline(title: string, outline: string[]): string {
  const blocks = outline.flatMap((heading, index) => [
    `  <h2 id="section-${index + 1}">${escapeXmlText(heading)}</h2>`,
    `  <pending id="pending-${index + 1}" intent="${escapeXmlAttr(heading)}" />`,
  ]);
  return ['<doc>', `  <h1 id="title">${escapeXmlText(title)}</h1>`, ...blocks, '</doc>', ''].join('\n');
}

function contains(root: string, file: string): boolean {
  const relative = path.relative(root, file);
  return Boolean(relative) && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

export async function readDocumentXml(xmlFile: string, workspaceDir: string, artifactsDir: string): Promise<string> {
  const source = path.resolve(workspaceDir, xmlFile);
  const roots = [workspaceDir, artifactsDir].filter((dir) => contains(dir, source));
  if (path.extname(source).toLowerCase() !== '.xml' || roots.length === 0) {
    throw new Error('xmlFile must be an XML file inside the current workspace or its Craft artifact directory.');
  }

  const resolved = await fs.realpath(source);
  const realRoots = await Promise.all(roots.map((dir) => fs.realpath(dir)));
  if (!realRoots.some((dir) => contains(dir, resolved))) {
    throw new Error('xmlFile resolves outside the current workspace and its Craft artifact directory.');
  }

  const file = await fs.open(resolved, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stat = await file.stat();
    if (!stat.isFile() || stat.size > MAX_XML_BYTES) {
      throw new Error('xmlFile must be a regular file of at most 8 MiB.');
    }
    const bytes = Buffer.alloc(stat.size + 1);
    let length = 0;
    while (length < bytes.length) {
      const { bytesRead } = await file.read(bytes, length, bytes.length - length, length);
      if (!bytesRead) break;
      length += bytesRead;
    }
    const after = await file.stat();
    if (length !== stat.size || after.size !== stat.size || after.mtimeMs !== stat.mtimeMs) {
      throw new Error('xmlFile changed while it was being read. Retry after the file has been saved.');
    }
    const xml = new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, length));
    let root: string | undefined;
    const parser = new SaxesParser();
    parser.on('opentag', (tag) => { root ??= tag.name; });
    parser.on('doctype', () => { throw new Error('DOCTYPE is not supported in documents.'); });
    try {
      parser.write(xml).close();
      if (root !== 'doc') throw new Error('Expected one <doc> root element.');
    } catch (error) {
      throw new Error(`Invalid XML in ${xmlFile}: ${error instanceof Error ? error.message : String(error)}`);
    }
    return xml;
  } finally {
    await file.close();
  }
}
