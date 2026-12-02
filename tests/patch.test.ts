import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from '@rstest/core';
import { ArtifactStore, UnconsumedHumanEditsError } from '../src/host/store.js';

let tmpDir: string;
let store: ArtifactStore;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-craft-patch-'));
  store = new ArtifactStore(tmpDir);
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('Incremental patching, human-edit protection, and comment preservation', () => {
  it('persists a new textbox and a drag without rewriting the other blocks', async () => {
    const { artifact } = await store.create({
      id: 'deck-textbox',
      sessionId: 's1',
      title: 'Textbox',
      payload: {
        kind: 'slides',
        slides: [{ slideId: 'slide', layout: 'two_column', blocks: [
          { blockId: 'existing', type: 'text', content: 'Left column', slot: 'left' },
        ] }],
      },
    });
    const added = await store.applyUserEdit({
      sessionId: 's1', artifactId: artifact.id, expectedRev: artifact.rev,
      mutation: { kind: 'slides_block_add', slideId: 'slide',
        block: { blockId: 'new', type: 'text', content: 'Added', slot: 'main', style: { x: 300, y: 200, w: 250 } } },
    });
    await store.applyUserEdit({
      sessionId: 's1', artifactId: artifact.id, expectedRev: added.rev,
      mutation: { kind: 'slides_block_edit', slideId: 'slide', blockId: 'new', free: true,
        patch: { style: { x: 420, y: 310 } } },
    });
    const saved = (await new ArtifactStore(tmpDir).require(artifact.id)).payload;
    expect(saved).toMatchObject({ slides: [{ free: true, blocks: [
      { blockId: 'existing', slot: 'left' },
      { blockId: 'new', style: { x: 420, y: 310, w: 250 } },
    ] }] });
  });

  it('blocks unconsumed human edits until artifact_get acks, then warns on overwrite', async () => {
    const { artifact } = await store.create({
      id: 'slides-protect',
      sessionId: 'sess_1',
      title: '保护测试',
      payload: {
        kind: 'slides',
        aspectRatio: '16:9',
        themePreset: 'paper',
        theme: 'auto',
        accentColor: '#3186ff',
        defaultTransition: 'view',
        groups: [],
        slides: [
          {
            slideId: 'sl_01',
            layout: 'cover',
            free: false,
            hidden: false,
            notes: '',
            blocks: [{ blockId: 'sb_01', type: 'title', content: '旧标题', slot: 'main' }],
          },
          {
            slideId: 'sl_02',
            layout: 'blank',
            free: false,
            hidden: false,
            notes: '',
            blocks: [{ blockId: 'sb_02', type: 'text', content: '正文', slot: 'main' }],
          },
        ],
      },
    });

    const userEdited = await store.applyUserEdit({
      sessionId: 'sess_1',
      artifactId: artifact.id,
      expectedRev: 1,
      mutation: {
        kind: 'slides_block_edit',
        slideId: 'sl_01',
        blockId: 'sb_01',
        patch: { content: '用户手改标题' },
      },
    });

    await store.addComment({
      artifactId: artifact.id,
      expectedRev: userEdited.rev,
      anchor: { kind: 'slide_block', slideId: 'sl_02', blockIds: ['sb_02'] },
      body: '第二页请精简',
    });

    // Agent tries patching without calling artifact_get first -> blocked!
    await expect(
      store.patchSlides({
        artifactId: artifact.id,
        ops: [
          {
            op: 'patchBlock',
            slideId: 'sl_01',
            blockId: 'sb_01',
            patch: { content: 'Agent强行覆盖' },
          },
        ],
      }),
    ).rejects.toBeInstanceOf(UnconsumedHumanEditsError);

    // Agent calls artifact_get to read & ack human edits
    const read = await store.getForAgent(artifact.id, true);
    expect(read.unconsumedHumanChanges).toHaveLength(1);
    expect(read.unconsumedHumanChanges[0]?.currentValue).toBe('用户手改标题');

    // Now Agent patches sl_01 back to something else -> succeeds with W_HUMAN_EDIT_OVERWRITTEN warning,
    // while sl_02 comment remains intact
    const patched = await store.patchSlides({
      artifactId: artifact.id,
      ops: [
        {
          op: 'patchBlock',
          slideId: 'sl_01',
          blockId: 'sb_01',
          patch: { content: 'AI覆写标题' },
        },
      ],
    });
    expect(patched.warnings.some((w) => w.code === 'W_HUMAN_EDIT_OVERWRITTEN')).toBe(true);
    expect(patched.artifact.comments).toHaveLength(1);
    expect(patched.artifact.comments[0]?.orphan).toBe(false);
  });

  it('marks comments on deleted doc blocks as orphan instead of dropping them', async () => {
    const { artifact } = await store.create({
      id: 'doc-orphan',
      sessionId: 'sess_1',
      title: '文档孤儿测试',
      payload: {
        kind: 'document',
        xml: '<doc><p id="blk_keep">保留块</p><p id="blk_del">待删块</p></doc>',
        blocks: [],
      },
    });

    await store.addComment({
      artifactId: artifact.id,
      expectedRev: 1,
      anchor: { kind: 'block', blockId: 'blk_del' },
      body: '这块内容还需要确认',
    });

    await store.getForAgent(artifact.id, true);
    const afterDelete = await store.patchDoc({
      artifactId: artifact.id,
      ops: [{ op: 'delete', blockId: 'blk_del' }],
    });

    expect(afterDelete.artifact.comments).toHaveLength(1);
    expect(afterDelete.artifact.comments[0]?.orphan).toBe(true);
  });

  it('preserves HTML Bench controlState and valid tweakValues across html updates', async () => {
    const { artifact } = await store.create({
      id: 'html-preserve',
      sessionId: 'sess_1',
      title: '调参保留',
      payload: {
        kind: 'html',
        html: '<script type="application/json" data-craft-tweaks>{"version":1,"controls":{"radius":{"type":"range","min":0,"max":24,"default":8}}}</script><input id="speed" type="range"/>',
        controlState: {},
        tweakValues: {},
      },
    });

    const s1 = await store.applyUserEdit({
      sessionId: 'sess_1',
      artifactId: artifact.id,
      expectedRev: 1,
      mutation: { kind: 'html_control_state', controlState: { speed: 42 } },
    });
    await store.applyUserEdit({
      sessionId: 'sess_1',
      artifactId: artifact.id,
      expectedRev: s1.rev,
      mutation: { kind: 'html_tweak_values', tweakValues: { radius: 18 } },
    });

    const updated = await store.updateHtml({
      artifactId: artifact.id,
      html: '<script type="application/json" data-craft-tweaks>{"version":1,"controls":{"radius":{"type":"range","min":0,"max":24,"default":8},"gap":{"type":"number","default":12}}}</script><input id="speed" type="range"/>',
    });

    if (updated.artifact.payload.kind !== 'html') throw new Error('Expected html');
    expect(updated.artifact.payload.controlState.speed).toBe(42);
    expect(updated.artifact.payload.tweakValues.radius).toBe(18);
    expect(updated.artifact.payload.tweakValues.gap).toBe(12);
  });
});
