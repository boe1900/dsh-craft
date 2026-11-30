import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from '@rstest/core';
import { ArtifactStore, ConflictError } from '../src/host/store.js';

let tmpDir: string;
let store: ArtifactStore;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-artideck-store-'));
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
        html: '<script type="application/json" data-artideck-tweaks>{"version":1,"controls":{"stiffness":{"type":"range","min":50,"max":500,"default":200}}}</script><input id="damp" type="range"/>',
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
        blocks: [{ blockId: 'blk_1', type: 'heading', level: 1, markdown: '背景' }],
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

    const files = await fs.readdir(path.join(tmpDir, '.dsh-artifacts', 'deck-q4'));
    expect(files).toEqual(['artifact.json']);
  });

  it('rejects stale expectedRev with ConflictError carrying latestArtifact', async () => {
    const { artifact } = await store.create({
      id: 'doc-lock',
      sessionId: 'sess_1',
      title: '并发测试',
      payload: {
        kind: 'document',
        blocks: [{ blockId: 'blk_a1', type: 'paragraph', markdown: '初始文本' }],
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
