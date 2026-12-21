import fs from 'node:fs/promises';
import path from 'node:path';

const MAX_MARKDOWN_BYTES = 8 * 1024 * 1024;

export function extractMarkdownTitle(markdown: string): string | undefined {
  const match = markdown.match(/^\s*#\s+(.+?)\s*#*\s*$/m);
  return match?.[1]?.trim() || undefined;
}

export async function readMarkdownSource(
  filename: string,
  workspaceDir: string,
  artifactsDir: string,
): Promise<string> {
  const source = path.resolve(workspaceDir, filename);
  const roots = [workspaceDir, artifactsDir].filter((dir) => {
    const relative = path.relative(dir, source);
    return relative && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
  });
  if (!roots.length || path.extname(source).toLowerCase() !== '.md') {
    throw new Error('sourceFile must be a .md file inside the current workspace or its Craft artifact directory.');
  }

  const resolved = await fs.realpath(source);
  const realRoots = await Promise.all(roots.map((dir) => fs.realpath(dir)));
  if (!realRoots.some((dir) => {
    const relative = path.relative(dir, resolved);
    return relative && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
  })) {
    throw new Error('sourceFile resolves outside the current workspace and its Craft artifact directory.');
  }

  const stat = await fs.stat(resolved);
  if (!stat.isFile() || stat.size > MAX_MARKDOWN_BYTES) {
    throw new Error('sourceFile must be a regular Markdown file of at most 8 MiB.');
  }
  return fs.readFile(resolved, 'utf8');
}
