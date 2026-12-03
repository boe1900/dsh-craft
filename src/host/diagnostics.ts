import { parse as parseMermaid } from 'pele';
import { parseDocXml, parseXmlFragment, sanitizeSafeImageSrc, type XmlNode } from '../shared/doc-xml.js';
import { parseTweaksFromHtml } from '../shared/tweaks.js';
import type {
  Artifact,
  DiagnosticItem,
  HumanChangeEntry,
  Slide,
  VerifyClaim,
  WhiteboardPage,
} from '../shared/schema.js';

export type ArtifactLookup = (artifactId: string) => Artifact | undefined;

/**
 * Normalize Verify claims before persistence: if an agent-judged claim declares
 * copiedScalars that do not appear verbatim in rawOutput, or lacks rawOutput/from,
 * downgrade status to 'unverified' and emit E_VERIFY_UNANCHORED.
 */
export function validateVerifyClaims(claims: VerifyClaim[]): {
  normalizedClaims: VerifyClaim[];
  issues: DiagnosticItem[];
} {
  const issues: DiagnosticItem[] = [];
  const seen = new Set<string>();

  const normalizedClaims = claims.map((claim) => {
    if (seen.has(claim.id)) {
      issues.push({
        code: 'E_DUPLICATE_ID',
        severity: 'error',
        source: 'static',
        location: claim.id,
        message: `Duplicate verify claim id "${claim.id}".`,
      });
    }
    seen.add(claim.id);

    if (claim.judge !== 'agent') return claim;

    const missingMeta: string[] = [];
    if (!claim.from) missingMeta.push('from');
    if (!claim.rawOutput) missingMeta.push('rawOutput');

    const unanchoredScalars = (claim.copiedScalars ?? []).filter(
      (scalar) => !claim.rawOutput || !claim.rawOutput.includes(scalar),
    );

    if (missingMeta.length > 0 || unanchoredScalars.length > 0) {
      const reasons: string[] = [];
      if (missingMeta.length > 0) reasons.push(`missing ${missingMeta.join(', ')}`);
      if (unanchoredScalars.length > 0) {
        reasons.push(`scalars not found in rawOutput: ${unanchoredScalars.join(', ')}`);
      }
      issues.push({
        code: 'E_VERIFY_UNANCHORED',
        severity: 'warning',
        source: 'static',
        location: claim.id,
        message: `Claim "${claim.id}" downgraded to unverified (${reasons.join('; ')}).`,
      });
      if (claim.status === 'verified') {
        return { ...claim, status: 'unverified' as const };
      }
    }

    return claim;
  });

  return { normalizedClaims, issues };
}

function checkMermaid(source: string, location: string, issues: DiagnosticItem[]): void {
  try {
    parseMermaid(source.trim());
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    issues.push({ code: 'E_MERMAID_PARSE', severity: 'error', source: 'static', location, message: message.slice(0, 350) });
  }
}

function finiteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function whiteboardBox(element: Record<string, unknown>) {
  const { x, y, width, height, angle } = element;
  if (angle !== undefined && angle !== 0) return;
  if (!finiteNumber(x) || !finiteNumber(y) || !finiteNumber(width) || !finiteNumber(height)) return;
  if (width > 0 && height > 0) return { x, y, width, height, right: x + width, bottom: y + height };
}

