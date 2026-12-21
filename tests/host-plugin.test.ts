import { Context } from '@deepseek-ai/cordis';
import { bindScopeParent, createScope } from '@deepseek-ai/dsh-scope';
import SkillRegistry from '@deepseek-ai/dsh-skill';
import * as skillTool from '@deepseek-ai/dsh-tool-skill';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from '@rstest/core';
import * as hostPlugin from '../src/host/index.js';
import * as presetPlugin from '../src/host/preset.js';
import { CRAFT_DOCUMENT_ASSET_PATH, CRAFT_DOCUMD_VIEWER_PATH } from '../src/shared/protocol.js';

let tmpDir: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-craft-host-'));
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('Current host integration', () => {
  it('loads the bundled documd-visuals through the DSH skill tool in a Craft session', async () => {
    const ctx = new Context();
    const tools = new Map<string, { execute(args: unknown, exec: unknown): Promise<unknown> }>();
    const services = ctx as unknown as { provide(name: string, service: unknown): void };
    services.provide('connection', {});
    services.provide('agents', {});
    services.provide('workingDirectory', { ensure: async () => tmpDir });
    services.provide('systemPrompt', { section: () => () => {} });
    services.provide('tools', {
      register(tool: { name: string; execute(args: unknown, exec: unknown): Promise<unknown> }) {
        tools.set(tool.name, tool);
        return () => tools.delete(tool.name);
      },
    });
    const presetKey = { preset: 'craft-test' };
    const agent = { id: 'agent-test' };
    bindScopeParent(agent, presetKey);
    try {
      await ctx.plugin(SkillRegistry);
      await ctx.plugin(hostPlugin);
      const preset = createScope(ctx, presetKey);
      await preset.ctx.plugin(skillTool);
      const craft = await preset.ctx.plugin(presetPlugin);
      const scope = { cwd: tmpDir, scope: agent };
      const loaded = await tools.get('skill')!.execute(
        { name: 'documd-visuals' }, { agent, signal: new AbortController().signal },
      ) as { content: string; resourceBase: { kind: string; path: string } };
      expect(loaded.content).toMatch(/^# documd visuals/);
      expect(loaded.content).not.toContain('https://docu.md');
      expect(loaded.resourceBase.kind).toBe('directory');
      expect(await fs.readFile(path.join(loaded.resourceBase.path, 'engines/echarts.md'), 'utf8')).toContain('echarts');
      expect(await ctx.skills.list(scope)).toContainEqual(expect.objectContaining({
        name: 'documd-visuals', source: 'bundled', provider: 'dsh-craft',
      }));
      expect(await ctx.skills.list()).toEqual([]);
      await craft.dispose();
      expect(await ctx.skills.list(scope)).toEqual([]);
    } finally {
      await ctx.fiber.dispose();
    }
  });

  it('registers Markdown-only document tools and serves the thin docu.md Viewer', async () => {
    const registeredTools = new Map<string, { execute: (args: unknown, exec: unknown) => Promise<unknown> }>();
    const routes: Array<{ path: string; handler: (req: unknown, res: unknown) => Promise<void> }> = [];
    const ctx = new Context();
    const anyCtx = ctx as unknown as {
      provide(key: string, value: unknown): void;
      plugin(plugin: unknown, config?: unknown): Promise<unknown> & { dispose(): Promise<void> };
      get(key: string): unknown;
    };

    anyCtx.provide('webServer', {
      register(route: { path: string; handler: (req: unknown, res: unknown) => Promise<void> }) {
        routes.push(route);
        return () => {};
      },
    });
    anyCtx.provide('connection', {
      rpc: { handle() {} },
    });
    anyCtx.provide('tools', {
      register(def: { name: string; execute: (args: unknown, exec: unknown) => Promise<unknown> }) {
        registeredTools.set(def.name, def);
        return () => registeredTools.delete(def.name);
      },
    });
    anyCtx.provide('systemPrompt', { section: () => () => {} });
    anyCtx.provide('workingDirectory', { async ensure() { return tmpDir; } });

    const fork = anyCtx.plugin(hostPlugin, { artifactsDir: '.dsh-artifacts' });
    await fork;
    const presetFork = anyCtx.plugin(presetPlugin);
    await presetFork;

    expect([...registeredTools.keys()].sort()).toEqual([
      'artifact_create',
      'artifact_get',
      'artifact_patch_doc',
      'artifact_patch_slides',
      'artifact_ppt_master',
      'artifact_resolve_comments',
      'artifact_update_html',
    ]);
    expect(registeredTools.has('artifact_doc_guide')).toBe(false);
    expect(registeredTools.has('artifact_patch_whiteboard')).toBe(false);
    expect(routes.map((route) => route.path)).toEqual(expect.arrayContaining([
      CRAFT_DOCUMD_VIEWER_PATH,
      CRAFT_DOCUMENT_ASSET_PATH,
    ]));

    const create = registeredTools.get('artifact_create')!;
    const created = await create.execute({
      id: 'host-markdown',
      title: 'Host Markdown',
      kind: 'document',
      markdown: '# Host Markdown\n\n![pixel](assets/pixel.png)',
    }, { agent: { id: 'host-session' } });
    expect(created).toMatchObject({ artifactId: 'host-markdown', kind: 'document', markdownPath: expect.stringContaining('document.md') });

    const response = await captureResponse();
    const documentRoute = routes.find((route) => route.path === CRAFT_DOCUMENT_ASSET_PATH)!;
    await documentRoute.handler(
      { method: 'GET', url: `${CRAFT_DOCUMENT_ASSET_PATH}/host-markdown/document.md` },
      response.res,
    );
    expect(response.status).toBe(200);
    expect(new TextDecoder().decode(response.body)).toContain('Host Markdown');

    const viewerResponse = await captureResponse();
    const viewerRoute = routes.find((route) => route.path === CRAFT_DOCUMD_VIEWER_PATH)!;
    await viewerRoute.handler(
      { method: 'GET', url: `${CRAFT_DOCUMD_VIEWER_PATH}/viewer.html` },
      viewerResponse.res,
    );
    expect(viewerResponse.status).toBe(200);
    expect(new TextDecoder().decode(viewerResponse.body)).toContain('dsh-craft-documd');

    await presetFork.dispose();
    await fork.dispose();
  });
});

async function captureResponse() {
  let status = 0;
  let body: Uint8Array = new Uint8Array();
  return {
    get status() {
      return status;
    },
    get body() {
      return body;
    },
    res: {
      writeHead(code: number) {
        status = code;
        return this;
      },
      end(chunk?: Buffer | string) {
        if (chunk !== undefined) body = Buffer.isBuffer(chunk) ? new Uint8Array(chunk) : new TextEncoder().encode(chunk);
        return this;
      },
    },
  };
}
