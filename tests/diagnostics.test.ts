import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from '@rstest/core';
import { ArtifactStore } from '../src/host/store.js';

let tmpDir: string;
let store: ArtifactStore;

beforeEach(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-artideck-diag-'));
  store = new ArtifactStore(tmpDir);
});

afterEach(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('Dual-stage static and browser runtime diagnostics', () => {
  it('downgrades Verify claim to unverified when copiedScalars are missing from rawOutput', async () => {
    const { artifact, warnings } = await store.create({
      id: 'ver-hallucinate',
      sessionId: 'sess_1',
      title: '反幻觉核查',
      payload: {
        kind: 'verify',
        linkedArtifactIds: [],
        claims: [
          {
            id: 'c_fake',
            judge: 'agent',
            claim: '全部 999 个用例通过',
            copiedScalars: ['999 passed'],
            from: 'local',
            status: 'verified',
            rawOutput: 'Tests: 12 passed, 1 failed',
            userVerdict: 'pending',
            humanLockedRejected: false,
          },
        ],
        gaps: [],
        overallVerdict: 'pending',
      },
    });

    if (artifact.payload.kind !== 'verify') throw new Error('Expected verify');
    expect(artifact.payload.claims[0]?.status).toBe('unverified');
    expect(warnings.some((w) => w.code === 'E_VERIFY_UNANCHORED')).toBe(true);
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