function checkWhiteboardPage(page: WhiteboardPage, issues: DiagnosticItem[]): void {
  const raw = page.scene.elements;
  if (!Array.isArray(raw)) return;

  const elements: Array<{ element: Record<string, unknown>; location: string }> = [];
  const byId = new Map<string, Record<string, unknown>>();
  const report = (code: string, location: string, message: string, severity: DiagnosticItem['severity'] = 'warning') => {
    issues.push({ code, source: 'static', severity, location, message });
  };
  for (const [index, element] of raw.entries()) {
    if (!element || typeof element.type !== 'string' || element.isDeleted) continue;
    const id = typeof element.id === 'string' && element.id ? element.id : undefined;
    const location = `${page.id}:${id ?? `elements[${index}]`}`;
    if (id) {
      if (byId.has(id)) {
        report('E_DUPLICATE_ID', location, `Element ${index + 1} repeats ID "${id}". Give the elements distinct IDs and update their references.`, 'error');
      }
      byId.set(id, element);
    }
    elements.push({ element, location });
  }

  const shorthandFrames = new Map<Record<string, unknown>, Record<string, unknown>>();
  for (const { element, location } of elements) {
    if (element.type === 'arrow' || element.type === 'line') {
      for (const end of ['start', 'end'] as const) {
        const shorthand = element[end] as { id?: unknown } | null | undefined;
        const binding = element[`${end}Binding`] as { elementId?: unknown } | null | undefined;
        const targetId = shorthand?.id ?? binding?.elementId;
        if (typeof targetId === 'string' && targetId && (!byId.has(targetId) || targetId === element.id)) {
          report('W_WHITEBOARD_BROKEN_BINDING', location, `The ${end} endpoint references "${targetId}". Bind it to another active element on this page or clear the binding.`);
        }
      }
    }

    if (element.type === 'frame' && Array.isArray(element.children)) {
      for (const [index, childId] of element.children.entries()) {
        const child = typeof childId === 'string' ? byId.get(childId) : undefined;
        if (!child || childId === element.id) {
          const target = typeof childId === 'string' ? `"${childId}"` : `entry ${index + 1}`;
          report('W_WHITEBOARD_FRAME_MEMBER', location, `Invalid frame child ${target}. Use the ID of another active element on this page or remove the entry.`);
        } else {
          shorthandFrames.set(child, element);
        }
      }
    }

    if (typeof element.frameId === 'string' && element.frameId) {
      const frame = byId.get(element.frameId);
      if ((frame?.type !== 'frame' && frame?.type !== 'magicframe') || element.frameId === element.id) {
        report('W_WHITEBOARD_FRAME_MEMBER', location, `frameId references "${element.frameId}". Point it at another active frame on this page or clear it.`);
      }
    }
  }

  // shortcut: use fixed-size, unrotated shapes for layout checks until browser geometry is available.
  const shapes = elements.flatMap(({ element, location }) => {
    if (element.opacity === 0 || !['rectangle', 'ellipse', 'diamond', 'image', 'svg'].includes(String(element.type))) return [];
    const box = whiteboardBox(element);
    if (!box) return [];
    const frame = shorthandFrames.get(element) ?? (typeof element.frameId === 'string' ? byId.get(element.frameId) : undefined);
    if (frame?.type === 'frame' || frame?.type === 'magicframe') {
      const boundary = whiteboardBox(frame);
      if (boundary && (box.x < boundary.x || box.y < boundary.y || box.right > boundary.right || box.bottom > boundary.bottom)) {
        report('W_WHITEBOARD_FRAME_CLIP', location, `Shape extends outside frame "${frame.id}". Move it inside or expand the frame.`);
      }
    }
    return [{ ...box, location }];
  }).sort((a, b) => a.x - b.x);

  // shortcut: bound the pair checks on large boards until a spatial index is needed.
  let comparisons = 0;
  for (const [index, shape] of shapes.entries()) {
    for (let other = index + 1; other < shapes.length; other++) {
      const next = shapes[other]!;
      if (next.x >= shape.right) break;
      if (++comparisons > 50_000) return;
      const width = Math.min(shape.right, next.right) - next.x;
      const height = Math.min(shape.bottom, next.bottom) - Math.max(shape.y, next.y);
      if (width < Math.min(shape.width, next.width) / 2 || height < Math.min(shape.height, next.height) / 2) continue;
      const nested = (width === shape.width && height === shape.height) || (width === next.width && height === next.height);
      if (nested && (shape.width !== next.width || shape.height !== next.height)) continue;
      const target = shape.location === next.location ? 'another shape with the same ID' : next.location;
      report('W_WHITEBOARD_OVERLAP', shape.location, `Shape substantially overlaps ${target}. Space them apart if the overlap is unintended.`);
      break;
    }
  }
}

/**
 * Run synchronous static validation across any Artifact payload.
 * Runtime browser checks (slide overflow, iframe errors) are merged separately
 * under `artifact.diagnostics.runtimeIssues`.
 */
