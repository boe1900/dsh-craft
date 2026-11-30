import { parseTweaksFromHtml } from '../shared/tweaks.js';
import type {
  Artifact,
  DiagnosticItem,
  HumanChangeEntry,
  Slide,
} from '../shared/schema.js';

export type ArtifactLookup = (artifactId: string) => Artifact | undefined;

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
    const blockIds = new Set<string>();
    for (const block of p.blocks) {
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
  }

  return issues;
}

function hasSubTarget(target: Artifact, subId: string): boolean {
  const p = target.payload;
  switch (p.kind) {
    case 'slides':
      return p.slides.some((s) => s.slideId === subId);
    case 'document':
      return p.blocks.some((b) => b.blockId === subId);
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
