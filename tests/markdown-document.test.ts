import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from '@rstest/core';
import { ArtifactStore } from '../src/host/store.js';

let tmpDir: string;
let store: ArtifactStore;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-craft-markdown-'));
  store = new ArtifactStore(tmpDir);
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('Markdown Document storage', () => {
  it('stores the Markdown payload as document.md and reloads it', async () => {
    const created = await store.create({
      id: 'markdown-doc',
      sessionId: 'session',
      title: 'Markdown Doc',
      payload: { kind: 'document', markdown: '# Hello\n\nThis is Markdown.' },
    });
    expect(created.artifact.payload).toEqual({ kind: 'document', markdown: '# Hello\n\nThis is Markdown.' });
    expect(await fs.readFile(path.join(tmpDir, '.dsh-artifacts', 'document', 'markdown-doc', 'document.md'), 'utf8'))
      .toBe('# Hello\n\nThis is Markdown.');
    const reloaded = await new ArtifactStore(tmpDir).require('markdown-doc');
    expect(reloaded.payload).toEqual(created.artifact.payload);
  });

  it('replaces the complete Markdown source with optimistic locking', async () => {
    const { artifact } = await store.create({
      id: 'replace-doc',
      sessionId: 'session',
      title: 'Replace Doc',
      payload: { kind: 'document', markdown: '# Draft' },
    });
    const updated = await store.patchDoc({
      artifactId: artifact.id,
      markdown: '# Published\n\n```mermaid\nflowchart LR\n  A --> B\n```',
      snapshotRev: artifact.rev,
    });
    expect(updated.artifact.rev).toBe(2);
    expect(updated.artifact.payload).toEqual({
      kind: 'document',
      markdown: '# Published\n\n```mermaid\nflowchart LR\n  A --> B\n```',
    });
    await expect(store.patchDoc({ artifactId: artifact.id, markdown: '# stale', snapshotRev: artifact.rev }))
      .rejects.toThrow('changed');
  });

  it('allows clearing the Markdown source explicitly', async () => {
    const { artifact } = await store.create({
      id: 'empty-doc',
      sessionId: 'session',
      title: 'Empty Doc',
      payload: { kind: 'document', markdown: '# Initial' },
    });
    const updated = await store.patchDoc({
      artifactId: artifact.id,
      markdown: '',
      snapshotRev: artifact.rev,
    });
    expect(updated.artifact.payload).toEqual({ kind: 'document', markdown: '' });
  });

  it('keeps Markdown documents comment-free', async () => {
    const { artifact } = await store.create({
      id: 'comment-free-doc',
      sessionId: 'session',
      title: 'Comment-free Doc',
      payload: { kind: 'document', markdown: '# Read only' },
    });

    await expect(store.addComment({
      artifactId: artifact.id,
      expectedRev: artifact.rev,
      anchor: { kind: 'html_page', route: '/', viewport: { w: 1, h: 1 } },
      body: 'This should be rejected',
    })).rejects.toThrow('do not support comments');
  });
});
