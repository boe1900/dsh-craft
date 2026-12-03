import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { SaxesParser } from 'saxes';
import { z } from 'zod';
import { escapeXmlText } from '../shared/doc-xml.js';
import { CRAFT_PPT_MASTER_ASSET_PATH } from '../shared/protocol.js';
import { SlidesPayloadSchema, StableIdSchema } from '../shared/schema.js';
import { artifactDirPath, assertSafeSegment } from './artifact-fs.js';

const VERSION = '6.10.1';
const ARCHIVE_SHA256 = '52675f5e4ce0e01996660a6adfb586ce47017683dd609b59b616ae286bff9e0d';
const RELEASE_URL = 'https://github.com/hugohe3/ppt-master/releases/download/v' + VERSION;
const ARCHIVE_NAME = 'ppt-master-skill-v' + VERSION + '.zip';
const run = promisify(execFile);
const SVG_LIMIT = 32 * 1024 * 1024;
const DECK_LIMIT = 64 * 1024 * 1024;
const PAGE_NAME = /^(\d{2,4})[_-][a-zA-Z0-9_-]{1,115}\.svg$/;
const ASSET_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg']);

export const PPT_MASTER_GUIDE = [
  'Create a Craft Quick Generate deck from the brief. For a new deck, call artifact_ppt_master with title to get an initialized project, cover SVG draft and exact coverPublishArgs.',
  'For a brief with enough material, outline the pages in one pass, adapt the cover draft in coverPath, set the SVG root lang to the deck language and call artifact_ppt_master with coverPublishArgs as soon as that page is saved.',
  'Before writing a chart or flow page, request applicable upstream guidance in one call, artifact_ppt_master({references:["chart","flow"]}). Consult the upstream Skill at skillPath for additional capabilities when the request needs them. Use pythonPath for any upstream Python commands.',
  'Save each page in svgDir with a zero-padded filename. Add each filename and stable page ID to rosterPath. Keep the ID when renaming a file. Use notes/<svg-stem>.md for speaker notes.',
  'For charts or tables that need PowerPoint data editing, author the upstream native-data markers and set nativeChartsAndTables:true. Use exportArgs returned by the latest preview publish. Update snapshotRev if artifact feedback advanced the revision. Craft runs the final checker and compiles PPTX.',
  'For revisions, use artifact_get with view:"feedback", edit the affected source pages and republish with replyToComments.',
].join('\n');

export const PPT_MASTER_REFERENCE_TOPICS = ['chart', 'flow'] as const;
const REFERENCE_FILES: Record<(typeof PPT_MASTER_REFERENCE_TOPICS)[number], readonly string[]> = {
  chart: [
    'references/executor-chart.md',
    'references/native-data-interface.md',
    'scripts/docs/native-data.md',
    'workflows/stages/verify-charts.md',
  ],
  flow: ['references/executor-structure.md', 'references/topology-assembly.md'],
};

function inside(root: string, filename: string): boolean {
  const relative = path.relative(root, filename);
  return relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative);
}

async function readFile(root: string, filename: string, limit: number): Promise<Buffer> {
  const resolved = await fs.realpath(filename);
  if (!inside(root, resolved)) throw new Error('File resolves outside its allowed directory.');
  const file = await fs.open(resolved, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const before = await file.stat();
    if (!before.isFile() || before.size > limit) throw new Error('File is not a regular file within its size limit.');
    const bytes = Buffer.alloc(before.size + 1);
    let offset = 0;
    while (offset < bytes.length) {
      const { bytesRead } = await file.read(bytes, offset, bytes.length - offset, offset);
      if (!bytesRead) break;
      offset += bytesRead;
    }
    const after = await file.stat();
    if (offset !== before.size || after.mtimeMs !== before.mtimeMs || after.size !== before.size) {
      throw new Error('File changed during publishing. Retry after saving.');
    }
    return bytes.subarray(0, offset);
  } finally {
    await file.close();
  }
}

