import React, { useState } from 'react';
import type { UserEditOperation } from '../../shared/protocol.js';
import type {
  Artifact,
  CommentAnchor,
  VerifyPayload,
} from '../../shared/schema.js';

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
      {hasVisualCompare && (
        <div
          style={{
            border: '1px solid rgba(128,128,128,0.24)',
            borderRadius: 10,
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>视觉对照 (Approved vs Built)</strong>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className={`adk-btn ${compareMode === 'side-by-side' ? 'adk-btn-primary' : ''}`}
                onClick={() => setCompareMode('side-by-side')}
              >
                并排对比
              </button>
              <button
                type="button"
                className={`adk-btn ${compareMode === 'slider' ? 'adk-btn-primary' : ''}`}
                onClick={() => setCompareMode('slider')}
              >
                滑块对比
              </button>
            </div>
          </div>

          {compareMode === 'side-by-side' ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <div style={{ fontSize: 11, opacity: 0.7, marginBottom: 4 }}>Approved 设计稿</div>
                <iframe
                  title="Approved"
                  sandbox="allow-scripts"
                  srcDoc={payload.approvedVariantHtml ?? '<p>未提供批准设计稿</p>'}
                  style={{ width: '100%', height: 320, border: '1px solid rgba(128,128,128,0.2)', borderRadius: 8, background: '#fff' }}
                />
              </div>
              <div>
                <div style={{ fontSize: 11, opacity: 0.7, marginBottom: 4 }}>Built 实际构建</div>
                {payload.builtUrlOrHtml?.startsWith('http') ? (
                  <iframe
                    title="Built"
                    src={payload.builtUrlOrHtml}
                    style={{ width: '100%', height: 320, border: '1px solid rgba(128,128,128,0.2)', borderRadius: 8, background: '#fff' }}
                  />
                ) : (
                  <iframe
                    title="Built"
                    sandbox="allow-scripts"
                    srcDoc={payload.builtUrlOrHtml ?? '<p>未提供构建产物</p>'}
                    style={{ width: '100%', height: 320, border: '1px solid rgba(128,128,128,0.2)', borderRadius: 8, background: '#fff' }}
                  />
                )}
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <input
                type="range"
                min={0}
                max={100}
                value={sliderPct}
                onChange={(e) => setSliderPct(Number(e.target.value))}
              />
              <div style={{ position: 'relative', height: 320, borderRadius: 8, overflow: 'hidden', border: '1px solid rgba(128,128,128,0.2)' }}>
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
                    borderRight: '2px solid #3186ff',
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

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong>核查声明清单 ({payload.claims.length})</strong>
        <div style={{ display: 'flex', gap: 6 }}>
          {(['pending', 'pass', 'reject'] as const).map((v) => (
            <button
              key={v}
              type="button"
              className={`adk-btn ${payload.overallVerdict === v ? 'adk-btn-primary' : ''}`}
              onClick={() => void onCommitEdit({ kind: 'verify_overall_verdict', verdict: v })}
            >
              总评: {v.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {payload.claims.map((claim) => {
        const unanchored = unanchoredClaims.has(claim.id);
        return (
          <div key={claim.id} className="adk-verify-claim">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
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

              <div style={{ display: 'flex', gap: 6 }}>
                {(['pass', 'reject', 'waive'] as const).map((verdict) => (
                  <button
                    key={verdict}
                    type="button"
                    className={`adk-btn ${claim.userVerdict === verdict ? 'adk-btn-primary' : ''}`}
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

            <div style={{ fontWeight: 600, fontSize: 13 }}>{claim.claim}</div>
            {claim.resultSummary && (
              <div style={{ fontSize: 12 }}>
                结论摘要：<code>{claim.resultSummary}</code>
              </div>
            )}
            {(claim.from || claim.command) && (
              <div style={{ fontSize: 11, opacity: 0.72 }}>
                {claim.from ? `环境: ${claim.from}` : ''}{' '}
                {claim.command ? `| 命令: ${claim.command}` : ''}
              </div>
            )}
            {claim.rawOutput && (
              <details>
                <summary style={{ cursor: 'pointer', fontSize: 11, opacity: 0.78 }}>
                  查看原始终端输出
                </summary>
                <pre
                  style={{
                    marginTop: 6,
                    padding: 8,
                    borderRadius: 6,
                    background: 'rgba(0,0,0,0.3)',
                    fontSize: 11,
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
          <strong>未验证缺口 (Gaps)</strong>
          {payload.gaps.map((gap) => (
            <div
              key={gap.id}
              style={{
                border: '1px dashed rgba(245,158,11,0.45)',
                borderRadius: 8,
                padding: 10,
                fontSize: 12,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
              }}
            >
              <div>
                <div style={{ fontWeight: 600 }}>{gap.title}</div>
                <div style={{ opacity: 0.8 }}>原因：{gap.why} | 解锁条件：{gap.needs}</div>
              </div>
              <button
                type="button"
                className={`adk-btn ${gap.waived ? 'adk-btn-primary' : ''}`}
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
