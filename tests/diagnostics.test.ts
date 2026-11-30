import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from '@rstest/core';
import { ArtifactStore } from '../src/host/store.js';

let tmpDir: string;
let store: ArtifactStore;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-craft-diag-'));
  store = new ArtifactStore(tmpDir);
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('Dual-stage static and browser runtime diagnostics', () => {
  it('flags broken cross-artifact reference in Document refs', async () => {
    const { warnings } = await store.create({
      id: 'doc-broken-ref',
      sessionId: 'sess_1',
      title: '引用检查',
      payload: {
        kind: 'document',
        blocks: [
          {
            blockId: 'blk_ref',
            type: 'paragraph',
            markdown: '参考不存在的幻灯片',
            refs: [{ targetKind: 'slides', artifactId: 'missing-deck', subId: 'sl_99' }],
          },
        ],
      },
    });

    expect(warnings.some((w) => w.code === 'W_BROKEN_REF')).toBe(true);
  });

  it('records browser runtime slide overflow and ignores stale rev diagnostics', async () => {
    const { artifact } = await store.create({
      id: 'slides-overflow',
      sessionId: 'sess_1',
      title: '溢出检测',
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
            layout: 'blank',
            free: false,
            hidden: false,
            notes: '',
            blocks: [{ blockId: 'sb_01', type: 'text', content: '长文本', slot: 'main' }],
          },
        ],
      },
    });

    const reported = await store.reportRuntimeDiagnostics({
      sessionId: 'sess_1',
      artifactId: artifact.id,
      rev: 1,
      issues: [
        {
          code: 'W_SLIDE_OVERFLOW',
          severity: 'warning',
          source: 'browser',
          location: 'sl_01',
          message: 'Overflow 1280x920',
        },
      ],
    });
    expect(reported.diagnostics.browserCheckedRev).toBe(1);
    expect(reported.diagnostics.runtimeIssues).toHaveLength(1);

    // Advance rev via user edit
    const next = await store.applyUserEdit({
      sessionId: 'sess_1',
      artifactId: artifact.id,
      expectedRev: 1,
      mutation: { kind: 'slides_edit', slideId: 'sl_01', patch: { notes: '已修改' } },
    });
    expect(next.rev).toBe(2);

    // Stale report for rev 1 must be ignored
    const afterStale = await store.reportRuntimeDiagnostics({
      sessionId: 'sess_1',
      artifactId: artifact.id,
      rev: 1,
      issues: [],
    });
    expect(afterStale.diagnostics.browserCheckedRev).toBe(1);
    expect(afterStale.diagnostics.runtimeIssues).toHaveLength(1);
  });
});
