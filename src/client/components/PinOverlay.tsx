import React, { useState } from 'react';
import type { CommentAnchor, CommentPin } from '../../shared/schema.js';

interface PinOverlayProps {
  comments: CommentPin[];
  pendingAnchor: CommentAnchor | null;
  onCancelPending: () => void;
  onCreateComment: (anchor: CommentAnchor, body: string) => Promise<void>;
  onReplyComment: (commentId: string, body: string) => Promise<void>;
}

function describeAnchor(anchor: CommentAnchor): string {
  switch (anchor.kind) {
    case 'slide_block':
      return anchor.blockIds.length > 0
        ? `幻灯片 ${anchor.slideId} · 块 [${anchor.blockIds.join(', ')}]`
        : `幻灯片 ${anchor.slideId}`;
    case 'element':
      return `方案 ${anchor.variantId} · ${anchor.selector}`;
    case 'block':
      return `文档块 ${anchor.blockId}`;
    case 'verify_item':
      return `验收项 ${anchor.itemId}`;
  }
}

export const PinOverlay: React.FC<PinOverlayProps> = ({
  comments,
  pendingAnchor,
  onCancelPending,
  onCreateComment,
  onReplyComment,
}) => {
  const [filter, setFilter] = useState<'all' | 'open' | 'agent' | 'resolved'>('all');
  const [draftBody, setDraftBody] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const visible = comments.filter((c) => {
    if (filter === 'open') return c.status === 'open';
    if (filter === 'agent') return c.status === 'open' && c.waitingOn === 'agent';
    if (filter === 'resolved') return c.status === 'resolved';
    return true;
  });

  const handleSubmitNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingAnchor || !draftBody.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onCreateComment(pendingAnchor, draftBody.trim());
      setDraftBody('');
      onCancelPending();
    } finally {
      setSubmitting(false);
    }
  };

  const handleReply = async (commentId: string) => {
    const body = (replyDrafts[commentId] ?? '').trim();
    if (!body || submitting) return;
    setSubmitting(true);
    try {
      await onReplyComment(commentId, body);
      setReplyDrafts((prev) => ({ ...prev, [commentId]: '' }));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <div
        style={{
          padding: '8px 12px',
          borderBottom: '1px solid rgba(128,128,128,0.16)',
          display: 'flex',
          gap: 6,
          flexWrap: 'wrap',
        }}
      >
        {(
          [
            ['all', `全部 (${comments.length})`],
            ['open', `未解决 (${comments.filter((c) => c.status === 'open').length})`],
            ['agent', '待 Agent'],
            ['resolved', '已解决'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`adk-btn ${filter === key ? 'adk-btn-primary' : ''}`}
            style={{ padding: '3px 8px', fontSize: 11 }}
            onClick={() => setFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {pendingAnchor && (
        <form
          onSubmit={handleSubmitNew}
          style={{
            margin: 10,
            padding: 10,
            borderRadius: 8,
            border: '1px solid #3186ff',
            background: 'rgba(49,134,255,0.08)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 600 }}>
            新建批注 · {describeAnchor(pendingAnchor)}
          </div>
          <textarea
            className="adk-notes-textarea"
            placeholder="输入修改意见，点击确认后可随整体反馈一并提交给 Agent..."
            value={draftBody}
            onChange={(e) => setDraftBody(e.target.value)}
            autoFocus
          />
          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
            <button type="button" className="adk-btn" onClick={onCancelPending}>
              取消
            </button>
            <button
              type="submit"
              className="adk-btn adk-btn-primary"
              disabled={submitting || !draftBody.trim()}
            >
              添加批注
            </button>
          </div>
        </form>
      )}

      <div style={{ flex: 1, overflowY: 'auto', padding: 10, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {visible.length === 0 ? (
          <div style={{ opacity: 0.6, fontSize: 12, padding: 12, textAlign: 'center' }}>
            暂无符合条件的批注。开启“批注模式”点击画布元素即可添加定点批注。
          </div>
        ) : (
          visible.map((c) => (
            <div
              key={c.id}
              style={{
                border: '1px solid rgba(128,128,128,0.24)',
                borderRadius: 8,
                padding: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                background: c.status === 'resolved' ? 'rgba(128,128,128,0.03)' : 'rgba(128,128,128,0.08)',
                opacity: c.status === 'resolved' ? 0.72 : 1,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span style={{ fontSize: 11, opacity: 0.75 }}>{describeAnchor(c.anchor)}</span>
                <div style={{ display: 'flex', gap: 4 }}>
                  {c.orphan && <span className="adk-badge adk-badge-warn">孤儿锚点</span>}
                  {c.status === 'resolved' ? (
                    <span className="adk-badge adk-badge-ok">已解决</span>
                  ) : (
                    <span className={`adk-badge ${c.waitingOn === 'agent' ? '' : 'adk-badge-warn'}`}>
                      {c.waitingOn === 'agent' ? '等待 Agent' : '等待你确认'}
                    </span>
                  )}
                </div>
              </div>
              <div style={{ fontSize: 12, lineHeight: 1.45, whiteSpace: 'pre-wrap' }}>{c.body}</div>

              {c.replies.map((r) => (
                <div
                  key={r.id}
                  style={{
                    fontSize: 12,
                    padding: '6px 8px',
                    borderRadius: 6,
                    background:
                      r.author === 'agent' ? 'rgba(49,134,255,0.12)' : 'rgba(128,128,128,0.12)',
                  }}
                >
                  <div style={{ fontSize: 10, opacity: 0.7, marginBottom: 2 }}>
                    {r.author === 'agent' ? 'Agent 回复' : '你'}
                  </div>
                  <div style={{ whiteSpace: 'pre-wrap' }}>{r.body}</div>
                </div>
              ))}

              <div style={{ display: 'flex', gap: 6, marginTop: 2 }}>
                <input
                  type="text"
                  placeholder="继续追问或补充..."
                  value={replyDrafts[c.id] ?? ''}
                  onChange={(e) => setReplyDrafts((p) => ({ ...p, [c.id]: e.target.value }))}
                  style={{
                    flex: 1,
                    fontSize: 11,
                    padding: '4px 8px',
                    borderRadius: 6,
                    border: '1px solid rgba(128,128,128,0.3)',
                    background: 'transparent',
                    color: 'inherit',
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleReply(c.id);
                    }
                  }}
                />
                <button
                  type="button"
                  className="adk-btn"
                  style={{ padding: '4px 8px', fontSize: 11 }}
                  disabled={submitting || !(replyDrafts[c.id] ?? '').trim()}
                  onClick={() => void handleReply(c.id)}
                >
                  回复
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
