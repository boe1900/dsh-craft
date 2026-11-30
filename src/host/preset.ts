import type { Context } from '@deepseek-ai/cordis';
import {
  CRAFT_SERVICE,
  registerCraftPrompt,
  registerCraftTools,
  type CraftHostService,
} from './index.js';

export const name = 'dsh-craft-preset';
export const inject = ['tools', 'systemPrompt', 'workingDirectory', CRAFT_SERVICE];

export function apply(ctx: Context): void {
  const rootCtx = ctx as unknown as {
    get(key: symbol): CraftHostService | undefined;
    root?: { get(key: symbol): CraftHostService | undefined };
  };
  const service = rootCtx.get(CRAFT_SERVICE) ?? rootCtx.root?.get(CRAFT_SERVICE);
  if (!service) {
    throw new Error('dsh-craft/preset requires the host dsh-craft plugin');
  }

  registerCraftTools(ctx, (exec) =>
    service.resolveStoreForSession(exec.agent?.id, exec.agent),
  );
  registerCraftPrompt(ctx);
}