export function runStaticDiagnostics(
  artifact: Artifact,
  lookup?: ArtifactLookup,
): DiagnosticItem[] {
  const issues: DiagnosticItem[] = [];
  const p = artifact.payload;

  if (p.kind === 'slides') {
    const slideIds = new Set<string>();
    const groupIds = new Set(p.groups.map((g) => g.id));

    for (const slide of p.slides) {
      if (slideIds.has(slide.slideId)) {
        issues.push({
          code: 'E_DUPLICATE_ID',
          severity: 'error',
          source: 'static',
          location: slide.slideId,
          message: `Duplicate slideId "${slide.slideId}".`,
        });
      }
      slideIds.add(slide.slideId);

      if (slide.groupId && !groupIds.has(slide.groupId)) {
        issues.push({
          code: 'W_UNKNOWN_GROUP',
          severity: 'warning',
          source: 'static',
          location: slide.slideId,
          message: `Slide "${slide.slideId}" references unknown groupId "${slide.groupId}".`,
        });
      }

      const blockIds = new Set<string>();
      for (const block of slide.blocks) {
        if (block.type === 'mermaid') checkMermaid(block.content, `${slide.slideId}:${block.blockId}`, issues);
        if (blockIds.has(block.blockId)) {
          issues.push({
            code: 'E_DUPLICATE_ID',
            severity: 'error',
            source: 'static',
            location: `${slide.slideId}:${block.blockId}`,
            message: `Duplicate blockId "${block.blockId}" on slide "${slide.slideId}".`,
          });
        }
        blockIds.add(block.blockId);

        if (slide.free && (block.style?.x === undefined || block.style?.y === undefined || block.style?.w === undefined)) {
          issues.push({
            code: 'W_FREE_COORDS_MISSING',
            severity: 'warning',
            source: 'static',
            location: `${slide.slideId}:${block.blockId}`,
            message: `Block "${block.blockId}" on free slide "${slide.slideId}" is missing x/y/w coordinates.`,
          });
        }

        if (block.type === 'artifact_embed' && block.embedTarget && lookup) {
          const target = lookup(block.embedTarget.artifactId);
          if (!target) {
            issues.push({
              code: 'W_BROKEN_REF',
              severity: 'warning',
              source: 'static',
              location: `${slide.slideId}:${block.blockId}`,
              message: `Embedded artifact "${block.embedTarget.artifactId}" was not found.`,
            });
          }
        }
      }
    }
  } else if (p.kind === 'artboard') {
    const variantIds = new Set<string>();
    for (const v of p.variants) {
      if (variantIds.has(v.id)) {
        issues.push({
          code: 'E_DUPLICATE_ID',
          severity: 'error',
          source: 'static',
          location: v.id,
          message: `Duplicate variant id "${v.id}".`,
        });
      }
      variantIds.add(v.id);
    }

    const nodeIds = new Set<string>([...variantIds, ...p.conditions.map((c) => c.id)]);
    for (const edge of p.edges) {
      if (!nodeIds.has(edge.from) || !nodeIds.has(edge.to)) {
        issues.push({
          code: 'W_BROKEN_FLOW_EDGE',
          severity: 'warning',
          source: 'static',
          location: edge.id,
          message: `Flow edge "${edge.id}" references missing node (${edge.from} -> ${edge.to}).`,
        });
      }
    }

    for (const grp of p.groups) {
      if (grp.mode === 'verify' && (!grp.from || !grp.capturedAt)) {
        issues.push({
          code: 'W_VERIFY_METADATA_MISSING',
          severity: 'warning',
          source: 'static',
          location: grp.id,
          message: `Verify group "${grp.id}" should specify both "from" and "capturedAt".`,
        });
      }
    }
  } else if (p.kind === 'html') {
    const { errors } = parseTweaksFromHtml(p.html);
    for (const err of errors) {
      issues.push({
        code: 'E_TWEAKS_MANIFEST',
        severity: 'error',
        source: 'static',
        location: 'data-craft-tweaks',
        message: err,
      });
    }
  } else if (p.kind === 'document') {
    if (p.xml) {
      const { warnings: xmlWarnings } = parseDocXml(p.xml);
      for (const w of xmlWarnings) {
        issues.push({
          code: 'W_DOC_XML_PARSE',
          severity: 'warning',
          source: 'static',
          location: 'doc.xml',
          message: w,
        });
      }
      collectDocumentLiteXmlIssues(p.xml, issues);
    }
    const blockIds = new Set<string>();
    for (const block of p.blocks) {
      if (block.type === 'mermaid') checkMermaid(block.markdown, block.blockId, issues);
      if (block.type === 'chart' && block.chartSpec) {
        validateDocChartSpec(block.blockId, block.chartSpec, issues);
      }
      if (block.type === 'image' && block.imageSrc && !sanitizeSafeImageSrc(block.imageSrc)) {
        issues.push({
          code: 'W_UNSAFE_IMAGE_SRC',
          severity: 'warning',
          source: 'static',
          location: block.blockId,
          message: `Blocked unsafe image URL protocol on block "${block.blockId}".`,
        });
      }
      if (blockIds.has(block.blockId)) {
        issues.push({
          code: 'E_DUPLICATE_ID',
          severity: 'error',
          source: 'static',
          location: block.blockId,
          message: `Duplicate doc blockId "${block.blockId}".`,
        });
      }
      blockIds.add(block.blockId);

      if (lookup && block.refs) {
        for (const ref of block.refs) {
          if (
            !['slides', 'artboard', 'html', 'document', 'whiteboard', 'verify'].includes(
              ref.targetKind,
            )
          ) {
            continue;
          }
          if (
            ref.targetKind === 'whiteboard' &&
            p.embeddedWhiteboards &&
            p.embeddedWhiteboards[ref.artifactId]
          ) {
            continue;
          }
          const target = lookup(ref.artifactId);
          if (!target) {
            issues.push({
              code: 'W_BROKEN_REF',
              severity: 'warning',
              source: 'static',
              location: block.blockId,
              message: `Reference to missing ${ref.targetKind} "${ref.artifactId}".`,
            });
          } else if (ref.subId && !hasSubTarget(target, ref.subId)) {
            issues.push({
              code: 'W_BROKEN_REF',
              severity: 'warning',
              source: 'static',
              location: block.blockId,
              message: `Reference sub-target "${ref.subId}" not found in "${ref.artifactId}".`,
            });
          }
        }
      }
    }
  } else if (p.kind === 'whiteboard') {
    const pageIds = new Set<string>();
    for (const page of p.pages) {
      if (pageIds.has(page.id)) {
        issues.push({
          code: 'E_DUPLICATE_ID',
          severity: 'error',
          source: 'static',
          location: page.id,
          message: `Duplicate whiteboard page id "${page.id}".`,
        });
      }
      pageIds.add(page.id);
      checkWhiteboardPage(page, issues);
    }
  } else if (p.kind === 'verify') {
    const { issues: claimIssues } = validateVerifyClaims(p.claims);
    issues.push(...claimIssues);
  }

  return issues;
}

