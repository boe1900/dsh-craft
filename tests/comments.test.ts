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

describe('Comment Unread Guard, Verify Reject lock, and feedback formatting', () => {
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

  it('persists diagram anchors by block ID through a document reorder', async () => {
    const { artifact } = await store.create({
      id: 'diagram-doc', sessionId: 'sess_1', title: 'Diagram',
      payload: { kind: 'document', xml: '<doc><h2 id="h1">Title</h2><mermaid id="m1">sequenceDiagram</mermaid></doc>', blocks: [] },
    });
    const anchor = { kind: 'block', blockId: 'm1', quote: '边缘探针',
      target: { kind: 'mermaid', elementId: 'participant:Edge' } } as const;
    const commented = await store.addComment({
      artifactId: artifact.id, expectedRev: artifact.rev, anchor, body: '核对参与者',
    });
    const reordered = await store.applyUserEdit({
      artifactId: artifact.id, sessionId: 'sess_1', expectedRev: commented.rev,
      mutation: { kind: 'doc_xml_replace', xml: '<doc><mermaid id="m1">sequenceDiagram</mermaid><h2 id="h1">Title</h2></doc>' },
    });
    expect(reordered.comments[0]?.anchor).toEqual(anchor);
    expect(reordered.pendingHumanChanges.find((item) => item.field === 'order')?.currentValue).toEqual(['m1', 'h1']);
    expect(buildFeedbackNoticeText(reordered)).toContain('Mermaid element participant:Edge');
  });

  it('keeps Verify claim rejected until human passes it and blocks comment resolve', async () => {
    const { artifact } = await store.create({
      id: 'ver-reject',
      sessionId: 'sess_1',
      title: 'Verify 锁定测试',
      payload: {
        kind: 'verify',
        linkedArtifactIds: [],
        claims: [
          {
            id: 'cl_api',
            judge: 'agent',
            claim: 'API 返回 200',
            copiedScalars: ['200 OK'],
            from: 'local',
            status: 'verified',
            rawOutput: 'HTTP/1.1 200 OK',
            userVerdict: 'pending',
            humanLockedRejected: false,
          },
        ],
        gaps: [],
        overallVerdict: 'pending',
      },
    });

    const rejected = await store.applyUserEdit({
      sessionId: 'sess_1',
      artifactId: artifact.id,
      expectedRev: 1,
      mutation: { kind: 'verify_claim_verdict', claimId: 'cl_api', verdict: 'reject' },
    });
    const commented = await store.addComment({
      artifactId: artifact.id,
      expectedRev: rejected.rev,
      anchor: { kind: 'verify_item', itemId: 'cl_api' },
      body: '实际返回 body 为空',
    });
    const commentId = commented.comments[0]!.id;

    const read = await store.getForAgent(artifact.id, true);
    // Agent updates claim rawOutput, but humanLockedRejected must remain true
    const patched = await store.patchVerify({
      artifactId: artifact.id,
      upsertClaims: [
        {
          id: 'cl_api',
          judge: 'agent',
          claim: 'API 返回 200',
          copiedScalars: ['200 OK'],
          from: 'local',
          status: 'verified',
          rawOutput: 'HTTP/1.1 200 OK {"ok":true}',
          userVerdict: 'pass',
          humanLockedRejected: false,
        },
      ],
    });
    if (patched.artifact.payload.kind !== 'verify') throw new Error('Expected verify');
    expect(patched.artifact.payload.claims[0]?.humanLockedRejected).toBe(true);
    expect(patched.artifact.payload.claims[0]?.userVerdict).toBe('reject');

    // Agent still cannot resolve comment while claim is human-rejected
    await expect(
      store.resolveComments({
        artifactId: artifact.id,
        snapshotRev: read.snapshotRev,
        resolutions: [{ commentId, reply: '已修复' }],
      }),
    ).rejects.toBeInstanceOf(UnreadCommentError);

    const notice = buildFeedbackNoticeText(patched.artifact);
    expect(notice).toContain('[Craft 反馈]');
    expect(notice).toContain('cl_api');
  });
});
