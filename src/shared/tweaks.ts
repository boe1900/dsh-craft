import { z } from 'zod';
import { TweakControlDefSchema, type TweakControlDef } from './schema.js';

export const TweakManifestSchema = z.object({
  version: z.literal(1).default(1),
  controls: z.record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/), TweakControlDefSchema),
});
export type TweakManifest = z.infer<typeof TweakManifestSchema>;

const TWEAK_SCRIPT_REGEX =
  /<script\b[^>]*\bdata-(?:craft|ryugi)-tweaks\b[^>]*>([\s\S]*?)<\/script>/i;

/**
 * Extract and validate declarative parameter controls embedded in HTML via
 * `<script type="application/json" data-craft-tweaks>...</script>`.
 */
export function parseTweaksFromHtml(html: string): {
  controls: Record<string, TweakControlDef>;
  errors: string[];
} {
  const match = TWEAK_SCRIPT_REGEX.exec(html);
  if (!match) return { controls: {}, errors: [] };

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(match[1].trim());
  } catch (err) {
    return {
      controls: {},
      errors: [`Invalid JSON in data-craft-tweaks: ${err instanceof Error ? err.message : String(err)}`],
    };
  }

  const parsed = TweakManifestSchema.safeParse(rawJson);
  if (!parsed.success) {
    return {
      controls: {},
      errors: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
    };
  }

  const keys = Object.keys(parsed.data.controls);
  if (keys.length > 32) {
    return {
      controls: {},
      errors: [`Too many tweak controls (${keys.length} > max 32)`],
    };
  }

  return { controls: parsed.data.controls, errors: [] };
}

/**
 * Merge preserved user tweak values against the current schema, keeping valid
 * overrides and initializing missing/invalid keys to their declared defaults.
 */
export function resolveTweakValues(
  schema: Record<string, TweakControlDef> | undefined,
  existing: Record<string, string | number | boolean> | undefined,
): Record<string, string | number | boolean> {
  if (!schema) return existing ? { ...existing } : {};
  const result: Record<string, string | number | boolean> = {};
  for (const [key, def] of Object.entries(schema)) {
    const candidate = existing?.[key];
    result[key] = isTweakValueValid(def, candidate) ? candidate : def.default;
  }
  return result;
}

export function isTweakValueValid(
  def: TweakControlDef,
  val: unknown,
): val is string | number | boolean {
  switch (def.type) {
    case 'color':
      return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val);
    case 'range':
      return typeof val === 'number' && Number.isFinite(val) && val >= def.min && val <= def.max;
    case 'number':
      return (
        typeof val === 'number' &&
        Number.isFinite(val) &&
        (def.min === undefined || val >= def.min) &&
        (def.max === undefined || val <= def.max)
      );
    case 'boolean':
      return typeof val === 'boolean';
    case 'enum':
      return (
        typeof val === 'string' &&
        def.options.some((opt) => (typeof opt === 'string' ? opt === val : opt.value === val))
      );
    case 'text':
      return typeof val === 'string' && val.length <= 512;
  }
}
