import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { constants } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { SaxesParser } from 'saxes';
import { z } from 'zod';
import bundledAssets from '../../vendor/ppt-master/manifest.json';
import { escapeXmlAttr, escapeXmlText } from '../shared/xml-utils.js';
import { PPT_TEMPLATES, PPT_TEMPLATE_IDS, type PptTemplateId } from '../shared/ppt-templates.js';
import { CRAFT_PPT_MASTER_ASSET_PATH } from '../shared/protocol.js';
import { SlidesPayloadSchema, StableIdSchema, type SlidesPayload } from '../shared/schema.js';
import { artifactDirPath, assertSafeSegment } from './artifact-fs.js';

const bundledAssetsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../vendor/ppt-master');
const run = promisify(execFile);
const SVG_LIMIT = 32 * 1024 * 1024;
const DECK_LIMIT = 64 * 1024 * 1024;
const PAGE_NAME = /^(\d{2,4})[_-][a-zA-Z0-9_-]{1,115}\.svg$/;
const ASSET_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg']);
const TemplateIdSchema = z.enum(PPT_TEMPLATE_IDS);
const TEMPLATE_MARKER = 'craft-template.json';
const TEMPLATE_PAGE = '01_blank.svg';
const PAGE_STYLE_ATTR = /^(?:fill(?:-.+)?|stroke(?:-.+)?|color|opacity|visibility)$/;
const PAGE_TEXT_ATTR = /^(?:font-.+|text-anchor|letter-spacing|word-spacing)$/;

export const PPT_MASTER_GUIDE = [
  'Start a new Craft Quick Generate deck with artifact_ppt_master({title:"…"}). This initializes the project and returns a cover SVG draft and exact coverPublishArgs.',
  'When the brief is complete, adapt coverSvg using the template instructions in this result when present. Save it to coverPath with the SVG lang set, then call artifact_ppt_master with coverPublishArgs. Start the remaining pages after the cover preview.',
  'When a page needs an upstream reference, request it through artifact_ppt_master({references:[…]}). Choose chart for SVG charts, native-data for editable chart/table metadata and flow for diagrams. Use the returned pythonPath for optional scripts such as icon_sync.py for project-local icons.',
  'Save each page in svgDir with a zero-padded filename. Add each filename and stable page ID to rosterPath. Keep the ID when renaming a file. Use notes/<svg-stem>.md for speaker notes.',
  'After saving each complete page and its roster entry, immediately call artifact_ppt_master with the latest previewArgs before starting the next page. This updates the same artifact with all pages written so far. If the revision changed, read the latest snapshotRev with artifact_get and retry.',
  'For editable charts or tables, author the upstream native-data markers and set nativeChartsAndTables:true. After all pages are previewed, use the latest publishArgs to run the final check and publish the full deck. Fix any reported blocking issues in their source pages and retry the same call. For a requested PPTX file, add exportPptx:true to that call and deliver the returned pptxPath. Otherwise export on demand from the Craft menu.',
  'For revisions, use artifact_get with view:"feedback", edit the affected source pages and republish with replyToComments.',
].join('\n');

