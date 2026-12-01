import React, { useEffect, useMemo, useRef, useState } from 'react';
import { parseXmlFragment, type XmlNode } from '../../shared/doc-xml.js';
import type { UserEditOperation } from '../../shared/protocol.js';
import type {
  Artifact,
  CommentAnchor,
  DocRef,
  VerifyPayload,
} from '../../shared/schema.js';
import { serializeVerifyToXml } from '../../shared/verify-xml.js';
import { IconArrowUpRight, IconCheck, IconClose, IconDownload } from './CraftIcons.js';
import { RichInlineXml } from './doc/RichInlineXml.js';

interface VerifyViewProps {
  artifact: Artifact;
  payload: VerifyPayload;
  onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
  onRequestComment: (anchor: CommentAnchor) => void;
  onOpenReferencedArtifact?: (artifactId: string) => void;
}

const VerifyRichDetail: React.FC<{
  xml: string;
  onOpenRef?: (ref: DocRef) => void;
}> = ({ xml, onOpenRef }) => {
  const nodes = useMemo(() => parseXmlFragment(xml), [xml]);
  const ctx = useMemo(() => ({ onOpenRef }), [onOpenRef]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {nodes.map((node, idx) => {
        if (typeof node === 'string') {
          return node.trim() ? <p key={idx} style={{ margin: 0, fontSize: 13 }}>{node}</p> : null;
        }
        if (node.tag === 'table') {
          const rows = node.children
            .filter((c): c is XmlNode => typeof c !== 'string' && c.tag === 'tr')
            .map((tr) =>
              tr.children.filter(
                (c): c is XmlNode => typeof c !== 'string' && (c.tag === 'th' || c.tag === 'td'),
              ),
            )
            .filter((r) => r.length > 0);
          return (
            <div key={idx} className="adk-doc-table-wrap">
              <table className="adk-doc-table">
                <tbody>
                  {rows.map((r, rIdx) => (
                    <tr key={rIdx}>
                      {r.map((cell, cIdx) => {
                        const Tag = cell.tag === 'th' ? 'th' : 'td';
                        return (
                          <Tag key={cIdx}>
                            <RichInlineXml xml={cell.rawInner} ctx={ctx} />
                          </Tag>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return (
          <div key={idx} style={{ fontSize: 13, lineHeight: 1.55, color: 'var(--adk-ink-2)' }}>
            <RichInlineXml xml={node.rawOuter} ctx={ctx} />
          </div>
        );
      })}
    </div>
  );
};

export const VerifyView: React.FC<VerifyViewProps> = ({
  artifact,
  payload,
  onCommitEdit,
  onRequestComment,
  onOpenReferencedArtifact,
}) => {
  const [viewMode, setViewMode] = useState<'report' | 'xml'>('report');
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [compareMode, setCompareMode] = useState<'side-by-side' | 'slider'>('side-by-side');
  const [sliderPct, setSliderPct] = useState(50);
  const currentXml = useMemo(
    () => payload.xml ?? serializeVerifyToXml(payload, artifact.title),
    [payload, artifact.title],
  );
  const [xmlDraft, setXmlDraft] = useState(currentXml);
  useEffect(() => setXmlDraft(currentXml), [currentXml]);
  const xmlInputRef = useRef<HTMLInputElement | null>(null);

  const handleOpenRef = (ref: DocRef) => {
    onOpenReferencedArtifact?.(ref.artifactId);
  };

  const [expandedClaims, setExpandedClaims] = useState<Set<string>>(() => new Set());
  const toggleClaim = (id: string) =>
    setExpandedClaims((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const hasVisualCompare = Boolean(payload.approvedVariantHtml || payload.builtUrlOrHtml);
  const unanchoredClaims = new Set(
    artifact.diagnostics.staticIssues
      .filter((i) => i.code === 'E_VERIFY_UNANCHORED' && i.location)
      .map((i) => i.location!),
  );

  const humanClaims = payload.claims.filter((c) => c.judge === 'human');
  const agentClaims = payload.claims.filter((c) => c.judge === 'agent');
  const waitingCount =
    payload.gaps.filter((g) => !g.waived).length +
    humanClaims.filter((c) => c.userVerdict === 'pending').length;

  return (
    <div className="adk-scroll-area" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ maxWidth: 820, width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            paddingBottom: 10,
            borderBottom: '1px solid var(--adk-border)',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <h2 style={{ margin: 0, fontSize: 21, fontWeight: 700, letterSpacing: '-0.015em' }}>
              {artifact.title}
            </h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 12.5, color: 'var(--adk-muted)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontWeight: 600, color: payload.overallVerdict === 'pass' ? '#16a34a' : payload.overallVerdict === 'reject' ? '#dc2626' : '#d97706' }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'currentColor', display: 'inline-block' }} />
                {payload.overallVerdict === 'pass' ? '已通过' : payload.overallVerdict === 'reject' ? '已驳回' : '未完成'}
              </span>
              <span>·</span>
              <span>{payload.gaps.filter((g) => !g.waived).length} 项未验证</span>
              <span>·</span>
              <span>{humanClaims.length} 项等你</span>
              <span>·</span>
              <span>{agentClaims.length} 项由 agent 核对</span>
              {(payload.refs ?? []).map((r, i) => (
                <button
                  key={i}
                  type="button"
                  className="adk-btn adk-btn-ghost adk-btn-sm"
                  style={{ padding: '0 4px', textDecoration: 'underline', fontSize: 12 }}
                  onClick={() => handleOpenRef(r)}
                >
                  {r.label ?? `${r.artifactId} 在画板看`}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap', position: 'relative' }}>
            <input
              ref={xmlInputRef}
              type="file"
              accept=".xml,text/xml"
              style={{ display: 'none' }}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                const xml = await file.text();
                await onCommitEdit({ kind: 'verify_xml_replace', xml });
              }}
            />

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

            <button
              type="button"
              className={`adk-btn adk-btn-ghost adk-btn-icon adk-btn-sm ${showActionMenu ? 'adk-btn-accent' : ''}`}
              title="导入 / 导出 / 源码"
              onClick={() => setShowActionMenu((v) => !v)}
            >
              ···
            </button>

            {showActionMenu && (
              <div
                className="adk-doc-card"
                style={{
                  position: 'absolute',
                  top: 32,
                  right: 0,
                  zIndex: 45,
                  padding: 4,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2,
                  minWidth: 152,
                }}
              >
                <button
                  type="button"
                  className="adk-btn adk-btn-ghost adk-btn-sm"
                  style={{ justifyContent: 'flex-start' }}
                  onClick={() => {
                    setShowActionMenu(false);
                    setViewMode(viewMode === 'xml' ? 'report' : 'xml');
                  }}
                >
                  {viewMode === 'xml' ? '返回报告视图' : '查看 verify.xml'}
                </button>
                <button
                  type="button"
                  className="adk-btn adk-btn-ghost adk-btn-sm"
                  style={{ justifyContent: 'flex-start' }}
                  onClick={() => {
                    setShowActionMenu(false);
                    xmlInputRef.current?.click();
                  }}
                >
                  导入 verify.xml
                </button>
                <button
                  type="button"
                  className="adk-btn adk-btn-ghost adk-btn-sm"
                  style={{ justifyContent: 'flex-start' }}
                  onClick={() => {
                    setShowActionMenu(false);
                    const blob = new Blob([currentXml], { type: 'application/xml' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `${artifact.title || 'verify'}.xml`;
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(url), 500);
                  }}
                >
                  <IconDownload size={12} />
                  导出 verify.xml
                </button>
              </div>
            )}
          </div>
        </div>

      {viewMode === 'xml' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, color: 'var(--adk-muted)' }}>
              Artideck verify.xml 源码（保存后自动解析 Claim / Table / Gap / Ref）
            </span>
            <button
              type="button"
              className="adk-btn adk-btn-primary adk-btn-sm"
              onClick={async () => {
                await onCommitEdit({ kind: 'verify_xml_replace', xml: xmlDraft });
                setViewMode('report');
              }}
            >
              应用 verify.xml
            </button>
          </div>
          <textarea
            className="adk-notes-textarea"
            value={xmlDraft}
            onChange={(e) => setXmlDraft(e.target.value)}
            style={{
              minHeight: 460,
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
              fontSize: 12.5,
            }}
          />
        </div>
      ) : (
        <>
          {payload.summaryXml && (
            <div className="adk-note-callout">
              <VerifyRichDetail xml={payload.summaryXml} onOpenRef={handleOpenRef} />
            </div>
          )}

          {payload.refs && payload.refs.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: 11.5, color: 'var(--adk-muted)' }}>关联产物：</span>
              {payload.refs.map((r, i) => (
                <button
                  key={i}
                  type="button"
                  className="adk-ref-chip"
                  onClick={() => handleOpenRef(r)}
                >
                  <IconArrowUpRight size={11} />
                  <span>{r.label ?? `${r.targetKind}/${r.artifactId}`}</span>
                  {r.group && <span className="adk-ref-tag">{r.group}</span>}
                </button>
              ))}
            </div>
          )}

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

      {(payload.gaps.length > 0 || humanClaims.length > 0) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--adk-ink-2)' }}>
            等你 <span className="adk-tabular" style={{ color: 'var(--adk-muted)' }}>{waitingCount}</span>
          </div>
          <div
            style={{
              borderRadius: 12,
              border: '1px solid var(--adk-border)',
              background: 'var(--adk-surface)',
              overflow: 'hidden',
            }}
          >
            {payload.gaps.map((gap, idx) => (
              <div
                key={gap.id}
                style={{
                  padding: '14px 16px',
                  borderTop: idx > 0 ? '1px solid var(--adk-border)' : undefined,
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 12,
                }}
              >
                <div style={{ display: 'flex', gap: 10 }}>
                  <span style={{ color: gap.waived ? '#16a34a' : '#d97706', fontWeight: 700, fontSize: 14, marginTop: 1 }}>
                    {gap.waived ? '✓' : '⊖'}
                  </span>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13.5 }}>{gap.title}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--adk-ink-2)', marginTop: 4 }}>{gap.why}</div>
                    <div style={{ fontSize: 12, color: 'var(--adk-muted)', marginTop: 4 }}>
                      <strong>需要：</strong>{gap.needs}
                    </div>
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
                  {gap.waived ? '已豁免' : '豁免'}
                </button>
              </div>
            ))}

            {humanClaims.map((claim, idx) => (
              <div
                key={claim.id}
                style={{
                  padding: '14px 16px',
                  borderTop: payload.gaps.length > 0 || idx > 0 ? '1px solid var(--adk-border)' : undefined,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ fontWeight: 600, fontSize: 13.5 }}>{claim.claim}</div>
                  <div className="adk-seg">
                    {(['pass', 'reject'] as const).map((verdict) => (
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
                        {verdict === 'pass' ? '✓ 通过' : '✕ 打回'}
                      </button>
                    ))}
                  </div>
                </div>
                {claim.askText && (
                  <div style={{ fontSize: 12.5, color: 'var(--adk-ink-2)' }}>{claim.askText}</div>
                )}
                {(claim.from || claim.capturedAt) && (
                  <div style={{ fontSize: 11.5, color: 'var(--adk-muted)' }}>
                    来自 {claim.from ?? 'human review'} {claim.capturedAt ? `· ${claim.capturedAt}` : ''}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {agentClaims.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--adk-ink-2)' }}>
            命令已判定 <span className="adk-tabular" style={{ color: 'var(--adk-muted)' }}>{agentClaims.length}</span>
          </div>
          {agentClaims[0]?.from && (
            <div style={{ fontSize: 12, color: 'var(--adk-muted)' }}>
              {agentClaims[0].from}
            </div>
          )}
          <div
            style={{
              borderRadius: 12,
              border: '1px solid var(--adk-border)',
              background: 'var(--adk-surface)',
              overflow: 'hidden',
            }}
          >
            {agentClaims.map((claim, idx) => {
              const isOpen = expandedClaims.has(claim.id);
              const unanchored = unanchoredClaims.has(claim.id);
              return (
                <div
                  key={claim.id}
                  style={{
                    borderTop: idx > 0 ? '1px solid var(--adk-border)' : undefined,
                  }}
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => toggleClaim(claim.id)}
                    onKeyDown={(e) => e.key === 'Enter' && toggleClaim(claim.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '10px 14px',
                      cursor: 'pointer',
                      fontSize: 13,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <span
                        style={{
                          color:
                            claim.userVerdict === 'reject' || claim.status === 'failed'
                              ? '#dc2626'
                              : claim.status === 'verified'
                                ? '#16a34a'
                                : '#d97706',
                          fontWeight: 700,
                        }}
                      >
                        {claim.userVerdict === 'reject' || claim.status === 'failed'
                          ? '✕'
                          : claim.status === 'verified'
                            ? '✓'
                            : '•'}
                      </span>
                      <span style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {claim.claim}
                      </span>
                      {claim.resultSummary && (
                        <code style={{ fontSize: 11.5, background: 'var(--adk-code-bg)', padding: '1px 6px', borderRadius: 5, flexShrink: 0 }}>
                          {claim.resultSummary}
                        </code>
                      )}
                      {unanchored && (
                        <span className="adk-badge adk-badge-warn">未锚定</span>
                      )}
                    </div>
                    <span style={{ fontSize: 11.5, color: 'var(--adk-muted)', fontFamily: 'ui-monospace, monospace', flexShrink: 0 }}>
                      {claim.outputSrc ?? `${claim.id}.txt`} {isOpen ? '▾' : '▸'}
                    </span>
                  </div>

                  {isOpen && (
                    <div
                      style={{
                        padding: '10px 16px 14px 34px',
                        borderTop: '1px solid var(--adk-border)',
                        background: 'var(--adk-surface-2)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 10,
                      }}
                    >
                      {claim.detailXml && (
                        <VerifyRichDetail xml={claim.detailXml} onOpenRef={handleOpenRef} />
                      )}
                      {claim.rawOutput && (
                        <pre
                          style={{
                            margin: 0,
                            padding: 10,
                            borderRadius: 8,
                            background: 'rgba(22, 163, 74, 0.06)',
                            border: '1px solid rgba(22, 163, 74, 0.2)',
                            fontSize: 11.5,
                            overflowX: 'auto',
                          }}
                        >
                          {claim.rawOutput}
                        </pre>
                      )}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 11.5, color: 'var(--adk-muted)' }}>
                          {claim.from ?? ''} {claim.command ? `· ${claim.command}` : ''}
                        </span>
                        <button
                          type="button"
                          className="adk-btn adk-btn-ghost adk-btn-sm"
                          style={{ color: '#dc2626', fontSize: 12 }}
                          onClick={() => {
                            void onCommitEdit({
                              kind: 'verify_claim_verdict',
                              claimId: claim.id,
                              verdict: claim.userVerdict === 'reject' ? 'pass' : 'reject',
                            });
                            if (claim.userVerdict !== 'reject') {
                              onRequestComment({ kind: 'verify_item', itemId: claim.id });
                            }
                          }}
                        >
                          {claim.userVerdict === 'reject' ? '恢复通过这条检查' : '驳回这条检查'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
        </>
      )}
      </div>
    </div>
  );
};
