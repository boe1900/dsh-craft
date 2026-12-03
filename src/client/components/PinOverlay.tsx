import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CommentAnchor, CommentPin } from '../../shared/schema.js';
import { IconCheck } from './CraftIcons.js';

interface PinOverlayProps {
  comments: CommentPin[];
  pendingAnchor: CommentAnchor | null;
  onCancelPending: () => void;
  focusedCommentId?: string;
  revealComment?: { id: string };
  onShowAllComments?: () => void;
  onLocateComment?: (comment: CommentPin) => void;
  onCreateComment: (anchor: CommentAnchor, body: string) => Promise<boolean>;
  onReplyComment: (commentId: string, body: string) => Promise<boolean>;
  onDeleteComment: (commentId: string) => Promise<boolean>;
}

function describeAnchor(anchor: CommentAnchor): string {
  switch (anchor.kind) {
    case 'slide_block':
      return anchor.blockIds.length > 0
        ? `幻灯片 ${anchor.slideId} · 块 [${anchor.blockIds.join(', ')}]`
        : `幻灯片 ${anchor.slideId}`;
    case 'element':
      return anchor.html ? anchor.quote || anchor.selector : `${anchor.variantId} · ${anchor.selector}`;
    case 'html_page':
      return '整页';
    case 'block':
      return anchor.quote ? `“${anchor.quote}”` : `块 #${anchor.blockId}`;
    case 'whiteboard_node':
      return anchor.elementId
        ? `白板 ${anchor.pageId} · ${anchor.elementId}`
        : `白板 ${anchor.pageId}`;
    case 'verify_item':
      return `验收项 ${anchor.itemId}`;
  }
}