export const PPT_MASTER_REFERENCE_TOPICS = ['chart', 'native-data', 'flow'] as const;
const REFERENCE_FILES: Record<(typeof PPT_MASTER_REFERENCE_TOPICS)[number], readonly string[]> = {
  chart: ['references/executor-chart.md', 'workflows/stages/verify-charts.md'],
  'native-data': ['references/native-data-interface.md', 'scripts/docs/native-data.md'],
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

async function python(executable: string, args: string[], timeout = 90_000, env?: NodeJS.ProcessEnv): Promise<string> {
  try {
    const { stdout } = await run(executable, args, { timeout, maxBuffer: 4 * 1024 * 1024, windowsHide: true, env });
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
  const dshHome = process.env.DSH_HOME;
  const runtimeRoots = [process.env.DSH_PRIMARY_RUNTIME, dshHome && path.join(dshHome, 'dsh-runtimes', 'dsh-primary-runtime')];
  const bundled = runtimeRoots.filter((root): root is string => Boolean(root)).map((root) =>
    path.join(root, 'dependencies', 'python', ...(process.platform === 'win32' ? ['python.exe'] : ['bin', 'python3'])));
  const system = process.platform === 'win32' ? 'python' : 'python3';
  const candidates = configured ? [configured] : [...new Set([...bundled, system])];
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
  throw new Error('ppt-master requires Python 3.10–3.14 with python-pptx, lxml, Pillow and numpy. Report this prerequisite to the user or configure CRAFT_PPT_MASTER_PYTHON in the host environment.\n' + failures.join('\n'));
}

let installing: Promise<{ pythonPath: string; skillPath: string }> | undefined;
const pptMasterCache = () => path.join(process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache'), 'dsh-craft', 'ppt-master');

async function readBundledAsset(asset: { filename: string; sha256: string }): Promise<Buffer> {
  const archive = await fs.readFile(path.join(bundledAssetsDir, asset.filename)).catch((error) => {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    throw new Error('Missing bundled ' + asset.filename + '. Install a packaged Craft release or run npm run prepare:ppt-master in a source checkout.', { cause: error });
  });
  if (createHash('sha256').update(archive).digest('hex') !== asset.sha256) {
    throw new Error('Checksum mismatch for bundled ' + asset.filename);
  }
  return archive;
}

export function getPptMasterRuntime() {
  installing ??= installPptMaster().catch((error) => {
    installing = undefined;
    throw error;
  });
  return installing;
}

async function installPptMaster() {
  const engine = bundledAssets.engine;
  const pythonPath = await resolvePptMasterPython();
  const cache = pptMasterCache();
  const installed = path.join(cache, engine.version);
  const skillRoot = path.join(installed, 'ppt-master', 'skills', 'ppt-master');
  let marker: string | undefined;
  try {
    marker = await fs.readFile(path.join(installed, 'sha256'), 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  if (marker !== engine.sha256) {
    const archive = await readBundledAsset(engine);
    await fs.mkdir(cache, { recursive: true });
    const staging = await fs.mkdtemp(path.join(cache, 'install-'));
    try {
      const zip = path.join(staging, engine.filename);
      await fs.writeFile(zip, archive);
      await python(pythonPath, ['-I', '-m', 'zipfile', '-e', zip, staging]);
      await fs.unlink(zip);
      await fs.writeFile(path.join(staging, 'sha256'), engine.sha256);
      try {
        await fs.rename(staging, installed);
      } catch (error) {
        if (await fs.readFile(path.join(installed, 'sha256'), 'utf8').catch(() => '') !== engine.sha256) throw error;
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

let yamlSetup: Promise<string | undefined> | undefined;

async function prepareTemplateYaml(executable: string) {
  try {
    await python(executable, ['-I', '-c', 'import yaml'], 10_000);
    return;
  } catch {
    const yaml = bundledAssets.yaml;
    const source = 'pyyaml-' + yaml.version;
    const cache = pptMasterCache();
    const target = path.join(cache, source + '-' + yaml.sha256.slice(0, 12));
    const library = (dir: string) => path.join(dir, source, 'lib');
    const probe = (dir: string) => python(executable,
      ['-I', '-c', 'import sys; sys.path.insert(0, sys.argv[1]); import yaml', library(dir)], 10_000);
    if (await probe(target).then(() => true, () => false)) return library(target);

    const archive = await readBundledAsset(yaml);
    await fs.mkdir(cache, { recursive: true });
    const staging = await fs.mkdtemp(path.join(cache, 'pyyaml-'));
    try {
      const tarball = path.join(staging, yaml.filename);
      await fs.writeFile(tarball, archive);
      await python(executable, ['-I', '-m', 'tarfile', '-e', tarball, staging]);
      await fs.unlink(tarball);
      await probe(staging);
      try {
        await fs.rename(staging, target);
      } catch {
        await probe(target);
      }
      return library(target);
    } finally {
      await fs.rm(staging, { recursive: true, force: true });
    }
  }
}

export async function preparePptMasterProject(
  workspaceDir: string, title: string, aspectRatio: '16:9' | '4:3', templateId?: PptTemplateId,
) {
  if (templateId && aspectRatio !== '16:9') throw new Error('Built-in PPT templates use the 16:9 canvas.');
  const templateRoot = templateId
    ? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../templates/ppt-master', templateId)
    : undefined;
  const templateSpecText = templateRoot
    ? (await fs.readFile(path.join(templateRoot, 'templates', 'design_spec.md'), 'utf8')).trim()
    : undefined;
  const runtime = await getPptMasterRuntime();
  const skill = path.dirname(runtime.skillPath);
  let yamlPath: string | undefined;
  if (templateRoot) {
    yamlSetup ??= prepareTemplateYaml(runtime.pythonPath).catch((cause) => {
      yamlSetup = undefined;
      throw new Error('Could not prepare PyYAML for PPT templates. ' + String(cause), { cause });
    });
    yamlPath = await yamlSetup;
  }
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
    path.join(skill, 'scripts', 'project_manager.py'),
    'init', name, '--dir', projectRoot, '--format', is43 ? 'ppt43' : 'ppt169', '--quick-generate',
  ]);
  if (templateRoot) {
    try {
      await python(runtime.pythonPath, [path.join(skill, 'scripts', 'apply_template.py'), projectDir,
        '--root', templateRoot], 90_000,
      yamlPath ? { ...process.env, PYTHONPATH: yamlPath } : undefined);
      await fs.writeFile(path.join(projectDir, TEMPLATE_MARKER), JSON.stringify(templateId), { flag: 'wx' });
    } catch (error) {
      await fs.rm(projectDir, { recursive: true, force: true });
      throw error;
    }
  }
  await fs.writeFile(rosterPath, JSON.stringify({ [coverFile]: 'cover' }, null, 2) + '\n', { flag: 'wx' });
  return {
    ...runtime,
    projectDir,
    svgDir,
    rosterPath,
    ...(templateId ? {
      templateId,
      templateSpecPath: path.join(projectDir, 'templates', 'design_spec.deck.' + templateId + '.md'),
      templateSpecText,
    } : {}),
    coverPath: path.join(svgDir, coverFile),
    coverSvg: [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Arial" data-pptx-page-role="cover">`,
      ...(templateId ? [] : [
        `  <rect id="background" data-pptx-role="background" x="0" y="0" width="${width}" height="${height}" fill="#F8F9FB"/>`,
      ]),
      `  <g id="cover-title" data-pptx-bounds="96 ${height / 2 - 80} ${width - 192} 120">`,
      `    <text x="96" y="${height / 2}" font-size="56" font-weight="bold" fill="${templateId ? PPT_TEMPLATES[templateId].ink : '#162235'}">${escapeXmlText(title)}</text>`,
      '  </g>',
      '</svg>',
    ].join('\n'),
  };
}

function inspectSvg(xml: string, canvas?: string) {
  const parser = new SaxesParser({ xmlns: true });
  const assets: string[] = [];
  let depth = 0;
  let result: {
    canvas: string;
    aspectRatio: '16:9' | '4:3';
    assets: string[];
    rootAttributes: Record<string, string>;
    bodyStart: number;
    bodyEnd: number;
    contentTags: { name: string; end: number; selfClosing: boolean; attributes: Record<string, unknown> }[];
  } | undefined;
  parser.on('doctype', () => { throw new Error('SVG documents must omit DOCTYPE.'); });
  parser.on('opentag', (tag) => {
    depth += 1;
    if (!result) {
      const [x, y, w, h] = (tag.attributes.viewBox?.value ?? '').trim().split(/[\s,]+/).map(Number);
      if (tag.local !== 'svg' || tag.uri !== 'http://www.w3.org/2000/svg' ||
          x !== 0 || y !== 0 || !Number.isFinite(w) || !Number.isFinite(h) || !(w! > 0 && h! > 0) ||
          (w / h !== 16 / 9 && w / h !== 4 / 3)) {
        throw new Error('Each SVG requires a 16:9 or 4:3 viewBox starting at 0 0.');
      }
      const viewBox = [x, y, w, h].join(' ');
      if (canvas && canvas !== viewBox) throw new Error('All pages must use the same viewBox.');
      result = {
        canvas: viewBox, aspectRatio: w / h === 4 / 3 ? '4:3' : '16:9', assets,
        rootAttributes: Object.fromEntries(Object.values(tag.attributes).map(({ name, value }) => [name, value])),
        bodyStart: parser.position, bodyEnd: parser.position, contentTags: [],
      };
    }
    if (['script', 'foreignObject', 'iframe'].includes(tag.local)) throw new Error('Unsupported active content in SVG.');
    if (depth === 2 && !['defs', 'style', 'metadata', 'title', 'desc'].includes(tag.local)) {
      result.contentTags.push({ name: tag.local, end: parser.position, selfClosing: tag.isSelfClosing, attributes: tag.attributes });
    }
    if (tag.local === 'use' && tag.attributes['data-icon']) {
      const icon = tag.attributes['data-icon'].value;
      if (!/^[a-z0-9][a-z0-9-]*\/[A-Za-z0-9][A-Za-z0-9._-]*$/.test(icon)) {
        throw new Error('data-icon must be a project-local library/name identifier.');
      }
      assets.push('icons/' + icon + '.svg');
    }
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
  parser.on('closetag', (tag) => {
    depth -= 1;
    if (result && !tag.isSelfClosing && depth === 0) {
      result.bodyEnd = xml.lastIndexOf('</', parser.position);
    }
  });
  parser.write(xml).close();
  if (!result) throw new Error('SVG is empty.');
  return result;
}

function applySlideTemplate(xml: string, page: ReturnType<typeof inspectSvg>, frame: string, template: ReturnType<typeof inspectSvg>, lang?: string) {
  const attrs = { ...template.rootAttributes };
  // The exporter includes root styling in the shared Master's identity.
  for (const [key, value] of Object.entries(page.rootAttributes)) {
    if (key.startsWith('xmlns:')) attrs[key] = value;
  }
  if (lang) attrs.lang = lang;
  const pageStyle = Object.entries(page.rootAttributes).filter(([key, value]) =>
    (PAGE_STYLE_ATTR.test(key) || PAGE_TEXT_ATTR.test(key)) && value !== attrs[key]);
  let body = xml.slice(page.bodyStart, page.bodyEnd);
  for (const tag of page.contentTags.reverse()) {
    const supportsText = ['svg', 'g', 'text', 'tspan'].includes(tag.name);
    const inherited = pageStyle.filter(([key]) => !Object.hasOwn(tag.attributes, key) && (supportsText || !PAGE_TEXT_ATTR.test(key)))
      .map(([key, value]) => ` ${key}="${escapeXmlAttr(value)}"`).join('');
    const offset = tag.end - page.bodyStart - (tag.selfClosing ? 2 : 1);
    body = body.slice(0, offset) + inherited + body.slice(offset);
  }
  const attributes = Object.entries(attrs).map(([key, value]) => `${key}="${escapeXmlAttr(value)}"`).join(' ');
  const background = frame.slice(template.bodyStart, template.bodyEnd);
  return `<svg ${attributes}>${background}${body}</svg>`;
}

async function readOptional(root: string, filename: string, limit: number): Promise<Buffer | undefined> {
  try {
    return await readFile(root, filename, limit);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

async function copyPptMasterSources(project: string, stage: string, names: string[], frame?: string) {
  const dir = path.join(project, 'svg_output');
  await fs.mkdir(path.join(stage, 'svg_output'));
  await fs.mkdir(path.join(stage, 'notes'));
  let canvas: string | undefined;
  let aspectRatio: '16:9' | '4:3' = '16:9';
  let size = 0;
  const copiedAssets = new Set<string>();
  const notes = new Map<string, string>();
  const template = frame ? inspectSvg(frame, '0 0 1280 720') : undefined;
  let lang: string | undefined;
  for (const name of names) {
    let svg = await readFile(project, path.join(dir, name), SVG_LIMIT);
    if (frame && template) {
      const xml = svg.toString('utf8');
      const page = inspectSvg(xml, template.canvas);
      if (name === names[0]) {
        const attrs = page.rootAttributes;
        lang = attrs.lang ?? attrs['xml:lang'];
      }
      svg = Buffer.from(applySlideTemplate(xml, page, frame, template, lang));
    }
    const inspected = inspectSvg(svg.toString('utf8'), canvas);
    canvas = inspected.canvas;
    aspectRatio = inspected.aspectRatio;
    size += svg.length;
    if (size > DECK_LIMIT) throw new Error('ppt-master source project exceeds 64 MiB.');
    await fs.writeFile(path.join(stage, 'svg_output', name), svg);
    for (const relative of inspected.assets) {
      if (copiedAssets.has(relative)) continue;
      const bytes = await readOptional(project, path.join(project, relative), SVG_LIMIT);
      if (!bytes) throw new Error(`${name}: project asset not found: ${relative}`);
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
    notes.set(name, note?.toString('utf8').trimEnd() ?? '');
  }
  return { aspectRatio, notes };
}

const QUALITY_REPORT = 'validation/svg_quality_report.json';

async function validatePptMasterSource(pythonPath: string, skill: string, stage: string) {
  try {
    await python(pythonPath, [path.join(skill, 'scripts', 'svg_quality_checker.py'), stage,
      '--quick-generate', '--canonical-authoring', '--stage', 'final', '--json']);
  } catch (error) {
    const report = await readOptional(stage, path.join(stage, QUALITY_REPORT), SVG_LIMIT);
    if (report) {
      const blocking = JSON.parse(report.toString('utf8')).categories?.blocking?.issues as
        { file?: string; message: string }[] | undefined;
      if (blocking?.length) {
        const issues = blocking.slice(0, 16).map(({ file, message }) => `${file || 'Project'}: ${message}`);
        if (blocking.length > issues.length) issues.push(`${blocking.length - issues.length} more blocking issues.`);
        throw new Error('ppt-master final validation failed. Fix the reported source pages and retry publish.\n' +
          issues.join('\n'), { cause: error });
      }
    }
    throw error;
  }
}

async function compilePptMasterSource(
  pythonPath: string, skill: string, stage: string, withNotes: boolean, nativeChartsAndTables: boolean,
) {
  await python(pythonPath, [path.join(skill, 'scripts', 'svg_to_pptx.py'), stage,
    '--quick-generate', withNotes ? '--with-notes' : '--no-notes', '-o', path.join(stage, 'deck.pptx'),
    ...(nativeChartsAndTables ? ['--native-charts-and-tables'] : [])]);
  return readFile(stage, path.join(stage, 'deck.pptx'), DECK_LIMIT);
}

export async function stagePptMasterDeck(options: {
  workspaceDir: string;
  baseDir: string;
  projectDir: string;
  artifactId: string;
  sessionId: string;
  previewOnly: boolean;
  exportPptx: boolean;
  nativeChartsAndTables: boolean;
  previousTemplate?: { id?: PptTemplateId };
}) {
  const workspace = await fs.realpath(options.workspaceDir);
  const project = await fs.realpath(path.resolve(workspace, options.projectDir));
  if (!inside(workspace, project)) throw new Error('ppt-master project must be inside the current workspace.');
  const marker = await readOptional(project, path.join(project, TEMPLATE_MARKER), 256);
  const templateId = marker ? TemplateIdSchema.parse(JSON.parse(marker.toString('utf8'))) : undefined;
  if (options.previousTemplate && templateId !== options.previousTemplate.id) {
    throw new Error('Use the original PPT template project when republishing.');
  }
  const frame = templateId
    ? (await readFile(project, path.join(project, 'templates', TEMPLATE_PAGE), SVG_LIMIT)).toString('utf8')
    : undefined;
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
    const { aspectRatio, notes } = await copyPptMasterSources(project, stage, names, frame);
    const slides = names.map((name, index) => ({
      slideId: ids[index]!,
      sourceFile: path.posix.join('svg_output', name),
      notes: notes.get(name) ?? '',
      layout: index === 0 ? 'cover' : 'blank',
      blocks: [],
    }));

    if (!options.previewOnly) await validatePptMasterSource(pythonPath, skill, stage);
    await python(pythonPath, [path.join(skill, 'scripts', 'finalize_svg.py'), stage, '-q']);
    const pptxPath = options.exportPptx ? path.join(destination, 'deck.pptx') : undefined;
    if (pptxPath) {
      const bytes = await compilePptMasterSource(pythonPath, skill, stage,
        slides.some((slide) => slide.notes), options.nativeChartsAndTables);
      await fs.mkdir(destination, { recursive: true });
      await fs.writeFile(pptxPath, bytes);
    }
    const source = path.join(destination, 'source');
    await fs.mkdir(source, { recursive: true });
    for (const dirName of ['svg_output', 'notes', 'images', 'icons', 'validation']) {
      const from = path.join(stage, dirName);
      if (await fs.stat(from).then((stat) => stat.isDirectory(), () => false)) {
        await fs.cp(from, path.join(source, dirName), { recursive: true });
      }
    }
    for (const [index, name] of names.entries()) {
      const preview = await readFile(stage, path.join(stage, 'svg_final', name), SVG_LIMIT);
      await fs.writeFile(path.join(destination, ids[index] + '.svg'), preview);
    }
    const assetBase = [CRAFT_PPT_MASTER_ASSET_PATH, ...[options.sessionId, options.artifactId, snapshot].map(encodeURIComponent)].join('/');
    const payload = SlidesPayloadSchema.parse({
      kind: 'slides',
      aspectRatio,
      slides,
      pptMaster: {
        projectDir: path.relative(workspace, project) || '.', assetBase, snapshot,
        templateId,
        exportReady: options.exportPptx, nativeChartsAndTables: options.nativeChartsAndTables,
      },
    });
    return { payload, pptxPath, cleanup: () => fs.rm(destination, { recursive: true, force: true }) };
  } catch (error) {
    await fs.rm(destination, { recursive: true, force: true });
    throw error;
  } finally {
    await fs.rm(stage, { recursive: true, force: true });
  }
}

const pendingExports = new Map<string, Promise<void>>();

export async function preparePptMasterExport(baseDir: string, artifactId: string, payload: SlidesPayload) {
  const { pptMaster } = payload;
  if (!pptMaster) throw new Error('The artifact does not use ppt-master.');
  const root = await fs.realpath(baseDir);
  const destination = path.join(artifactDirPath(root, 'slides', artifactId), 'ppt-master', assertSafeSegment(pptMaster.snapshot));
  if (await fs.realpath(destination) !== destination) throw new Error('Invalid ppt-master snapshot directory.');
  let pending = pendingExports.get(destination);
  if (!pending) {
    pending = exportSnapshot(destination, payload.slides, pptMaster.nativeChartsAndTables).finally(() => pendingExports.delete(destination));
    pendingExports.set(destination, pending);
  }
  await pending;
}

async function exportSnapshot(destination: string, slides: SlidesPayload['slides'], nativeChartsAndTables: boolean) {
  const deckPath = path.join(destination, 'deck.pptx');
  try {
    const deck = await fs.lstat(deckPath);
    if (!deck.isFile() || deck.size > DECK_LIMIT) throw new Error('Invalid published PPTX file.');
    return;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }

  const source = path.join(destination, 'source');
  try {
    if (await fs.realpath(source) !== source) throw new Error('Invalid ppt-master source directory.');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    throw new Error('此版本未保存导出所需的源文件，请重新发布后再导出。');
  }
  const names = slides.map((slide) => path.posix.basename(slide.sourceFile ?? ''));
  if (!names.length || names.some((name) => !PAGE_NAME.test(name))) throw new Error('Invalid ppt-master snapshot pages.');

  const { pythonPath, skillPath } = await getPptMasterRuntime();
  const skill = path.dirname(skillPath);
  const stage = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), 'craft-ppt-export-'));
  const temporaryDeck = path.join(destination, 'deck-' + randomUUID() + '.tmp');
  try {
    const { notes } = await copyPptMasterSources(source, stage, names);
    const report = await readOptional(source, path.join(source, QUALITY_REPORT), SVG_LIMIT);
    if (report) {
      await fs.mkdir(path.join(stage, 'validation'));
      await fs.writeFile(path.join(stage, QUALITY_REPORT), report);
    } else {
      await validatePptMasterSource(pythonPath, skill, stage);
    }
    const bytes = await compilePptMasterSource(pythonPath, skill, stage,
      [...notes.values()].some(Boolean), nativeChartsAndTables);
    await fs.writeFile(temporaryDeck, bytes, { flag: 'wx' });
    await fs.rename(temporaryDeck, deckPath);
  } finally {
    await Promise.all([fs.rm(stage, { recursive: true, force: true }), fs.rm(temporaryDeck, { force: true })]);
  }
}

export async function readPptMasterAsset(baseDir: string, artifactId: string, snapshot: string, file: string) {
  const root = await fs.realpath(baseDir);
  const assetRoot = path.join(artifactDirPath(root, 'slides', artifactId), 'ppt-master', assertSafeSegment(snapshot));
  if (file !== 'deck.pptx') assertSafeSegment(file.slice(0, -4), 'slideId');
  return readFile(root, path.join(assetRoot, file), file === 'deck.pptx' ? DECK_LIMIT : SVG_LIMIT);
}
