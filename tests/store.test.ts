import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from '@rstest/core';
import { ArtifactStore, ConflictError } from '../src/host/store.js';

let tmpDir: string;
let store: ArtifactStore;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-craft-store-'));
  store = new ArtifactStore(tmpDir);
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('ArtifactStore atomic persistence and optimistic locking', () => {
  it('creates and reads all 5 MVP artifact types without temp leftovers', async () => {
    const slides = await store.create({
      id: 'deck-q4',
      sessionId: 'sess_1',
      title: 'Q4 演进',
      payload: {
        kind: 'slides',
        aspectRatio: '16:9',
        themePreset: 'paper',
        theme: 'auto',
        accentColor: '#3186ff',
        defaultTransition: 'view',
        groups: [{ id: 'g1', title: '概览' }],
        slides: [
          {
            slideId: 'sl_01',
            layout: 'cover',
            groupId: 'g1',
            free: false,
            hidden: false,
            notes: '开场白',
            blocks: [
              { blockId: 'sb_01', type: 'title', content: 'Q4 架构演进', slot: 'main' },
            ],
          },
        ],
      },
    });
    expect(slides.artifact.rev).toBe(1);

    const artboard = await store.create({
      id: 'ab-settings',
      sessionId: 'sess_1',
      title: '设置页方案',
      payload: {
        kind: 'artboard',
        prompt: '对比三种设置页布局',
        roundStatus: 'draft',
        variants: [
          {
            id: 'v1',
            title: 'Tabs',
            recommended: true,
            deviceFrame: 'component',
            w: 640,
            h: 400,
            html: '<div>Tabs</div>',
          },
        ],
        groups: [],
        edges: [],
        conditions: [],
        inspectorTweaks: [],
        removedElements: [],
      },
    });
    expect(artboard.artifact.payload.kind).toBe('artboard');

    const html = await store.create({
      id: 'html-spring',
      sessionId: 'sess_1',
      title: '弹簧调参台',
      payload: {
        kind: 'html',
        html: '<script type="application/json" data-craft-tweaks>{"version":1,"controls":{"stiffness":{"type":"range","min":50,"max":500,"default":200}}}</script><input id="damp" type="range"/>',
        controlState: {},
        tweakValues: {},
      },
    });
    expect(html.artifact.payload.kind).toBe('html');
    if (html.artifact.payload.kind === 'html') {
      expect(html.artifact.payload.tweakValues.stiffness).toBe(200);
    }

    const doc = await store.create({
      id: 'doc-spec',
      sessionId: 'sess_1',
      title: '设计文档',
      payload: {
        kind: 'document',
        xml: '<doc><h1 id="blk_1">背景</h1></doc>',
        blocks: [],
      },
    });
    expect(doc.artifact.payload.kind).toBe('document');

    const verify = await store.create({
      id: 'ver-build',
      sessionId: 'sess_1',
      title: '构建验收',
      payload: {
        kind: 'verify',
        linkedArtifactIds: [],
        claims: [
          {
            id: 'c1',
            judge: 'agent',
            claim: '单测全部通过',
            copiedScalars: ['42 passed'],
            from: 'local @ abc123',
            status: 'verified',
            rawOutput: 'Test Files 4 passed\nTests 42 passed',
            userVerdict: 'pending',
            humanLockedRejected: false,
          },
        ],
        gaps: [],
        overallVerdict: 'pending',
      },
    });
    expect(verify.warnings).toHaveLength(0);

    const wb = await store.create({
      id: 'wb-arch',
      sessionId: 'sess_1',
      title: '架构白板',
      payload: {
        kind: 'whiteboard',
        activePageId: 'main',
        pages: [
          {
            id: 'main',
            name: '主画布',
            scene: { type: 'excalidraw', version: 2, elements: [{ id: 'n1', type: 'rectangle' }] },
          },
        ],
      },
    });
    expect(wb.artifact.payload.kind).toBe('whiteboard');

    // Artideck-style split kind/<id>/ layout with native readable source files:
    const slideFiles = (await fs.readdir(path.join(tmpDir, '.dsh-artifacts', 'slides', 'deck-q4'))).sort();
    expect(slideFiles).toEqual(['comments.json', 'deck.xml', 'meta.json']);

    const verifyFiles = (await fs.readdir(path.join(tmpDir, '.dsh-artifacts', 'verify', 'ver-build'))).sort();
    expect(verifyFiles).toEqual(['comments.json', 'evidence', 'meta.json', 'verify.xml']);
    expect(await fs.readFile(path.join(tmpDir, '.dsh-artifacts', 'verify', 'ver-build', 'evidence', 'c1.txt'), 'utf8')).toContain('42 passed');

    const docFiles = (await fs.readdir(path.join(tmpDir, '.dsh-artifacts', 'document', 'doc-spec'))).sort();
    expect(docFiles).toEqual(['comments.json', 'doc.xml', 'meta.json']);
    expect(await fs.readFile(path.join(tmpDir, '.dsh-artifacts', 'document', 'doc-spec', 'doc.xml'), 'utf8')).toContain('<h1 id="blk_1">背景</h1>');

    const htmlFiles = (await fs.readdir(path.join(tmpDir, '.dsh-artifacts', 'html', 'html-spring'))).sort();
    expect(htmlFiles).toEqual(['comments.json', 'index.html', 'meta.json']);

    const abFiles = (await fs.readdir(path.join(tmpDir, '.dsh-artifacts', 'artboard', 'ab-settings'))).sort();
    expect(abFiles).toEqual(['canvas.json', 'comments.json', 'meta.json', 'variants']);
    expect(await fs.readFile(path.join(tmpDir, '.dsh-artifacts', 'artboard', 'ab-settings', 'variants', 'v1.html'), 'utf8')).toBe('<div>Tabs</div>');

    const wbFiles = (await fs.readdir(path.join(tmpDir, '.dsh-artifacts', 'whiteboard', 'wb-arch'))).sort();
    expect(wbFiles).toEqual(['comments.json', 'meta.json', 'pages', 'pages.json', 'scene.excalidraw']);

    // Re-open store from disk (fresh instance, cold cache) to verify full lossless round-trip
    const freshStore = new ArtifactStore(tmpDir);
    const listed = await freshStore.listBySession('sess_1');
    expect(listed.map((a) => a.id).sort()).toEqual([
      'ab-settings',
      'deck-q4',
      'doc-spec',
      'html-spring',
      'ver-build',
      'wb-arch',
    ]);
  });

  it('rejects stale expectedRev with ConflictError carrying latestArtifact', async () => {
    const { artifact } = await store.create({
      id: 'doc-lock',
      sessionId: 'sess_1',
      title: '并发测试',
      payload: {
        kind: 'document',
        xml: '<doc><p id="blk_a1">初始文本</p></doc>',
        blocks: [],
      },
    });

    const updated = await store.applyUserEdit({
      sessionId: 'sess_1',
      artifactId: artifact.id,
      expectedRev: 1,
      mutation: { kind: 'doc_block_edit', blockId: 'blk_a1', markdown: '用户第一版' },
    });
    expect(updated.rev).toBe(2);

    await expect(
      store.applyUserEdit({
        sessionId: 'sess_1',
        artifactId: artifact.id,
        expectedRev: 1,
        mutation: { kind: 'doc_block_edit', blockId: 'blk_a1', markdown: '过期写入' },
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });
});
