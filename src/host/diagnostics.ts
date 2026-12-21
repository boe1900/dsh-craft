import { parse as parseMermaid } from 'pele';
import { parseTweaksFromHtml } from '../shared/tweaks.js';
import type {
  Artifact,
  DiagnosticItem,
  HumanChangeEntry,
  Slide,
  VerifyClaim,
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
    if (!p.markdown.trim()) {
      issues.push({
        code: 'W_EMPTY_DOCUMENT',
        severity: 'warning',
        source: 'static',
        location: 'document.md',
        message: 'Markdown document is empty.',
      });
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
      return false;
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
        message: `Chart "${blockId}" series entry uses "field" ("${rec.field}"); the chart renderer requires "key".`,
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
