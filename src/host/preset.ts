import type { Context } from '@deepseek-ai/cordis';
import {
  ARTIDECK_SERVICE,
  registerArtideckPrompt,
  registerArtideckTools,
  type ArtideckHostService,
} from './index.js';

export const name = 'dsh-artideck-preset';
export const inject = ['tools', 'systemPrompt', 'workingDirectory', ARTIDECK_SERVICE];

export function apply(ctx: Context): void {
  const rootCtx = ctx as unknown as {
    get(key: symbol): ArtideckHostService | undefined;
    root?: { get(key: symbol): ArtideckHostService | undefined };
  };
  const service = rootCtx.get(ARTIDECK_SERVICE) ?? rootCtx.root?.get(ARTIDECK_SERVICE);
  if (!service) {
    throw new Error('dsh-artideck/preset requires the host dsh-artideck plugin');
  }

  registerArtideckTools(ctx, (exec) =>
    service.resolveStoreForSession(exec.agent?.id, exec.agent),
  );
  registerArtideckPrompt(ctx);
}