async function python(executable: string, args: string[], timeout = 90_000): Promise<string> {
  try {
    const { stdout } = await run(executable, args, { timeout, maxBuffer: 4 * 1024 * 1024, windowsHide: true });
    return stdout;
  } catch (error) {
    const failure = error as Error & { stdout?: string; stderr?: string; code?: string; killed?: boolean };
    if (failure.code === 'ENOENT') throw new Error('Python executable not found: ' + executable, { cause: error });
    if (failure.killed) throw new Error('ppt-master exceeded the command time limit.', { cause: error });
    throw new Error(((failure.stdout?.slice(-4500) ?? '') + '\n' + (failure.stderr?.slice(-2500) ?? '')).trim() || failure.message, { cause: error });
  }
}

async function resolvePptMasterPython(): Promise<string> {
  const configured = process.env.CRAFT_PPT_MASTER_PYTHON;
  const runtime = process.env.DSH_PRIMARY_RUNTIME;
  const bundled = runtime && path.join(runtime, 'dependencies', 'python',
    ...(process.platform === 'win32' ? ['python.exe'] : ['bin', 'python3']));
  const system = process.platform === 'win32' ? 'python' : 'python3';
  const candidates = configured ? [configured] : bundled ? [bundled, system] : [system];
  const failures: string[] = [];
  for (const executable of candidates) {
    try {
      const output = await python(executable, ['-I', '-c',
        'import sys, pptx, lxml, PIL, numpy; assert (3, 10) <= sys.version_info[:2] <= (3, 14), sys.version; print(sys.executable)'], 10_000);
      const pythonPath = output.trim();
      if (!path.isAbsolute(pythonPath)) throw new Error('Python did not report an absolute executable path.');
      return pythonPath;
    } catch (error) {
      failures.push(executable + '\n' + (error instanceof Error ? error.message : String(error)));
    }
  }
  throw new Error('ppt-master requires Python 3.10–3.14 with python-pptx, lxml, Pillow and numpy. Set CRAFT_PPT_MASTER_PYTHON to that interpreter.\n' +
    failures.join('\n'));
}

let installing: Promise<{ pythonPath: string; skillPath: string }> | undefined;

export function getPptMasterRuntime() {
  installing ??= installPptMaster().catch((error) => {
    installing = undefined;
    throw error;
  });
  return installing;
}

