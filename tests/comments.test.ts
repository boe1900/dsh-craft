import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from '@rstest/core';
import { buildFeedbackNoticeText } from '../src/host/feedback.js';
import { CommentAnchorSchema } from '../src/shared/schema.js';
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
  it('round-trips native Artideck document threads and preserves their metadata', async () => {
    const dir = path.join(tmpDir, '.dsh-artifacts', 'document', 'native-doc');
    await fs.mkdir(dir, { recursive: true });
    const xml = '<doc><h1 id="heading">Native document</h1><p id="_p">Text</p><mermaid id="m">graph LR; A --> B</mermaid></doc>';
    const at = '2026-12-02T11:00:00.000Z';
    const message = { id: 'original', author: 'human', name: 'Reader', text: 'Fix text', at, draft: true };
    const anchor = { blockId: '_p', quote: 'Text', textRanges: [{ blockId: '_p', quote: 'Text', start: 0 }] };
    const raw = { version: 1, threads: [
      { id: 'text', anchor, status: 'open', statusAt: at, statusBy: 'human', messages: [message] },
      { id: 'deleted', anchor, status: 'open', messages: [{ ...message, id: 'deleted-note', deleted: true }] },
      { id: 'round', anchor: { blockId: '*', quote: '', submit: true }, status: 'open', messages: [message] },
      { id: 'edge', anchor: { blockId: 'm', quote: '', diagram: { kind: 'edge', from: 'A', to: 'B', index: 0 } },
        status: 'open', messages: [{ ...message, id: 'edge-note' }] },
    ] };
    await fs.writeFile(path.join(dir, 'doc.xml'), xml);
    await fs.writeFile(path.join(dir, 'comments.json'), JSON.stringify(raw));

    const loaded = await store.require('native-doc');
    expect(loaded.title).toBe('Native document');
    expect(loaded.comments.map((comment) => comment.id)).toEqual(['text', 'edge']);
    expect(loaded.comments[0]?.anchor).toMatchObject({ ...anchor, kind: 'block', textOffset: 0 });
    expect(loaded.comments[1]?.anchor).toMatchObject({ blockId: 'm', diagram: { kind: 'edge', from: 'A', to: 'B', index: 0 } });
    const seen = await store.getForAgent(loaded.id);
    const resolved = await store.resolveComments({ artifactId: loaded.id, snapshotRev: seen.snapshotRev,
      resolutions: [{ commentId: 'text', reply: 'Updated.' }] });
    const file = JSON.parse(await fs.readFile(path.join(dir, 'comments.json'), 'utf8'));
    expect(file.threads[0]).toMatchObject({ id: 'text', anchor, status: 'resolved', statusBy: 'agent', messages: [
      message, expect.objectContaining({ author: 'agent', text: 'Updated.' }),
    ] });
    expect(file.threads[0]).not.toHaveProperty('body');
    expect(file.threads[1]).toEqual(raw.threads[1]);
    expect(file.threads[2]).toEqual(raw.threads[2]);
    await store.deleteComment({ artifactId: loaded.id, expectedRev: resolved.rev, commentId: 'text' });
    const reopened = new ArtifactStore(tmpDir);
    expect((await reopened.require(loaded.id)).comments.map((comment) => comment.id)).toEqual(['edge']);
    const afterDelete = JSON.parse(await fs.readFile(path.join(dir, 'comments.json'), 'utf8'));
    expect(afterDelete.threads).toEqual(file.threads.slice(1));
    expect(await fs.readFile(path.join(dir, 'doc.xml'), 'utf8')).toBe(xml);
  });

  it('round-trips native HTML, whiteboard and slide threads without losing the artifact files', async () => {
    const cases = [
      {
        kind: 'html', file: 'index.html', source: '<title>Native page</title><h1 id="hero">Hero</h1>',
        native: { kind: 'element', route: '/', selector: '#hero', viewport: { w: 900, h: 600 },
          rect: { x: 0, y: 20, w: 90, h: 30 }, tag: 'h1', text: 'Hero', crop: 'marks/original.jpg' },
        decoded: { kind: 'element', selector: '#hero' },
        added: { kind: 'html_page', route: '/', viewport: { w: 900, h: 600 } },
        written: { kind: 'page', route: '/', viewport: { w: 900, h: 600 } },
      },
      {
        kind: 'whiteboard', file: 'scene.excalidraw', source: '{"type":"excalidraw","version":2,"elements":[{"id":"main-element"}]}',
        native: { page: 'p-secondary', x: 4, y: 5 },
        decoded: { kind: 'whiteboard_node', pageId: 'p-secondary', x: 4, y: 5 },
        added: { kind: 'whiteboard_node', pageId: 'main', elementId: 'main-element', x: 1, y: 2, revs: { 'main-element': 1 } },
        written: { x: 1, y: 2, elements: ['main-element'], revs: { 'main-element': 1 } },
      },
      {
        kind: 'slides', file: 'deck.xml', source: '<deck title="Native deck"><slide id="cover" layout="cover"><h1>Hi</h1></slide></deck>',
        native: { slide: 'cover' },
        decoded: { kind: 'slide_block', slideId: 'cover' },
        added: { kind: 'slide_block', slideId: 'cover', blockIds: [] },
        written: { slide: 'cover' },
      },
    ] as const;
    for (const fixture of cases) {
      const id = 'native-' + fixture.kind;
      const dir = path.join(tmpDir, '.dsh-artifacts', fixture.kind, id);
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(path.join(dir, fixture.file), fixture.source);
      if (fixture.kind === 'whiteboard') {
        await fs.writeFile(path.join(dir, 'pages.json'), JSON.stringify({
          pages: [{ id: 'main', name: 'Main' }, { id: 'p-secondary', name: 'Empty' }],
        }));
      }
      const original = {
        id: 'native-thread', anchor: fixture.native, status: 'open',
        messages: [{ id: 'native-message', text: 'Original note', author: 'agent', at: '2026-12-02T11:00:00.000Z' }],
      };
      const commentFile = path.join(dir, 'comments.json');
      await fs.writeFile(commentFile, JSON.stringify({ version: 1, threads: [original] }));
      const loaded = await store.require(id);
      expect(loaded.comments[0]?.anchor).toMatchObject(fixture.decoded);
      let rev = loaded.rev;
      if (loaded.payload.kind === 'whiteboard') {
        expect(loaded.payload.pages[1]?.scene.elements).toEqual([]);
        const selected = await store.applyUserEdit({ sessionId: loaded.sessionId, artifactId: id, expectedRev: rev,
          mutation: { kind: 'whiteboard_select_page', pageId: 'p-secondary' } });
        rev = selected.rev;
        const pages = JSON.parse(await fs.readFile(path.join(dir, 'pages.json'), 'utf8'));
        expect(pages.activePageId).toBeUndefined();
      }
      await store.addComment({ artifactId: id, expectedRev: rev, anchor: CommentAnchorSchema.parse(fixture.added), body: 'New comment' });
      const { threads } = JSON.parse(await fs.readFile(commentFile, 'utf8'));
      expect(threads[0]).toMatchObject(original);
      expect(threads[1]).toMatchObject({ anchor: fixture.written, messages: [{ text: 'New comment', author: 'human' }] });
      expect(threads[1].anchor).toEqual(fixture.written);
      const written = await fs.readFile(path.join(dir, fixture.file), 'utf8');
      if (fixture.kind === 'whiteboard') expect(JSON.parse(written)).toEqual(JSON.parse(fixture.source));
      else expect(written).toBe(fixture.source);
    }
  });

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
    expect(reordered.comments[0]?.anchor).toEqual({
      ...anchor, diagram: { kind: 'node', id: 'Edge' },
    });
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