function hasSubTarget(target: Artifact, subId: string): boolean {
  const p = target.payload;
  switch (p.kind) {
    case 'slides':
      return p.slides.some((s) => s.slideId === subId);
    case 'artboard':
      return p.variants.some((v) => v.id === subId) || p.groups.some((g) => g.id === subId);
    case 'document':
      return p.blocks.some((b) => b.blockId === subId);
    case 'whiteboard':
      return p.pages.some((pg) => {
        if (pg.id === subId) return true;
        const els = (pg.scene as { elements?: Array<{ id?: string; isDeleted?: boolean }> }).elements;
        return Array.isArray(els) && els.some((e) => e.id === subId && !e.isDeleted);
      });
    case 'verify':
      return p.claims.some((c) => c.id === subId);
    case 'html':
      return true;
  }
}

/**
 * Compare a slide before/after an Agent patch against human edits to detect
 * accidental overwrites (W_HUMAN_EDIT_OVERWRITTEN).
 */
export function detectSlideHumanOverwrites(
  pendingHumanChanges: HumanChangeEntry[],
  slideId: string,
  nextSlide: Slide | null,
): DiagnosticItem[] {
  const warnings: DiagnosticItem[] = [];
  const relevant = pendingHumanChanges.filter(
    (c) =>
      (c.targetType === 'slide' && c.targetId === slideId) ||
      (c.targetType === 'slide_block' && c.targetId.startsWith(`${slideId}:`)),
  );
  if (relevant.length === 0) return warnings;

  if (!nextSlide) {
    warnings.push({
      code: 'W_HUMAN_EDIT_OVERWRITTEN',
      severity: 'warning',
      source: 'static',
      location: slideId,
      message: `Slide "${slideId}" was edited by the user and then deleted by the agent.`,
    });
    return warnings;
  }

  for (const change of relevant) {
    if (change.targetType === 'slide') {
      const nextVal = (nextSlide as Record<string, unknown>)[change.field];
      if (!deepEqual(nextVal, change.currentValue)) {
        warnings.push({
          code: 'W_HUMAN_EDIT_OVERWRITTEN',
          severity: 'warning',
          source: 'static',
          location: slideId,
          message: `On slide "${slideId}", user set ${change.field} to ${JSON.stringify(change.currentValue)}; patch changed it to ${JSON.stringify(nextVal)}.`,
        });
      }
    } else if (change.targetType === 'slide_block') {
      const blockId = change.targetId.slice(slideId.length + 1);
      const nextBlock = nextSlide.blocks.find((b) => b.blockId === blockId);
      if (!nextBlock) {
        warnings.push({
          code: 'W_HUMAN_EDIT_OVERWRITTEN',
          severity: 'warning',
          source: 'static',
          location: change.targetId,
          message: `On slide "${slideId}", user edited block "${blockId}", which is no longer present after patch.`,
        });
        continue;
      }
      const nextVal = readFieldPath(nextBlock, change.field);
      if (!deepEqual(nextVal, change.currentValue)) {
        warnings.push({
          code: 'W_HUMAN_EDIT_OVERWRITTEN',
          severity: 'warning',
          source: 'static',
          location: change.targetId,
          message: `On slide "${slideId}" block "${blockId}", user set ${change.field} to ${JSON.stringify(change.currentValue)}; patch changed it to ${JSON.stringify(nextVal)}.`,
        });
      }
    }
  }

  return warnings;
}