async function installPptMaster() {
  const pythonPath = await resolvePptMasterPython();
  const cache = path.join(process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache'), 'dsh-craft', 'ppt-master');
  const installed = path.join(cache, VERSION);
  const skillRoot = path.join(installed, 'ppt-master', 'skills', 'ppt-master');
  let marker: string | undefined;
  try {
    marker = await fs.readFile(path.join(installed, 'sha256'), 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  if (marker !== ARCHIVE_SHA256) {
    await fs.mkdir(cache, { recursive: true });
    const staging = await fs.mkdtemp(path.join(cache, 'install-'));
    try {
      const response = await fetch(RELEASE_URL + '/' + ARCHIVE_NAME, { signal: AbortSignal.timeout(45_000) });
      if (!response.ok) throw new Error('Unable to download official ppt-master release (' + response.status + ').');
      const archive = Buffer.from(await response.arrayBuffer());
      if (createHash('sha256').update(archive).digest('hex') !== ARCHIVE_SHA256) throw new Error('ppt-master release checksum mismatch.');
      const zip = path.join(staging, ARCHIVE_NAME);
      await fs.writeFile(zip, archive);
      await python(pythonPath, ['-I', '-m', 'zipfile', '-e', zip, staging]);
      await fs.unlink(zip);
      await fs.writeFile(path.join(staging, 'sha256'), ARCHIVE_SHA256);
      try {
        await fs.rename(staging, installed);
      } catch (error) {
        if (await fs.readFile(path.join(installed, 'sha256'), 'utf8').catch(() => '') !== ARCHIVE_SHA256) throw error;
      }
    } finally {
      await fs.rm(staging, { recursive: true, force: true });
    }
  }
  return { pythonPath, skillPath: path.join(skillRoot, 'SKILL.md') };
}

export async function loadPptMasterReferences(topics: readonly (typeof PPT_MASTER_REFERENCE_TOPICS)[number][]) {
  const { skillPath } = await getPptMasterRuntime();
  const files = [...new Set(topics.flatMap((topic) => REFERENCE_FILES[topic]))];
  const sections = await Promise.all(files.map(async (file) => {
    const content = await fs.readFile(path.join(path.dirname(skillPath), file), 'utf8');
    return '## Upstream reference — ' + file + '\n\n' + content;
  }));
  return sections.join('\n\n');
}

export async function preparePptMasterProject(workspaceDir: string, title: string, aspectRatio: '16:9' | '4:3') {
  const runtime = await getPptMasterRuntime();
  const workspace = await fs.realpath(workspaceDir);
  const projects = path.join(workspace, 'projects');
  await fs.mkdir(projects, { recursive: true });
  const projectRoot = await fs.realpath(projects);
  if (!inside(workspace, projectRoot)) throw new Error('ppt-master projects must stay inside the current workspace.');
  const name = 'craft-ppt-' + randomUUID() + '_' + new Date().toISOString().slice(0, 10).replaceAll('-', '');
  const projectDir = path.join(projectRoot, name);
  const svgDir = path.join(projectDir, 'svg_output');
  const coverFile = '01_cover.svg';
  const rosterPath = path.join(projectDir, 'craft-slides.json');
  const is43 = aspectRatio === '4:3';
  const [width, height] = is43 ? [1024, 768] : [1280, 720];
  await python(runtime.pythonPath, [
    path.join(path.dirname(runtime.skillPath), 'scripts', 'project_manager.py'),
    'init', name, '--dir', projectRoot, '--format', is43 ? 'ppt43' : 'ppt169', '--quick-generate',
  ]);
  await fs.writeFile(rosterPath, JSON.stringify({ [coverFile]: 'cover' }, null, 2) + '\n', { flag: 'wx' });
  return {
    ...runtime,
    projectDir,
    svgDir,
    rosterPath,
    coverPath: path.join(svgDir, coverFile),
    coverSvg: [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Arial" data-pptx-page-role="cover">`,
      `  <rect id="background" data-pptx-role="background" x="0" y="0" width="${width}" height="${height}" fill="#F8F9FB"/>`,
      `  <g id="cover-title" data-pptx-bounds="96 ${height / 2 - 80} ${width - 192} 120">`,
      `    <text x="96" y="${height / 2}" font-size="56" font-weight="bold" fill="#162235">${escapeXmlText(title)}</text>`,
      '  </g>',
      '</svg>',
    ].join('\n'),
  };
}

function inspectSvg(xml: string, canvas?: string): { canvas: string; aspectRatio: '16:9' | '4:3'; assets: string[] } {
  const parser = new SaxesParser({ xmlns: true });
  const assets: string[] = [];
  let result: { canvas: string; aspectRatio: '16:9' | '4:3'; assets: string[] } | undefined;
  parser.on('doctype', () => { throw new Error('SVG documents must omit DOCTYPE.'); });
  parser.on('opentag', (tag) => {
    if (!result) {
      const [x, y, w, h] = (tag.attributes.viewBox?.value ?? '').trim().split(/[\s,]+/).map(Number);
      if (tag.local !== 'svg' || tag.uri !== 'http://www.w3.org/2000/svg' ||
          x !== 0 || y !== 0 || !Number.isFinite(w) || !Number.isFinite(h) || !(w! > 0 && h! > 0) ||
          (w / h !== 16 / 9 && w / h !== 4 / 3)) {
        throw new Error('Each SVG requires a 16:9 or 4:3 viewBox starting at 0 0.');
      }
      const viewBox = [x, y, w, h].join(' ');
      if (canvas && canvas !== viewBox) throw new Error('All pages must use the same viewBox.');
      result = { canvas: viewBox, aspectRatio: w / h === 4 / 3 ? '4:3' : '16:9', assets };
    }
    if (['script', 'foreignObject', 'iframe'].includes(tag.local)) throw new Error('Unsupported active content in SVG.');
    for (const attribute of Object.values(tag.attributes)) {
      if (/^on/i.test(attribute.local) || (attribute.prefix === 'xml' && attribute.local === 'base')) {
        throw new Error('Unsupported active content or base path in SVG.');
      }
      if (tag.local !== 'image' || attribute.local !== 'href') continue;
      const href = attribute.value;
      if (/^data:image\/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/=\s]+$/.test(href)) continue;
      if (!/^\.\.\/(?:images|icons)\/[A-Za-z0-9_./-]+$/.test(href)) {
        throw new Error('SVG image href must use ../images/, ../icons/ or embedded raster data.');
      }
      const relative = href.slice(3);
      if (relative.split('/').some((part) => !part || part === '.' || part === '..') ||
          !ASSET_EXTENSIONS.has(path.extname(relative).toLowerCase())) throw new Error('Invalid SVG image asset path.');
      assets.push(relative);
    }
  });
  parser.write(xml).close();
  if (!result) throw new Error('SVG is empty.');
  return result;
}

async function readOptional(root: string, filename: string, limit: number): Promise<Buffer | undefined> {
  try {
    return await readFile(root, filename, limit);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

export async function stagePptMasterDeck(options: {
  workspaceDir: string;
  baseDir: string;
  projectDir: string;
  artifactId: string;
  sessionId: string;
  previewOnly: boolean;
  nativeChartsAndTables: boolean;
}) {
  const workspace = await fs.realpath(options.workspaceDir);
  const project = await fs.realpath(path.resolve(workspace, options.projectDir));
  if (!inside(workspace, project)) throw new Error('ppt-master project must be inside the current workspace.');
  const dir = path.join(project, 'svg_output');
  if (await fs.realpath(dir) !== dir) throw new Error('svg_output must be a project directory.');
  const names = (await fs.readdir(dir)).filter((name) => name.endsWith('.svg'));
  if (!names.length || names.length > 100 || names.some((name) => !PAGE_NAME.test(name))) {
    throw new Error('svg_output requires 1–100 SVG pages with simple filenames.');
  }
  const prefixes = names.map((name) => PAGE_NAME.exec(name)![1]!);
  if (new Set(prefixes).size !== names.length || prefixes.some((prefix) => prefix.length !== prefixes[0]!.length)) {
    throw new Error('Use unique, equally padded numeric prefixes for slide filenames.');
  }
  names.sort();
  const roster = z.record(z.string(), StableIdSchema).parse(JSON.parse(
    (await readFile(project, path.join(project, 'craft-slides.json'), 64 * 1024)).toString('utf8'),
  ));
  const ids = names.map((name) => assertSafeSegment(roster[name] ?? '', 'slideId'));
  if (new Set(ids).size !== names.length) throw new Error('craft-slides.json must give every source page a unique stable ID.');

  const { pythonPath, skillPath } = await getPptMasterRuntime();
  const skill = path.dirname(skillPath);
  const stage = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), 'craft-ppt-master-'));
  const snapshot = randomUUID();
  const destination = path.join(artifactDirPath(options.baseDir, 'slides', options.artifactId), 'ppt-master', snapshot);
  try {
    await fs.mkdir(path.join(stage, 'svg_output'));
    await fs.mkdir(path.join(stage, 'notes'));
    let canvas: string | undefined;
    let aspectRatio: '16:9' | '4:3' = '16:9';
    let size = 0;
    const copiedAssets = new Set<string>();
    const slides = [];
    for (const [index, name] of names.entries()) {
      const svg = await readFile(project, path.join(dir, name), SVG_LIMIT);
      const inspected = inspectSvg(svg.toString('utf8'), canvas);
      canvas = inspected.canvas;
      aspectRatio = inspected.aspectRatio;
      size += svg.length;
      if (size > DECK_LIMIT) throw new Error('ppt-master source project exceeds 64 MiB.');
      await fs.writeFile(path.join(stage, 'svg_output', name), svg);
      for (const relative of inspected.assets) {
        if (copiedAssets.has(relative)) continue;
        const bytes = await readFile(project, path.join(project, relative), SVG_LIMIT);
        size += bytes.length;
        if (size > DECK_LIMIT) throw new Error('ppt-master source project exceeds 64 MiB.');
        const target = path.join(stage, relative);
        await fs.mkdir(path.dirname(target), { recursive: true });
        await fs.writeFile(target, bytes);
        copiedAssets.add(relative);
      }
      const noteName = name.slice(0, -4) + '.md';
      const note = await readOptional(project, path.join(project, 'notes', noteName), 64 * 1024);
      if (note) await fs.writeFile(path.join(stage, 'notes', noteName), note);
      slides.push({
        slideId: ids[index]!,
        sourceFile: path.posix.join('svg_output', name),
        notes: note?.toString('utf8').trimEnd() ?? '',
        layout: index === 0 ? 'cover' : 'blank',
        blocks: [],
      });
    }

    await python(pythonPath, [path.join(skill, 'scripts', 'finalize_svg.py'), stage, '-q']);
    const pptx = path.join(stage, 'deck.pptx');
    if (!options.previewOnly) {
      await python(pythonPath, [path.join(skill, 'scripts', 'svg_quality_checker.py'), stage,
        '--quick-generate', '--canonical-authoring', '--stage', 'final', '--json']);
      await python(pythonPath, [path.join(skill, 'scripts', 'svg_to_pptx.py'), stage, '--quick-generate',
        slides.some((slide) => slide.notes) ? '--with-notes' : '--no-notes', '-o', pptx,
        ...(options.nativeChartsAndTables ? ['--native-charts-and-tables'] : [])]);
    }
    await fs.mkdir(destination, { recursive: true });
    for (const [index, name] of names.entries()) {
      const preview = await readFile(stage, path.join(stage, 'svg_final', name), SVG_LIMIT);
      await fs.writeFile(path.join(destination, ids[index] + '.svg'), preview);
    }
    if (!options.previewOnly) await fs.writeFile(path.join(destination, 'deck.pptx'), await readFile(stage, pptx, DECK_LIMIT));
    const assetBase = [CRAFT_PPT_MASTER_ASSET_PATH, ...[options.sessionId, options.artifactId, snapshot].map(encodeURIComponent)].join('/');
    const payload = SlidesPayloadSchema.parse({
      kind: 'slides',
      aspectRatio,
      slides,
      pptMaster: {
        projectDir: path.relative(workspace, project) || '.', assetBase, snapshot,
        exportReady: !options.previewOnly, nativeChartsAndTables: options.nativeChartsAndTables,
      },
    });
    return { payload, cleanup: () => fs.rm(destination, { recursive: true, force: true }) };
  } catch (error) {
    await fs.rm(destination, { recursive: true, force: true });
    throw error;
  } finally {
    await fs.rm(stage, { recursive: true, force: true });
  }
}

export async function readPptMasterAsset(baseDir: string, artifactId: string, snapshot: string, file: string) {
  const root = await fs.realpath(baseDir);
  const assetRoot = path.join(artifactDirPath(root, 'slides', artifactId), 'ppt-master', assertSafeSegment(snapshot));
  if (file !== 'deck.pptx') assertSafeSegment(file.slice(0, -4), 'slideId');
  return readFile(root, path.join(assetRoot, file), file === 'deck.pptx' ? DECK_LIMIT : SVG_LIMIT);
}
