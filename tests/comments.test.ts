import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from '@rstest/core';
import { buildFeedbackNoticeText } from '../src/host/feedback.js';
import { ArtifactStore, UnreadCommentError } from '../src/host/store.js';

let tmpDir: string;
let store: ArtifactStore;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-craft-comments-'));
  store = new ArtifactStore(tmpDir);
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('Comment Unread Guard and feedback formatting', () => {
  it('refuses resolving a comment with unread human follow-ups', async () => {
    const { artifact } = await store.create({
      id: 'slides-unread',
      sessionId: 'sess_1',
      title: '批注防误关',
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
            blocks: [{ blockId: 'sb_01', type: 'title', content: '封面', slot: 'main' }],
          },
        ],
      },
    });

    const commented = await store.addComment({
      artifactId: artifact.id,
      expectedRev: 1,
      anchor: { kind: 'slide_block', slideId: 'sl_01', blockIds: ['sb_01'] },
      body: '改一下标题字体',
    });
    const commentId = commented.comments[0]!.id;

    // Attempting to resolve without reading first must fail with E_REJECT_OPEN
    await expect(
      store.resolveComments({
        artifactId: artifact.id,
        resolutions: [{ commentId, reply: '已改' }],
      }),
    ).rejects.toBeInstanceOf(UnreadCommentError);

    // After reading with artifact_get, resolve succeeds
    const read = await store.getForAgent(artifact.id, true);
    const resolved = await store.resolveComments({
      artifactId: artifact.id,
      snapshotRev: read.snapshotRev,
      resolutions: [{ commentId, reply: '已加粗字体' }],
    });
    expect(resolved.comments[0]?.status).toBe('resolved');
    expect(resolved.comments[0]?.waitingOn).toBe('human');
  });

  it('formats feedback notice with pending document asks and open comments', async () => {
    const { artifact } = await store.create({
      id: 'doc-feedback',
      sessionId: 'sess_1',
      title: '方案评审文档',
      payload: {
        kind: 'document',
        blocks: [
          {
            blockId: 'blk_q',
            type: 'question',
            markdown: '缓存方案选型',
            asks: [
              {
                askId: 'ask_cache',
                prompt: '使用哪种缓存？',
                options: [{ value: 'redis', label: 'Redis' }],
                submitted: false,
              },
            ],
          },
        ],
      },
    });

    const edited = await store.applyUserEdit({
      sessionId: 'sess_1',
      artifactId: artifact.id,
      expectedRev: 1,
      mutation: { kind: 'doc_ask_select', blockId: 'blk_q', askId: 'ask_cache', chosenValue: 'redis' },
    });
    const commented = await store.addComment({
      artifactId: artifact.id,
      expectedRev: edited.rev,
      anchor: { kind: 'block', blockId: 'blk_q' },
      body: '补充 Redis TTL 说明',
    });

    const notice = buildFeedbackNoticeText(commented);
    expect(notice).toContain('[Craft 反馈]');
    expect(notice).toContain('方案评审文档');
    expect(notice).toContain('redis');
    expect(notice).toContain('补充 Redis TTL 说明');
  });
});
