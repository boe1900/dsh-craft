import { Context } from '@deepseek-ai/cordis';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import { afterEach, beforeEach, describe, expect, it } from '@rstest/core';
import * as clientPlugin from '../src/client/index.js';
import * as hostPlugin from '../src/host/index.js';
import * as presetPlugin from '../src/host/preset.js';

let tmpDir: string;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-craft-host-'));
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('Host plugin real Cordis integration and feedback wake loop', () => {
  it('mounts host + preset via real Cordis Context, registers the active tools, and wakes idle agent', async () => {
    const registeredTools = new Map<string, { execute: (args: unknown, exec: unknown) => Promise<unknown> }>();
    const promptSections: string[] = [];
    const followups: unknown[] = [];
    let rpcHandler: ((endpoint: string, payload: unknown) => Promise<unknown>) | null = null;

    const ctx = new Context();
    const anyCtx = ctx as unknown as {
      provide(key: string, value: unknown): void;
      plugin(p: unknown, cfg?: unknown): Promise<unknown> & { dispose(): Promise<void> };
      get(key: string): unknown;
    };

    anyCtx.provide('webServer', {
      register: () => () => {},
    });
    anyCtx.provide('connection', {
      rpc: {
        handle(_ch: string, fn: (ep: string, p: unknown) => Promise<unknown>) {
          rpcHandler = fn;
        },
      },
    });
    anyCtx.provide('tools', {
      register(def: { name: string; execute: (args: unknown, exec: unknown) => Promise<unknown> }) {
        registeredTools.set(def.name, def);
        return () => registeredTools.delete(def.name);
      },
    });
    anyCtx.provide('systemPrompt', {
      section(sec: { name: string }) {
        promptSections.push(sec.name);
        return () => {};
      },
    });
    anyCtx.provide('workingDirectory', {
      async ensure() {
        return tmpDir;
      },
    });
    anyCtx.provide('agents', {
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
    });

    const hostFork = anyCtx.plugin(hostPlugin, { artifactsDir: '.dsh-artifacts' });
    const presetFork = anyCtx.plugin(presetPlugin);
    await hostFork;
    await presetFork;

    expect(anyCtx.get(hostPlugin.CRAFT_SERVICE)).toBeDefined();
    expect(promptSections).toEqual(['dsh-craft']);
    expect([...registeredTools.keys()].sort()).toEqual([
      'artifact_create',
      'artifact_doc_guide',
      'artifact_get',
      'artifact_patch_doc',
      'artifact_patch_slides',
      'artifact_patch_whiteboard',
      'artifact_ppt_master',
      'artifact_resolve_comments',
      'artifact_update_html',
    ]);
    expect(rpcHandler).not.toBeNull();

    const guideRes = (await registeredTools.get('artifact_doc_guide')!.execute(
      { topic: 'charts' },
      {},
    )) as { topic: string; guide: string };
    expect(guideRes.topic).toBe('charts');
    expect(guideRes.guide).toContain('"key"');
    expect(guideRes.guide).toContain('ChartSpec');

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

    const listAllRes = (await rpcHandler!('list', { all: true })) as {
      ok: boolean;
      value: { status: string; data?: { artifacts: Array<{ id: string }> }; error?: unknown };
    };
    expect(listAllRes.ok).toBe(true);
    expect(listAllRes.value.error).toBeUndefined();
    expect(listAllRes.value.status).toBe('ok');
    expect(listAllRes.value.data!.artifacts.map((a) => a.id)).toContain('deck-test');

    const service = anyCtx.get(hostPlugin.CRAFT_SERVICE) as hostPlugin.CraftHostService;
    const store = service.getStoreForWorkspace(tmpDir);
    const paused = { id: 'old-verify', sessionId: 'sess_host_1', title: 'Previous Verify',
      payload: { kind: 'verify' as const, xml: '<verify><p>Existing report</p></verify>' } };
    await store.create(paused);
    await expect(registeredTools.get('artifact_create')!.execute(paused, {
      agent: { id: 'sess_host_1' },
    })).rejects.toThrow('Artifact kind is paused.');
    const pausedGet = await rpcHandler!('get', { artifactId: paused.id, sessionId: paused.sessionId });
    expect(pausedGet).toMatchObject({ value: { status: 'error' } });
    const activeList = await rpcHandler!('list', { all: true });
    expect(activeList).not.toMatchObject({ value: { data: { artifacts: expect.arrayContaining([
      expect.objectContaining({ id: paused.id }),
    ]) } } });
    expect((await store.require(paused.id)).payload.kind).toBe('verify');

    const exec = { agent: { id: 'sess_host_1' } };
    const pptMaster = registeredTools.get('artifact_ppt_master')!.execute;
    await expect(pptMaster({ title: 'Outside workspace', projectDir: path.dirname(tmpDir) }, exec))
      .rejects.toThrow('inside the current workspace');
    await expect(pptMaster({ artifactId: 'deck-test', projectDir: tmpDir, snapshotRev: 1 }, exec))
      .rejects.toThrow('does not use ppt-master');
    const create = registeredTools.get('artifact_create')!.execute;
    const publish = registeredTools.get('artifact_patch_doc')!.execute;
    const start = await create({ id: 'fast-doc', title: 'A & B', payload: { kind: 'document' },
      outline: ['Signals & limits', 'Rollout'] }, exec) as { artifactId: string; rev: number; xmlPath: string; draftXmlPath: string };
    const outlineXml = await fs.readFile(start.xmlPath, 'utf8');
    const firstPending = '<pending id="pending-1" intent="Signals &amp; limits" />';
    const secondPending = '<pending id="pending-2" intent="Rollout" />';
    expect(outlineXml).toContain(firstPending);
    const firstSection = outlineXml.replace(firstPending, '<codeblock id="sample"><![CDATA[if (a < b && ready) { log("ok"); }]]></codeblock>');
    await fs.writeFile(start.draftXmlPath, firstSection);
    const patch = { artifactId: start.artifactId, xmlFile: start.draftXmlPath, snapshotRev: start.rev };
    const partial = await publish(patch, exec) as { rev: number };
    expect(partial).toMatchObject({ rev: start.rev + 1, warnings: [{ code: 'W_DOC_PENDING', location: 'pending-2' }] });
    expect(await fs.readFile(start.xmlPath, 'utf8')).toBe(firstSection);
    expect(firstSection).toContain(secondPending);
    const draft = firstSection.replace(secondPending, '<p id="rollout">Start with a pilot.</p>');
    await fs.writeFile(start.draftXmlPath, draft);
    const published = await publish({ ...patch, snapshotRev: partial.rev }, exec) as { rev: number };
    expect(published).toMatchObject({ rev: partial.rev + 1, warnings: [] });
    expect(await fs.readFile(start.xmlPath, 'utf8')).toBe(draft);
    await expect(publish(patch, exec)).rejects.toThrow('changed');
    await expect(create({ id: 'fast-doc', title: 'Duplicate', payload: { kind: 'document' }, outline: ['Duplicate'] }, exec))
      .rejects.toThrow('already exists');

    await fs.writeFile(start.draftXmlPath, '<doc><p>Unclosed</doc>');
    await expect(publish({ ...patch, snapshotRev: published.rev }, exec)).rejects.toThrow('Invalid XML');
    expect(await fs.readFile(start.xmlPath, 'utf8')).toBe(draft);
    await fs.symlink(path.join(tmpDir, '..'), path.join(tmpDir, 'outside'));
    const outsideFile = path.join(tmpDir, '..', `${path.basename(tmpDir)}-outside.xml`);
    await fs.writeFile(outsideFile, draft, { flag: 'wx' });
    try {
      await expect(publish({
        ...patch, snapshotRev: published.rev, xmlFile: `outside/${path.basename(outsideFile)}`,
      }, exec)).rejects.toThrow('outside the current workspace');
    } finally {
      await fs.unlink(outsideFile);
    }

    await fs.writeFile(path.join(tmpDir, 'complete.xml'), draft);
    const fromFile = await create({ id: 'file-doc', title: 'From file', payload: { kind: 'document' }, xmlFile: 'complete.xml' }, exec) as { xmlPath: string };
    expect(await fs.readFile(fromFile.xmlPath, 'utf8')).toBe(draft);

    const mermaidSource = 'flowchart LR\n  A["收到<br/>确认 & 转发"] --> B["完成"]';
    const diagramFile = path.join(tmpDir, 'diagram.xml');
    await fs.writeFile(diagramFile, `<doc><mermaid id="diagram"><![CDATA[${mermaidSource}]]></mermaid><mermaid id="broken">not a diagram</mermaid></doc>`);
    const diagramDoc = await create({ id: 'diagram-doc', title: 'Diagram', payload: { kind: 'document' }, xmlFile: diagramFile }, exec);
    expect(diagramDoc).toMatchObject({ warnings: [{ code: 'E_MERMAID_PARSE', location: 'broken' }] });
    expect(await store.require('diagram-doc')).toMatchObject({ payload: { blocks: [
      expect.objectContaining({ blockId: 'diagram', markdown: mermaidSource }),
      expect.objectContaining({ blockId: 'broken' }),
    ] } });

    const nativeCases = [
      {
        kind: 'html', filename: 'index.html', tool: 'artifact_update_html',
        source: '<!doctype html><main id="counter"><button>Next</button></main>',
      },
      {
        kind: 'slides', filename: 'deck.xml', tool: 'artifact_patch_slides',
        source: `<deck title="Native deck"><slide id="cover" layout="cover"><h1>Actual cover</h1><mermaid id="diagram"><![CDATA[${mermaidSource}]]></mermaid></slide></deck>`,
      },
      {
        kind: 'whiteboard', filename: 'scene.excalidraw', tool: 'artifact_patch_whiteboard',
        source: JSON.stringify({ type: 'excalidraw', version: 2, elements: [
          { id: 'A', type: 'rectangle', x: 10, y: 20, width: 100, height: 60, label: { text: 'Start' } },
        ] }),
      },
    ];
    for (const { kind, filename, tool, source } of nativeCases) {
      const draft = await create({ id: `file-${kind}`, title: 'Starter', kind }, exec) as {
        artifactId: string; rev: number; sourcePath: string; draftPath: string; guide: string;
      };
      expect(path.basename(draft.sourcePath)).toBe(filename);
      expect(draft.guide.length).toBeGreaterThan(0);
      expect(await fs.readFile(draft.sourcePath, 'utf8')).not.toBe(source);
      await fs.writeFile(draft.draftPath, source);
      const publishSource = registeredTools.get(tool)!.execute;
      await expect(publishSource({ artifactId: draft.artifactId, sourceFile: draft.draftPath }, exec)).rejects.toThrow('requires snapshotRev');
      const args = { artifactId: draft.artifactId, sourceFile: draft.draftPath, snapshotRev: draft.rev };
      expect(await publishSource(args, exec)).toMatchObject({ rev: draft.rev + 1, warnings: [] });
      await expect(publishSource(args, exec)).rejects.toThrow('changed');
      const written = await fs.readFile(draft.sourcePath, 'utf8');
      if (kind === 'whiteboard') expect(JSON.parse(written)).toEqual(JSON.parse(source));
      else expect(written).toBe(source);
      const feedback = await registeredTools.get('artifact_get')!.execute({ artifactId: draft.artifactId, view: 'feedback' }, exec);
      expect(feedback).toMatchObject({ snapshotRev: draft.rev + 1, sourcePath: draft.sourcePath, comments: [] });
      expect(feedback).not.toHaveProperty('artifact');
      if (kind === 'whiteboard') {
        await expect(publishSource({ ...args, pageId: 'failover', snapshotRev: draft.rev + 1 }, exec))
          .resolves.toMatchObject({ rev: draft.rev + 2, itemCount: 2 });
      }
      const fromNative = await create({ id: `existing-${kind}`, title: 'From native file', payload: { kind }, sourceFile: draft.draftPath }, exec);
      expect(fromNative).toMatchObject({ kind, warnings: [] });
      expect(fromNative).not.toHaveProperty('guide');
    }

    const shape = { type: 'rectangle', y: 0, width: 120, height: 60 };
    const fullElement = { seed: 1, strokeWidth: 1, roughness: 0, opacity: 100 };
    const frame = { id: 'group', type: 'frame', children: ['start', 'route'] };
    const firstNode = { ...shape, id: 'start', x: 0, label: { text: 'Start' } };
    const fixedFrame = { ...fullElement, id: 'panel', type: 'frame', x: 280, y: -10, width: 200, height: 100 };
    const lastNode = { ...fullElement, ...shape, id: 'finish', x: 300, frameId: 'panel' };
    const route = { id: 'route', type: 'arrow', start: { id: 'start' }, end: { id: 'finish' } };
    const line = { ...fullElement, id: 'line', type: 'line', startBinding: { elementId: 'start' }, endBinding: null };
    const deleted = { ...shape, id: 'deleted', x: 10, isDeleted: true, frameId: 'missing' };
    const sceneFile = path.join(tmpDir, 'diagnostics.excalidraw');
    await fs.writeFile(sceneFile, JSON.stringify({ elements: [
      { ...frame, children: [...frame.children, 'missing-child'] },
      firstNode, fixedFrame, { ...lastNode, x: 390 }, deleted,
      { ...route, end: { id: 'missing-target' } },
      { ...line, endBinding: { elementId: 'deleted' } },
      { ...shape, id: 'finish', x: 650 },
      { ...shape, id: 'overlap', x: 10, frameId: 'start' },
    ] }));

    const whiteboardTool = registeredTools.get('artifact_patch_whiteboard')!.execute;
    const feedbackTool = registeredTools.get('artifact_get')!.execute;
    const flowchartArgs = {
      id: 'flowchart-board', kind: 'whiteboard', title: 'Request flow',
      flowchart: {
        nodes: [
          { id: 'receive', text: '收到请求' },
          { id: 'verify', text: '证书有效？', shape: 'diamond' },
          { id: 'accept', text: '继续连接', shape: 'ellipse' },
          { id: 'reject', text: '中止连接' },
        ],
        edges: [
          { from: 'receive', to: 'verify' },
          { from: 'verify', to: 'accept', label: '是' },
          { from: 'verify', to: 'reject', label: '否' },
        ],
      },
    };
    const diagram = await create(flowchartArgs, exec) as { sourcePath: string };
    expect(diagram).toMatchObject({ kind: 'whiteboard', rev: 1, itemCount: 1, warnings: [] });
    expect(diagram).not.toHaveProperty('guide');
    const scene = JSON.parse(await fs.readFile(diagram.sourcePath, 'utf8'));
    expect(scene).toMatchObject({ type: 'excalidraw', version: 2, elements: [
      { id: 'node-receive', type: 'rectangle', label: { text: '收到请求' } },
      { id: 'node-verify', type: 'diamond' },
      { id: 'node-accept', type: 'ellipse' },
      { id: 'node-reject', type: 'rectangle' },
      { id: 'edge-1', type: 'arrow', start: { id: 'node-receive' }, end: { id: 'node-verify' } },
      { id: 'edge-2', type: 'arrow', end: { id: 'node-accept' }, label: { text: '是' } },
      { id: 'edge-3', type: 'arrow', end: { id: 'node-reject' }, label: { text: '否' } },
    ] });
    const [receive, verify, accept, reject] = scene.elements;
    expect(verify.y).toBeGreaterThan(receive.y + receive.height);
    expect(accept.y).toBeGreaterThan(verify.y + verify.height);
    expect(Math.abs(accept.x - reject.x)).toBeGreaterThan(Math.min(accept.width, reject.width));
    await expect(feedbackTool({ artifactId: flowchartArgs.id, view: 'feedback' }, exec))
      .resolves.toMatchObject({ snapshotRev: 1, pages: [{ id: 'main', sourcePath: diagram.sourcePath }] });
    await expect(create({ ...flowchartArgs, kind: 'html' }, exec)).rejects.toThrow('flowchart requires kind');
    await expect(create({ ...flowchartArgs, sourceFile: diagram.sourcePath }, exec)).rejects.toThrow('either flowchart');
    await expect(create({ ...flowchartArgs, payload: { scene } }, exec)).rejects.toThrow('either flowchart');
    await expect(create({ ...flowchartArgs, flowchart: { ...flowchartArgs.flowchart, edges: [{ from: 'receive', to: 'missing' }] } }, exec))
      .rejects.toThrow('must connect IDs listed in nodes');
    const firstFlowNode = flowchartArgs.flowchart.nodes[0]!;
    await expect(create({ ...flowchartArgs, flowchart: { nodes: [firstFlowNode, firstFlowNode], edges: [] } }, exec))
      .rejects.toThrow('Duplicate flowchart node ID');

    const diagnosed = await create({ id: 'board-diagnostics', title: 'Diagnostics', kind: 'whiteboard', sourceFile: sceneFile }, exec) as { artifactId: string; rev: number; warnings: unknown[] };
    expect(diagnosed.warnings).toHaveLength(7);
    expect(diagnosed.warnings).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: 'E_DUPLICATE_ID', location: 'main:finish' }),
      expect.objectContaining({ code: 'W_WHITEBOARD_BROKEN_BINDING', location: 'main:route', message: expect.stringContaining('missing-target') }),
      expect.objectContaining({ code: 'W_WHITEBOARD_BROKEN_BINDING', location: 'main:line', message: expect.stringContaining('deleted') }),
      expect.objectContaining({ code: 'W_WHITEBOARD_FRAME_MEMBER', location: 'main:group', message: expect.stringContaining('missing-child') }),
      expect.objectContaining({ code: 'W_WHITEBOARD_FRAME_MEMBER', location: 'main:overlap', message: expect.stringContaining('start') }),
      expect.objectContaining({ code: 'W_WHITEBOARD_FRAME_CLIP', location: 'main:finish', message: expect.stringContaining('panel') }),
      expect.objectContaining({ code: 'W_WHITEBOARD_OVERLAP', location: 'main:start', message: expect.stringContaining('main:overlap') }),
    ]));
    const publishArgs = { artifactId: diagnosed.artifactId, sourceFile: sceneFile };
    await expect(whiteboardTool({ ...publishArgs, snapshotRev: diagnosed.rev }, exec))
      .resolves.toMatchObject({ rev: diagnosed.rev + 1, warnings: diagnosed.warnings });
    await expect(feedbackTool({ artifactId: diagnosed.artifactId, view: 'feedback' }, exec))
      .resolves.toMatchObject({ diagnostics: diagnosed.warnings });

    await fs.writeFile(sceneFile, JSON.stringify({ elements: [
      frame, firstNode, fixedFrame, lastNode, route, line, deleted,
      { ...shape, id: 'inset', x: 315, y: 10, width: 24, height: 24 },
      { ...shape, id: 'rotated', x: 330, angle: 0.4 },
    ] }));
    await expect(whiteboardTool({ ...publishArgs, snapshotRev: diagnosed.rev }, exec)).rejects.toThrow('changed');
    await expect(whiteboardTool({ ...publishArgs, snapshotRev: diagnosed.rev + 1 }, exec))
      .resolves.toMatchObject({ rev: diagnosed.rev + 2, warnings: [] });
    await expect(feedbackTool({ artifactId: diagnosed.artifactId, view: 'feedback' }, exec))
      .resolves.toMatchObject({ diagnostics: [] });

    await expect(create({ id: 'legacy-whiteboard', title: 'Legacy', payload: '{"kind":"whiteboard"}' }, exec))
      .resolves.toMatchObject({ kind: 'whiteboard', rev: 1, guide: expect.any(String) });
    await expect(create({ id: 'invalid-whiteboard', title: 'Invalid', payload: 'whiteboard' }, exec))
      .rejects.toThrow('pass kind and title directly');
    await expect(create({ id: 'conflicting-kind', title: 'Conflict', kind: 'whiteboard', payload: { kind: 'html' } }, exec))
      .rejects.toThrow('must match');
    const fromDeck = await store.require('file-slides');
    expect(fromDeck).toMatchObject({ payload: { slides: [{ blocks: [
      expect.objectContaining({ content: 'Actual cover' }),
      expect.objectContaining({ content: mermaidSource, type: 'mermaid' }),
    ] }] } });

    const otherText = 'Unrelated write-up. '.repeat(3_000);
    const review = '<p id="review">The date is <b>December 2</b>.</p>';
    const choice = '<p id="choice"><ask id="strategy" chosen="weighted"><option value="weighted">Weighted</option><option value="simple">Simple</option></ask></p>';
    const reviewXml = `<doc>${review}${choice}<p id="unrelated">${otherText}</p></doc>`;
    await create({ id: 'review-doc', title: 'Review', payload: { kind: 'document', xml: reviewXml } }, exec);
    const comment = await store.addComment({
      artifactId: 'review-doc', expectedRev: 1,
      anchor: { kind: 'block', blockId: 'review', quote: 'December 2', textOffset: 12 },
      body: 'Use December 3.',
    });
    const submitted = await rpcHandler!('submitFeedback', {
      sessionId: 'sess_host_1', artifactId: 'review-doc', expectedRev: comment.rev, action: 'submit',
    });
    expect(submitted).toMatchObject({ value: { data: { wake: { delivered: true, mode: 'followup' } } } });
    expect(JSON.stringify(followups.at(-1))).toContain('feedback');
    expect(JSON.stringify(followups.at(-1))).toContain('December 2');

    const get = registeredTools.get('artifact_get')!.execute;
    const brief = await get({ artifactId: 'review-doc', view: 'feedback' }, exec) as { snapshotRev: number };
    const full = await get({ artifactId: 'review-doc' }, exec);
    expect(brief).toMatchObject({
      comments: [{ anchor: { blockId: 'review', quote: 'December 2', textOffset: 12 } }],
      asks: [{ blockId: 'choice', askId: 'strategy', chosenValue: 'weighted' }],
      blocks: [{ blockId: 'review', xml: review }, { blockId: 'choice', xml: choice }],
    });
    expect(JSON.stringify(brief).length).toBeLessThan(4_000);
    expect(full).toMatchObject({ artifact: { payload: { xml: reviewXml } } });
    expect((await store.require('review-doc')).comments[0]?.unreadByAgent).toBe(false);

    const commentId = comment.comments[0]!.id;
    const changed = review.replace('December 2', 'December 3');
    await publish({
      artifactId: 'review-doc', snapshotRev: brief.snapshotRev,
      ops: [{ op: 'replace', block: { blockId: 'review', type: 'paragraph', rawOuterXml: changed } }],
      noteAsks: [{ blockId: 'choice', askId: 'strategy' }],
      replyToComments: [{ commentId, reply: 'Updated the date.' }],
    }, exec);
    const final = await store.require('review-doc');
    expect(final.comments[0]).toMatchObject({ status: 'resolved', replies: [{ body: 'Updated the date.' }] });
    expect(final.payload).toMatchObject({ xml: expect.stringContaining(changed) });
    expect(final.payload).toMatchObject({ xml: expect.stringContaining(otherText) });
    expect(await get({ artifactId: 'review-doc', view: 'feedback' }, exec))
      .toMatchObject({ asks: [], comments: [] });
    await store.applyUserEdit({
      sessionId: final.sessionId, artifactId: final.id, expectedRev: final.rev,
      mutation: { kind: 'doc_ask_select', blockId: 'choice', askId: 'strategy', chosenValue: 'simple' },
    });
    expect(await get({ artifactId: 'review-doc', view: 'feedback' }, exec))
      .toMatchObject({ asks: [{ askId: 'strategy', chosenValue: 'simple' }] });

    await presetFork.dispose();
    await hostFork.dispose();
  });

  it('mounts client plugin and registers sidebar.panellist, main, conversation.input.left, and toolview slots', async () => {
    const registrations: Array<{ name: string; key?: string; id?: string }> = [];
    const ctx = new Context();
    const anyCtx = ctx as unknown as {
      provide(key: string, value: unknown): void;
      plugin(p: unknown, cfg?: unknown): Promise<unknown> & { dispose(): Promise<void> };
    };

    anyCtx.provide('connection', { rpc: undefined });
    anyCtx.provide('slots', {
      inject(slotName: string, factory: () => () => void) {
        void slotName;
        factory();
      },
      register(spec: { name: string; key?: string; id?: string }) {
        registrations.push({ name: spec.name, key: spec.key, id: spec.id });
        return () => {};
      },
    });

    const fork = anyCtx.plugin(clientPlugin);
    await fork;

    expect(registrations.some((r) => r.name === 'sidebar.panellist' && r.id === 'craft')).toBe(true);
    expect(registrations.some((r) => r.name === 'main' && r.key === 'craft')).toBe(true);
    expect(
      registrations.some((r) => r.name === 'sidebar.right.pane.tab' && r.key === 'dsh-craft'),
    ).toBe(true);
    expect(
      registrations.some((r) => r.name === 'conversation.input.left' && r.id === 'dsh-craft'),
    ).toBe(true);
    expect(registrations.filter((r) => r.name === 'tool.call.toolview')).toHaveLength(8);

    await fork.dispose();
  });

  it('materializes dist/client/index.js in a strict browser sandbox without Node process/Buffer', async () => {
    const bundlePath = path.resolve(process.cwd(), 'dist/client/index.js');
    const code = await fs.readFile(bundlePath, 'utf8');
    const req = createRequire(import.meta.url);
    let capturedRegistration:
      | { id: string; factory: (r: (id: string) => unknown) => Record<string, unknown> }
      | undefined;

    const sandboxDoc = {
      currentScript: { src: 'http://localhost/plugins/dsh-craft/client.js' },
      baseURI: 'http://localhost/',
      documentElement: { style: {} },
      head: { appendChild() {}, append() {} },
      body: { appendChild() {} },
      getElementById() {
        return null;
      },
      createElement() {
        return { dataset: {}, style: {} };
      },
    };
    const sandboxWindow: Record<string, unknown> = {
      __ModuleLoader__: {
        load(entry: {
          id: string;
          factory: (r: (id: string) => unknown) => Record<string, unknown>;
        }) {
          capturedRegistration = entry;
        },
      },
      location: { search: '' },
      addEventListener() {},
    };
    const sandbox = vm.createContext({
      window: sandboxWindow,
      self: sandboxWindow,
      globalThis: sandboxWindow,
      document: sandboxDoc,
      navigator: { userAgent: 'Mozilla/5.0' },
      URL,
      URLSearchParams,
      Element: class {},
      HTMLElement: class {},
      Node: class {},
      MutationObserver: class {
        observe() {}
        disconnect() {}
      },
      setTimeout,
      clearTimeout,
      console,
      Object,
      Array,
      Map,
      Set,
      WeakMap,
      WeakSet,
      Promise,
      Symbol,
      RegExp,
      Error,
      TypeError,
      Uint8Array,
      ArrayBuffer,
      JSON,
      Math,
      Date,
      Number,
      String,
      Boolean,
    });
    sandboxWindow.window = sandboxWindow;
    sandboxWindow.document = sandboxDoc;

    vm.runInContext(code, sandbox);
    expect(capturedRegistration?.id).toBe('@cola1900/dsh-craft');

    const browserRequire = (spec: string): unknown => {
      if (
        spec === 'react' ||
        spec === 'react-dom' ||
        spec === 'react-dom/client' ||
        spec === 'react/jsx-runtime'
      ) {
        return req(spec);
      }
      throw new Error(`Unexpected external browser require: ${spec}`);
    };

    const exported = capturedRegistration!.factory(browserRequire);
    expect(exported.isPlugin).toBe(true);
    expect(exported.name).toBe('dsh-craft');
    expect(exported.inject).toEqual(['slots']);
    expect(typeof exported.apply).toBe('function');

    const registrations: Array<{ name: string; key?: string; id?: string }> = [];
    const mockCtx = {
      get() {
        return undefined;
      },
      inject() {},
      slots: {
        inject(_name: string, fn: () => () => void) {
          return fn();
        },
        register(spec: { name: string; key?: string; id?: string }) {
          registrations.push({ name: spec.name, key: spec.key, id: spec.id });
          return () => {};
        },
      },
    };
    (exported.apply as (ctx: unknown) => void)(mockCtx);

    expect(registrations.some((r) => r.name === 'sidebar.panellist' && r.id === 'craft')).toBe(true);
    expect(registrations.some((r) => r.name === 'main' && r.key === 'craft')).toBe(true);
    expect(
      registrations.some((r) => r.name === 'sidebar.right.pane.tab' && r.key === 'dsh-craft'),
    ).toBe(true);
    expect(
      registrations.some((r) => r.name === 'conversation.input.left' && r.id === 'dsh-craft'),
    ).toBe(true);
    expect(registrations.filter((r) => r.name === 'tool.call.toolview')).toHaveLength(8);
  });

  it('serves the built React 19 + @haklex embed bundle on both connection.fetch and webServer routes', async () => {
    const fetchRoutes: Array<{
      path: string;
      methods: readonly string[];
      fetch: (request: Request) => Promise<Response>;
    }> = [];
    const webRoutes: Array<{
      path: string;
      handler: (req: unknown, res: unknown) => Promise<void>;
    }> = [];

    const ctx = new Context();
    const anyCtx = ctx as unknown as {
      provide(key: string, value: unknown): void;
      plugin(p: unknown, cfg?: unknown): Promise<unknown>;
    };

    let rejectStatus: number | undefined;
    anyCtx.provide('webServer', {
      register(route: { path: string; handler: (req: unknown, res: unknown) => Promise<void> }) {
        webRoutes.push(route);
        return () => {};
      },
    });
    anyCtx.provide('connection', {
      requestRejection: () => rejectStatus,
      fetch: {
        register(route: {
          path: string;
          methods: readonly string[];
          fetch: (request: Request) => Promise<Response>;
        }) {
          fetchRoutes.push(route);
          return () => {};
        },
      },
    });

    await anyCtx.plugin(hostPlugin, { artifactsDir: '.dsh-artifacts' });

    const embedFetch = fetchRoutes.find((r) => r.path === '/dsh-craft/embed');
    expect(embedFetch).toBeDefined();
    const fetchRes = await embedFetch!.fetch(new Request('http://localhost/api/dsh-craft/embed'));
    expect(fetchRes.status).toBe(200);
    expect(fetchRes.headers.get('content-type')).toContain('text/html');
    const html = await fetchRes.text();
    expect(html).toContain('<div id="root"></div>');

    for (const prefix of [
      '/dsh-craft-embed',
      '/document',
      '/whiteboard',
      '/slides',
      '/html',
    ]) {
      expect(webRoutes.some((r) => r.path === prefix)).toBe(true);
    }
    expect(webRoutes.some((r) => r.path === '/artboard' || r.path === '/verify')).toBe(false);

    const embedWeb = webRoutes.find((r) => r.path === '/document');
    expect(embedWeb).toBeDefined();

    // Verify unauthorized request rejection via connection.requestRejection.
    rejectStatus = 401;
    let statusCode = 0;
    let resBody = '';
    await embedWeb!.handler(
      { method: 'GET', url: '/dsh-craft-embed' },
      {
        setHeader: () => {},
        writeHead: (code: number) => {
          statusCode = code;
        },
        end: (chunk?: string) => {
          resBody = chunk ?? '';
        },
      },
    );
    expect(statusCode).toBe(401);
    expect(resBody).toBe('unauthorized');

    // Verify authorized request serves the built embed bundle.
    rejectStatus = undefined;
    statusCode = 0;
    resBody = '';
    await embedWeb!.handler(
      { method: 'GET', url: '/dsh-craft-embed' },
      {
        setHeader: () => {},
        writeHead: (code: number) => {
          statusCode = code;
        },
        end: (chunk?: string) => {
          resBody = chunk ?? '';
        },
      },
    );
    expect(statusCode).toBe(200);
    expect(resBody).toContain('<div id="root"></div>');
  });
});
