import type { Context } from '@deepseek-ai/cordis';
import type { SkillSummary } from '@deepseek-ai/dsh-skill';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CRAFT_SERVICE,
  registerCraftPrompt,
  registerCraftTools,
  type CraftHostService,
} from './index.js';

export const name = 'dsh-craft-preset';
export const inject = ['tools', 'systemPrompt', 'workingDirectory', CRAFT_SERVICE];

const skillDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../skills/documd-visuals');
const skillFile = path.join(skillDir, 'SKILL.md');
const visuals: SkillSummary = {
  name: 'documd-visuals',
  description: 'Create charts, diagrams, cards and layouts in Markdown documents rendered by docu.md.',
  provider: 'dsh-craft',
  source: 'bundled',
  invocation: { modelInvocable: true, userInvocable: true },
  path: skillFile,
  resourceBase: { kind: 'directory', path: skillDir },
};

export function apply(ctx: Context): void {
  const rootCtx = ctx as unknown as {
    get(key: string): CraftHostService | undefined;
    root?: { get(key: string): CraftHostService | undefined };
  };
  const service = rootCtx.get(CRAFT_SERVICE) ?? rootCtx.root?.get(CRAFT_SERVICE);
  if (!service) {
    throw new Error('dsh-craft/preset requires the host dsh-craft plugin');
  }

  registerCraftTools(ctx, (exec) =>
    service.resolveStoreForSession(exec.agent?.id, exec.agent),
  );
  // Keep Craft usable in presets without a skill registry. DSH owns provider disposal.
  ctx.inject(['skills'], (scope) => {
    scope.skills.registerProvider(() => ({
      name: visuals.provider,
      // DSH's bundled rank lets project and user skills take precedence.
      list: async () => [{ ...visuals, rank: 600, locator: skillFile }],
      async get(_candidate, { signal }) {
        const markdown = await readFile(skillFile, { encoding: 'utf8', signal });
        const content = markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trimStart();
        return { ...visuals, content };
      },
    }));
  });
  registerCraftPrompt(ctx);
}
