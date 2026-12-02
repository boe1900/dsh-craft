import { Script } from 'node:vm';
import { describe, expect, it } from '@rstest/core';
import { injectIframeBridge } from '../src/shared/iframe-bridge.js';

describe('artifact iframe bridge', () => {
  it('keeps JavaScript intact and sets board props before page scripts', () => {
    const html = '<!doctype html><html><head><script>window.boardMode = window.ryugiProps.mode</script></head><body></body></html>';
    const output = injectIframeBridge(html, { props: { mode: 'adaptive' } });
    const scripts = [...output.matchAll(/<script>([\s\S]*?)<\/script>/g)];
    const window = { addEventListener: () => {} };
    const document = { readyState: 'loading', addEventListener: () => {} };

    for (const [, source] of scripts) {
      new Script(source).runInNewContext({ window, document });
    }

    expect(window).toHaveProperty('boardMode', 'adaptive');
  });
});