function readFieldPath(obj: unknown, fieldPath: string): unknown {
  let cur: unknown = obj;
  for (const seg of fieldPath.split('.')) {
    if (!cur || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[seg];
  }
  return cur;
}

function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

const VALID_CHART_TYPES = new Set(['bar', 'line', 'area', 'pie', 'scatter']);

function validateDocChartSpec(
  blockId: string,
  spec: Record<string, unknown>,
  issues: DiagnosticItem[],
): void {
  if (spec.version !== 1) {
    issues.push({
      code: 'W_DOC_CHART_SPEC',
      severity: 'warning',
      source: 'static',
      location: blockId,
      message: `Chart "${blockId}" should declare "version": 1.`,
    });
  }
  if (typeof spec.type !== 'string' || !VALID_CHART_TYPES.has(spec.type)) {
    issues.push({
      code: 'W_DOC_CHART_SPEC',
      severity: 'warning',
      source: 'static',
      location: blockId,
      message: `Chart "${blockId}" has invalid type "${String(spec.type ?? '')}"; expected bar|line|area|pie|scatter.`,
    });
  }
  if (typeof spec.x !== 'string' || !spec.x.trim()) {
    issues.push({
      code: 'W_DOC_CHART_SPEC',
      severity: 'warning',
      source: 'static',
      location: blockId,
      message: `Chart "${blockId}" is missing category field "x".`,
    });
  }
  const series = Array.isArray(spec.series) ? spec.series : [];
  if (series.length === 0) {
    issues.push({
      code: 'W_DOC_CHART_SPEC',
      severity: 'warning',
      source: 'static',
      location: blockId,
      message: `Chart "${blockId}" must include at least one series entry ({ key, label? }).`,
    });
  }
  const seriesKeys = new Set<string>();
  for (const item of series) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    if (typeof rec.key === 'string' && rec.key.trim()) {
      seriesKeys.add(rec.key);
    } else if (typeof rec.field === 'string') {
      issues.push({
        code: 'W_DOC_CHART_SPEC',
        severity: 'warning',
        source: 'static',
        location: blockId,
        message: `Chart "${blockId}" series entry uses "field" ("${rec.field}"); Haklex chart requires "key".`,
      });
    }
  }
  if (typeof spec.highlight === 'string' && spec.type !== 'pie' && seriesKeys.size > 0 && !seriesKeys.has(spec.highlight)) {
    issues.push({
      code: 'W_DOC_CHART_SPEC',
      severity: 'warning',
      source: 'static',
      location: blockId,
      message: `Chart "${blockId}" highlight "${spec.highlight}" must match a series[].key, not a data category.`,
    });
  }
}

const RAW_SKIP_TAGS = new Set(['codeblock', 'pre', 'code', 'code-snippet', 'file', 'mermaid', 'math', 'chart', 'excalidraw']);
const MARKDOWN_IN_XML_RE = /(\*\*[^*\n]+\*\*|`[^`\n]+`|(?:^|\n)\s*#{1,6}\s+\S)/;

function collectDocumentLiteXmlIssues(xml: string, issues: DiagnosticItem[]): void {
  const nodes = parseXmlFragment(xml);
  const walk = (list: Array<XmlNode | string>, insideRaw: boolean) => {
    for (const item of list) {
      if (typeof item === 'string') {
        if (!insideRaw && MARKDOWN_IN_XML_RE.test(item)) {
          issues.push({
            code: 'W_LITEXML_MARKDOWN_SYNTAX',
            severity: 'warning',
            source: 'static',
            location: 'doc.xml',
            message:
              'Detected raw Markdown tokens (**bold**, `code`, or # heading) inside LiteXML prose; use XML tags (<b>, <code>, <h2>) instead.',
          });
        }
        continue;
      }
      if (item.tag === 'pending') {
        issues.push({
          code: 'W_DOC_PENDING',
          severity: 'warning',
          source: 'static',
          location: item.attrs.id || 'pending',
          message: `Unresolved <pending> placeholder remains${item.attrs.intent ? `: ${item.attrs.intent}` : '.'}`,
        });
      }
      walk(item.children, insideRaw || RAW_SKIP_TAGS.has(item.tag));
    }
  };
  walk(nodes, false);
}
