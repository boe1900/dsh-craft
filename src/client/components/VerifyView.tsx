import React, { useState } from 'react';
import type { UserEditOperation } from '../../shared/protocol.js';
import type {
  Artifact,
  CommentAnchor,
  VerifyPayload,
} from '../../shared/schema.js';
import { IconCheck, IconClose } from './CraftIcons.js';

interface VerifyViewProps {
  artifact: Artifact;
  payload: VerifyPayload;
  onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
  onRequestComment: (anchor: CommentAnchor) => void;
}

export const VerifyView: React.FC<VerifyViewProps> = ({
  artifact,
  payload,
  onCommitEdit,
  onRequestComment,
}) => {
  const [compareMode, setCompareMode] = useState<'side-by-side' | 'slider'>('side-by-side');
  const [sliderPct, setSliderPct] = useState(50);

  const hasVisualCompare = Boolean(payload.approvedVariantHtml || payload.builtUrlOrHtml);
  const unanchoredClaims = new Set(
    artifact.diagnostics.staticIssues
      .filter((i) => i.code === 'E_VERIFY_UNANCHORED' && i.location)
      .map((i) => i.location!),
  );

  return (
    <div className="adk-scroll-area" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          padding: '10px 14px',
          borderRadius: 11,
          border: '1px solid var(--adk-border)',
          background: 'var(--adk-surface)',
          boxShadow: 'var(--adk-shadow-sm)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <strong style={{ fontSize: 13 }}>核查声明清单</strong>
          <span className="adk-badge adk-tabular">{payload.claims.length} 项</span>
          <span
            className={`adk-badge ${
              payload.overallVerdict === 'pass'
                ? 'adk-badge-ok'
                : payload.overallVerdict === 'reject'
                  ? 'adk-badge-err'
                  : 'adk-badge-warn'
            }`}
          >
            {payload.overallVerdict === 'pass'
              ? '已通过'
              : payload.overallVerdict === 'reject'
                ? '已驳回'
                : '待验收'}
          </span>
        </div>

        <div className="adk-seg">
          {(['pending', 'pass', 'reject'] as const).map((v) => (
            <button
              key={v}
              type="button"
              className="adk-seg-btn"
              data-active={payload.overallVerdict === v}
              onClick={() => void onCommitEdit({ kind: 'verify_overall_verdict', verdict: v })}
            >
              {v === 'pass' && <IconCheck size={12} />}
              {v === 'reject' && <IconClose size={12} />}
              {v === 'pending' ? 'Pending' : v === 'pass' ? 'Pass' : 'Reject'}
            </button>
          ))}
        </div>
      </div>

      {hasVisualCompare && (
        <div
          style={{
            border: '1px solid var(--adk-border)',
            borderRadius: 12,
            background: 'var(--adk-surface)',
            padding: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            boxShadow: 'var(--adk-shadow-sm)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <strong style={{ fontSize: 13 }}>视觉对照 (Approved vs Built)</strong>
            <div className="adk-seg">
              <button
                type="button"
                className="adk-seg-btn"
                data-active={compareMode === 'side-by-side'}
                onClick={() => setCompareMode('side-by-side')}
              >
                并排对比
              </button>
              <button
                type="button"
                className="adk-seg-btn"
                data-active={compareMode === 'slider'}
                onClick={() => setCompareMode('slider')}
              >
                滑块对比
              </button>
            </div>
          </div>

          {compareMode === 'side-by-side' ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12 }}>
              <div
                style={{
                  border: '1px solid var(--adk-border)',
                  borderRadius: 10,
                  overflow: 'hidden',
                  background: '#ffffff',
                }}
              >
                <div
                  style={{
                    padding: '6px 10px',
                    fontSize: 11.5,
                    fontWeight: 600,
                    background: 'var(--adk-surface-2)',
                    color: 'var(--adk-ink-2)',
                    borderBottom: '1px solid var(--adk-border)',
                  }}
                >
                  Approved · 设计基准
                </div>
                <iframe
                  title="Approved"
                  sandbox="allow-scripts"
                  srcDoc={payload.approvedVariantHtml ?? '<p style="font-family:sans-serif;padding:16px;color:#71717a">未提供批准设计稿</p>'}
                  style={{ width: '100%', height: 320, border: 0, display: 'block', background: '#fff' }}
                />
              </div>

              <div
                style={{
                  border: '1px solid var(--adk-border)',
                  borderRadius: 10,
                  overflow: 'hidden',
                  background: '#ffffff',
                }}
              >
                <div
                  style={{
                    padding: '6px 10px',
                    fontSize: 11.5,
                    fontWeight: 600,
                    background: 'var(--adk-surface-2)',
                    color: 'var(--adk-ok)',
                    borderBottom: '1px solid var(--adk-border)',
                  }}
                >
                  Built · 实际构建
                </div>
                {payload.builtUrlOrHtml?.startsWith('http') ? (
                  <iframe
                    title="Built"
                    src={payload.builtUrlOrHtml}
                    style={{ width: '100%', height: 320, border: 0, display: 'block', background: '#fff' }}
                  />
                ) : (
                  <iframe
                    title="Built"
                    sandbox="allow-scripts"
                    srcDoc={payload.builtUrlOrHtml ?? '<p style="font-family:sans-serif;padding:16px;color:#71717a">未提供构建产物</p>'}
                    style={{ width: '100%', height: 320, border: 0, display: 'block', background: '#fff' }}
                  />
                )}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input
                type="range"
                className="adk-slider"
                min={0}
                max={100}
                value={sliderPct}
                onChange={(e) => setSliderPct(Number(e.target.value))}
              />
              <div
                style={{
                  position: 'relative',
                  height: 320,
                  borderRadius: 10,
                  overflow: 'hidden',
                  border: '1px solid var(--adk-border)',
                }}
              >
                <iframe
                  title="Built Layer"
                  sandbox="allow-scripts"
                  srcDoc={payload.builtUrlOrHtml ?? ''}
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0, background: '#fff' }}
                />
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: `${sliderPct}%`,
                    overflow: 'hidden',
                    borderRight: '2px solid var(--adk-accent)',
                  }}
                >
                  <iframe
                    title="Approved Layer"
                    sandbox="allow-scripts"
                    srcDoc={payload.approvedVariantHtml ?? ''}
                    style={{ width: 800, height: '100%', border: 0, background: '#fff' }}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {payload.claims.map((claim) => {
        const unanchored = unanchoredClaims.has(claim.id);
        return (
          <div key={claim.id} className="adk-verify-claim">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span
                  className={`adk-badge ${
                    claim.status === 'verified'
                      ? 'adk-badge-ok'
                      : claim.status === 'failed'
                        ? 'adk-badge-err'
                        : 'adk-badge-warn'
                  }`}
                >
                  {claim.status}
                </span>
                <span className="adk-badge">judge: {claim.judge}</span>
                {claim.humanLockedRejected && (
                  <span className="adk-badge adk-badge-err">人类已驳回 (需人工 Pass 解锁)</span>
                )}
                {unanchored && (
                  <span className="adk-badge adk-badge-warn">标量证据未在日志命中</span>
                )}
              </div>

              <div className="adk-seg">
                {(['pass', 'reject', 'waive'] as const).map((verdict) => (
                  <button
                    key={verdict}
                    type="button"
                    className="adk-seg-btn"
                    data-active={claim.userVerdict === verdict}
                    onClick={() => {
                      void onCommitEdit({
                        kind: 'verify_claim_verdict',
                        claimId: claim.id,
                        verdict,
                      });
                      if (verdict === 'reject') {
                        onRequestComment({ kind: 'verify_item', itemId: claim.id });
                      }
                    }}
                  >
                    {verdict === 'pass' ? 'Pass' : verdict === 'reject' ? 'Reject' : 'Waive'}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ fontWeight: 600, fontSize: 13.5, lineHeight: 1.45 }}>{claim.claim}</div>
            {claim.resultSummary && (
              <div style={{ fontSize: 12, color: 'var(--adk-ink-2)' }}>
                结论摘要：<code style={{ background: 'var(--adk-code-bg)', padding: '2px 6px', borderRadius: 5 }}>{claim.resultSummary}</code>
              </div>
            )}
            {(claim.from || claim.command) && (
              <div style={{ fontSize: 11.5, color: 'var(--adk-muted)' }}>
                {claim.from ? `环境: ${claim.from}` : ''}{' '}
                {claim.command ? `| 命令: ${claim.command}` : ''}
              </div>
            )}
            {claim.rawOutput && (
              <details>
                <summary style={{ cursor: 'pointer', fontSize: 11.5, color: 'var(--adk-muted)' }}>
                  查看原始终端输出
                </summary>
                <pre
                  style={{
                    marginTop: 8,
                    padding: 10,
                    borderRadius: 8,
                    background: 'var(--adk-code-bg)',
                    border: '1px solid var(--adk-border)',
                    fontSize: 11.5,
                    overflowX: 'auto',
                  }}
                >
                  {claim.rawOutput}
                </pre>
              </details>
            )}
          </div>
        );
      })}

      {payload.gaps.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <strong style={{ fontSize: 13 }}>未验证缺口 (Gaps)</strong>
          {payload.gaps.map((gap) => (
            <div
              key={gap.id}
              className="adk-note-callout"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>{gap.title}</div>
                <div style={{ fontSize: 12, opacity: 0.85, marginTop: 2 }}>
                  原因：{gap.why} · 解锁条件：{gap.needs}
                </div>
              </div>
              <button
                type="button"
                className={`adk-btn adk-btn-sm ${gap.waived ? 'adk-btn-primary' : ''}`}
                onClick={() =>
                  void onCommitEdit({
                    kind: 'verify_gap_waive',
                    gapId: gap.id,
                    waived: !gap.waived,
                  })
                }
              >
                {gap.waived ? '已豁免 (Waived)' : '豁免 (Waive)'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
