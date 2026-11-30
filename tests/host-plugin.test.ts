import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from '@rstest/core';
import { apply, ARTIDECK_SERVICE, type ArtideckHostService } from '../src/host/index.js';

let tmpDir: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-artideck-host-'));
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('Host plugin Cordis integration and feedback wake loop', () => {
  it('registers all 7 tools, system prompt section, RPC channel, and wakes idle agent on submitFeedback', async () => {
    const registeredTools = new Map<string, { execute: (args: unknown, exec: unknown) => Promise<unknown> }>();
    const promptSections: string[] = [];
    const followups: unknown[] = [];
    let rpcHandler: ((endpoint: string, payload: unknown) => Promise<unknown>) | null = null;
    let providedService: ArtideckHostService | undefined;

    const mockCtx = {
      provide(key: symbol, val: ArtideckHostService) {
        if (key === ARTIDECK_SERVICE) providedService = val;
      },
      effect(fn: () => () => void) {
        fn();
      },
      inject(deps: string[], cb: (sub: unknown) => void) {
        if (deps.includes('webServer')) {
          cb({
            effect: (fn: () => void) => fn(),
            webServer: {
              register: () => () => {},
            },
            connection: {
              rpc: {
                handle(_ch: string, fn: (ep: string, p: unknown) => Promise<unknown>) {
                  rpcHandler = fn;
                },
              },
            },
          });
        }
      },
      tools: {
        register(def: { name: string; execute: (args: unknown, exec: unknown) => Promise<unknown> }) {
          registeredTools.set(def.name, def);
          return () => registeredTools.delete(def.name);
        },
      },
      systemPrompt: {
        section(sec: { name: string }) {
          promptSections.push(sec.name);
          return () => {};
        },
      },
      workingDirectory: {
        async ensure() {
          return tmpDir;
        },
      },
      agents: {
        get(sid: string) {
          if (sid !== 'sess_host_1') return undefined;
          return {
            id: sid,
            status: 'idle',
            followup(msg: unknown) {
              followups.push(msg);
            },
          };
        },
      },
    };

    await apply(mockCtx as never, { artifactsDir: '.dsh-artifacts' });

    expect(providedService).toBeDefined();
    expect(promptSections).toEqual(['dsh-artideck']);
    expect([...registeredTools.keys()].sort()).toEqual([
      'artifact_create',
      'artifact_get',
      'artifact_patch_doc',
      'artifact_patch_slides',
      'artifact_patch_verify',
      'artifact_resolve_comments',
      'artifact_update_html',
    ]);
    expect(rpcHandler).not.toBeNull();

    const createRes = (await registeredTools.get('artifact_create')!.execute(
      {
        id: 'deck-test',
        title: '宿主联调测试',
        payload: {
          kind: 'slides',
          slides: [
            {
              slideId: 'sl_1',
              layout: 'cover',
              blocks: [{ blockId: 'sb_1', type: 'title', content: 'Hello', slot: 'main' }],
            },
          ],
        },
      },
      { agent: { id: 'sess_host_1' } },
    )) as { artifactId: string; rev: number };

    expect(createRes.artifactId).toBe('deck-test');
    expect(createRes.rev).toBe(1);

    const submitRes = (await rpcHandler!('submitFeedback', {
      sessionId: 'sess_host_1',
      artifactId: 'deck-test',
      expectedRev: 1,
      newComments: [
        {
          anchor: { kind: 'slide_block', slideId: 'sl_1', blockIds: ['sb_1'] },
          body: '请加上副标题',
        },
      ],
    })) as { ok: boolean; value: { status: string; data: { wake: { delivered: boolean; mode: string } } } };

    expect(submitRes.ok).toBe(true);
    expect(submitRes.value.status).toBe('ok');
    expect(submitRes.value.data.wake).toEqual({ delivered: true, mode: 'followup' });
    expect(followups).toHaveLength(1);
  });
});