export const PinOverlay: React.FC<PinOverlayProps> = ({
  comments,
  pendingAnchor,
  onCancelPending,
  focusedCommentId,
  revealComment,
  onShowAllComments,
  onLocateComment,
  onCreateComment,
  onReplyComment,
  onDeleteComment,
}) => {
  const [filter, setFilter] = useState<'all' | 'open' | 'agent' | 'resolved'>('all');
  const [draftBody, setDraftBody] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string>();
  const listRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || !revealComment) return;
    const card = list.querySelector(`[data-comment-card="${CSS.escape(revealComment.id)}"]`);
    if (!card) return;
    const rect = card.getBoundingClientRect();
    list.scrollTop += rect.top - list.getBoundingClientRect().top + (rect.height - list.clientHeight) / 2;
  }, [revealComment]);

  useEffect(() => {
    setDraftBody('');
    setSaveFailed(false);
  }, [pendingAnchor]);

  const visible = comments
    .filter((c) => {
      if (onShowAllComments) return true;
      if (c.id === focusedCommentId) return true;
      if (filter === 'open') return c.status === 'open';
      if (filter === 'agent') return c.status === 'open' && c.waitingOn === 'agent';
      if (filter === 'resolved') return c.status === 'resolved';
      return true;
    })
    .sort((a, b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0));

  const handleSubmitNew = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingAnchor || !draftBody.trim() || submitting) return;
    setSubmitting(true);
    setSaveFailed(false);
    try {
      if (!await onCreateComment(pendingAnchor, draftBody.trim())) {
        setSaveFailed(true);
        return;
      }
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
    setSaveFailed(false);
    try {
      if (!await onReplyComment(commentId, body)) {
        setSaveFailed(true);
        return;
      }
      setReplyDrafts((prev) => ({ ...prev, [commentId]: '' }));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (commentId: string) => {
    if (submitting) return;
    setSubmitting(true);
    setSaveFailed(false);
    try {
      if (await onDeleteComment(commentId)) setConfirmDeleteId(undefined);
      else setSaveFailed(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      {saveFailed && <div role="alert" style={{ color: 'var(--adk-err)', padding: '8px 12px' }}>批注操作失败，请重试。</div>}
      <div
        style={{
          padding: '9px 12px',
          borderBottom: '1px solid var(--adk-border)',
          display: 'flex',
          gap: 4,
          flexWrap: 'wrap',
        }}
      >
        {onShowAllComments ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: 6, fontSize: 12 }}>
            <span>此处 {comments.length} 条批注</span>
            <button type="button" className="adk-btn adk-btn-ghost adk-btn-sm" onClick={onShowAllComments}>查看全文批注</button>
          </div>
        ) : <div className="adk-seg" style={{ width: '100%', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          {(
            [
              ['all', `全部 ${comments.length}`],
              ['open', `未解决 ${comments.filter((c) => c.status === 'open').length}`],
              ['agent', '待 Agent'],
              ['resolved', '已解决'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className="adk-seg-btn"
              data-active={filter === key}
              style={{ flex: 1, justifyContent: 'center', fontSize: 11, padding: '0 5px' }}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>}
      </div>

      {pendingAnchor && (
        <form
          onSubmit={handleSubmitNew}
          style={{
            margin: 12,
            padding: 11,
            borderRadius: 10,
            border: '1.5px solid var(--adk-accent)',
            background: 'var(--adk-accent-soft)',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
          }}
        >
          <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--adk-ink)' }}>
            新建批注 · {describeAnchor(pendingAnchor)}
          </div>
          <textarea
            className="adk-notes-textarea"
            placeholder="输入修改意见，可随整体反馈一并提交给 Agent..."
            value={draftBody}
            onChange={(e) => setDraftBody(e.target.value)}
            autoFocus
          />
          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
            <button type="button" className="adk-btn adk-btn-sm" onClick={onCancelPending}>
              取消
            </button>
            <button
              type="submit"
              className="adk-btn adk-btn-primary adk-btn-sm"
              disabled={submitting || !draftBody.trim()}
            >
              添加批注
            </button>
          </div>
        </form>
      )}

      <div ref={listRef} data-comment-list style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {visible.length === 0 ? (
          <div
            style={{
              color: 'var(--adk-muted)',
              fontSize: 12,
              padding: '24px 12px',
              textAlign: 'center',
              lineHeight: 1.6,
            }}
          >
            暂无批注
          </div>
        ) : (
          visible.map((c) => {
            const locate = !c.orphan && onLocateComment;
            const Summary = locate ? 'button' : 'div';
            return <div
              key={c.id}
              data-comment-card={c.id}
              data-focused={c.id === focusedCommentId || undefined}
              style={{
                border: c.id === focusedCommentId ? '1px solid var(--adk-accent)' : '1px solid var(--adk-border)',
                borderRadius: 10,
                padding: 11,
                display: 'flex',
                flexDirection: 'column',
                gap: 7,
                background: c.status === 'resolved' ? 'var(--adk-surface-2)' : 'var(--adk-surface)',
                boxShadow: 'var(--adk-shadow-sm)',
                opacity: c.status === 'resolved' ? 0.68 : 1,
              }}
            >
              <Summary
                type={locate ? 'button' : undefined}
                className={locate ? 'adk-pin-locate' : undefined}
                onClick={locate ? () => locate(c) : undefined}
                style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 7 }}
              >
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <span
                    style={{
                      fontSize: 11,
                      color: 'var(--adk-muted)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {describeAnchor(c.anchor)}
                  </span>
                  <span style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                    {c.orphan && <span className="adk-badge adk-badge-warn">孤儿锚点</span>}
                    {c.status === 'resolved' ? (
                      <span className="adk-badge adk-badge-ok">
                        <IconCheck size={10} />
                        已解决
                      </span>
                    ) : (
                      <span className={`adk-badge ${c.waitingOn === 'agent' ? 'adk-badge-accent' : 'adk-badge-warn'}`}>
                        {c.waitingOn === 'agent' ? '等待 Agent' : 'Waiting on you'}
                      </span>
                    )}
                  </span>
                </span>

                <span style={{ fontSize: 12.5, lineHeight: 1.5, whiteSpace: 'pre-wrap', color: 'var(--adk-ink)' }}>
                  {c.body}
                </span>
              </Summary>

              {c.replies.map((r) => (
                <div
                  key={r.id}
                  style={{
                    fontSize: 12,
                    padding: '6px 9px',
                    borderRadius: 7,
                    borderLeft: `2px solid ${r.author === 'agent' ? 'var(--adk-accent)' : 'var(--adk-border-strong)'}`,
                    background: 'var(--adk-surface-subtle)',
                  }}
                >
                  <div style={{ fontSize: 10.5, fontWeight: 600, color: 'var(--adk-muted)', marginBottom: 2 }}>
                    {r.author === 'agent' ? '↳ Agent' : '↳ 你'}
                  </div>
                  <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>{r.body}</div>
                </div>
              ))}

              <div style={{ display: 'flex', gap: 6, marginTop: 2 }}>
                <input
                  type="text"
                  placeholder="继续追问或补充..."
                  value={replyDrafts[c.id] ?? ''}
                  onChange={(e) => setReplyDrafts((p) => ({ ...p, [c.id]: e.target.value }))}
                  className="adk-input"
                  style={{ flex: 1, minWidth: 0, height: 26, fontSize: 11.5 }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleReply(c.id);
                    }
                  }}
                />
                <button
                  type="button"
                  className="adk-btn adk-btn-sm"
                  disabled={submitting || !(replyDrafts[c.id] ?? '').trim()}
                  onClick={() => void handleReply(c.id)}
                >
                  回复
                </button>
              </div>
              <div className="adk-pin-actions">
                {confirmDeleteId === c.id ? (
                  <>
                    <button type="button" className="adk-btn adk-btn-ghost adk-btn-sm" disabled={submitting}
                      onClick={() => setConfirmDeleteId(undefined)}>取消</button>
                    <button type="button" className="adk-btn adk-btn-ghost adk-btn-sm adk-pin-delete" disabled={submitting}
                      onClick={() => void handleDelete(c.id)}>确认删除</button>
                  </>
                ) : (
                  <button type="button" className="adk-btn adk-btn-ghost adk-btn-sm adk-pin-delete" disabled={submitting}
                    onClick={() => setConfirmDeleteId(c.id)}>删除批注</button>
                )}
              </div>
            </div>;
          })
        )}
      </div>
    </div>
  );
};
