import React, { useEffect, useMemo, useRef, useState } from 'react';
import { injectIframeBridge } from '../../shared/iframe-bridge.js';
import { CommentAnchorSchema } from '../../shared/schema.js';
import { IconArrowUp, IconComment, IconClose, IconPin } from './CraftIcons.js';
import type { UserEditOperation } from '../../shared/protocol.js';
import type {
  Artifact,
  CommentAnchor,
  DiagnosticItem,
  HtmlBenchPayload,
} from '../../shared/schema.js';

interface HtmlBenchViewProps {
  artifact: Artifact;
  payload: HtmlBenchPayload;
  pinMode: boolean;
  onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
  frameRef: React.RefObject<HTMLIFrameElement>;
  onTogglePick: () => void;
  onToggleComments: () => void;
  onAddFeedback: (anchor: CommentAnchor, body: string) => Promise<Artifact | null>;
  onSubmitFeedback: (expectedRev?: number) => Promise<void>;
  onReportDiagnostics: (issues: DiagnosticItem[]) => Promise<void>;
}

export const HtmlBenchView: React.FC<HtmlBenchViewProps> = ({
  artifact,
  payload,
  pinMode,
  onCommitEdit,
  frameRef: iframeRef,
  onTogglePick,
  onToggleComments,
  onAddFeedback,
  onSubmitFeedback,
  onReportDiagnostics,
}) => {
  const [picked, setPicked] = useState<Extract<CommentAnchor, { kind: 'element' }>>();
  const [draft, setDraft] = useState('');
  const [collapsed, setCollapsed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const draftRef = useRef<HTMLTextAreaElement>(null);
  const togglePickRef = useRef(onTogglePick);
  togglePickRef.current = onTogglePick;

  const save = async (submit: boolean) => {
    const frame = iframeRef.current;
    if (!frame || saving || (!draft.trim() && !submit)) return;
    setSaving(true);
    setFailed(false);
    try {
      let saved: Artifact | null = null;
      if (draft.trim()) {
        const anchor = picked ?? {
          kind: 'html_page' as const, route: '/', viewport: { w: frame.clientWidth, h: frame.clientHeight },
        };
        saved = await onAddFeedback(anchor, draft.trim());
        if (!saved) {
          setFailed(true);
          return;
        }
        setDraft('');
        setPicked(undefined);
      }
      if (submit) await onSubmitFeedback(saved?.rev);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };
  const commitRef = useRef(onCommitEdit);
  commitRef.current = onCommitEdit;
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const wrappedHtml = useMemo(
    () =>
      injectIframeBridge(payload.html, {
        variantId: 'html-bench',
        initialControlState: payload.controlState,
        initialTweaks: payload.tweakValues,
      }),
    [payload.html],
  );

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      { target: 'dsh-craft-iframe', type: 'SET_INSPECT_MODE', enabled: pinMode },
      '*',
    );
  }, [pinMode]);

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage(
      {
        target: 'dsh-craft-iframe',
        type: 'APPLY_TWEAKS',
        tweakValues: payload.tweakValues,
      },
      '*',
    );
  }, [payload.tweakValues]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      const msg = e.data as {
        source?: string;
        variantId?: string;
        type?: string;
        payload?: Record<string, unknown>;
      };
      if (e.source !== iframeRef.current?.contentWindow || !msg || msg.source !== 'dsh-craft-iframe' || msg.variantId !== 'html-bench') return;

      if (msg.type === 'STATE_CHANGE' && msg.payload?.controlState) {
        const nextState = msg.payload.controlState as Record<string, string | number | boolean>;
        if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
        saveTimerRef.current = setTimeout(() => {
          saveTimerRef.current = null;
          void commitRef.current({ kind: 'html_control_state', controlState: nextState });
        }, 350);
      } else if (msg.type === 'ELEMENT_PICKED' && msg.payload && pinMode) {
        const parsed = CommentAnchorSchema.safeParse({
          kind: 'element',
          variantId: 'html-bench',
          selector: String(msg.payload.selector ?? 'body'),
          quote: typeof msg.payload.quote === 'string' ? msg.payload.quote : undefined,
          xRatio: Number(msg.payload.xRatio ?? 0.5),
          yRatio: Number(msg.payload.yRatio ?? 0.5),
          html: { route: msg.payload.route, viewport: msg.payload.viewport, rect: msg.payload.rect, tag: msg.payload.tag },
        });
        if (parsed.success && parsed.data.kind === 'element') {
          setPicked(parsed.data);
          togglePickRef.current();
          setCollapsed(false);
          requestAnimationFrame(() => draftRef.current?.focus());
        }
      } else if (msg.type === 'RUNTIME_ERROR' && msg.payload?.message) {
        void onReportDiagnostics([
          {
            code: 'E_IFRAME_RUNTIME',
            severity: 'error',
            source: 'browser',
            location: 'html-bench',
            message: String(msg.payload.message),
          },
        ]);
      } else if (msg.type === 'LOADED') {
        void onReportDiagnostics([]);
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.code === 'KeyE') {
        e.preventDefault();
        togglePickRef.current();
      }
    };
    window.addEventListener('message', onMessage);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('keydown', onKey);
    };
  }, [iframeRef, onReportDiagnostics, pinMode]);

  useEffect(() => () => {
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
  }, []);

  return (
    <div className="adk-html-workbench">
      <div className="adk-html-stage-wrap">
        {artifact.diagnostics.runtimeIssues.length > 0 && (
          <div
            style={{
              padding: '7px 12px',
              borderRadius: 8,
              border: '1px solid rgba(220,38,38,0.28)',
              background: 'var(--adk-err-soft)',
              color: 'var(--adk-err)',
              fontSize: 12,
            }}
          >
            运行时异常：{artifact.diagnostics.runtimeIssues.map((i) => i.message).join(' | ')}
          </div>
        )}
        <iframe
          ref={iframeRef}
          title={artifact.title}
          sandbox="allow-scripts"
          srcDoc={wrappedHtml}
          className="adk-html-frame"
          onLoad={() => {
            iframeRef.current?.contentWindow?.postMessage(
              { target: 'dsh-craft-iframe', type: 'SET_INSPECT_MODE', enabled: pinMode },
              '*',
            );
            iframeRef.current?.contentWindow?.postMessage(
              {
                target: 'dsh-craft-iframe',
                type: 'RESTORE_STATE',
                controlState: payload.controlState,
              },
              '*',
            );
            iframeRef.current?.contentWindow?.postMessage(
              {
                target: 'dsh-craft-iframe',
                type: 'APPLY_TWEAKS',
                tweakValues: payload.tweakValues,
              },
              '*',
            );
          }}
        />
        <form className="adk-html-feedback" data-collapsed={collapsed} onSubmit={(event) => {
          event.preventDefault();
          void save(false);
        }}>
          {!collapsed && <>
            {picked && <div className="adk-html-comment-target">
              <span>{picked.quote || picked.selector}</span>
              <button type="button" className="adk-btn adk-btn-ghost adk-btn-sm" onClick={() => setPicked(undefined)}>
                改为评论整页
              </button>
            </div>}
            <textarea ref={draftRef} rows={1} aria-label="页面反馈"
              placeholder={picked ? '这里要怎么改？' : '让 Agent 改这个页面'}
              value={draft} onChange={(event) => setDraft(event.target.value)} />
            {failed && <div role="alert">批注保存失败，请重试。</div>}
          </>}
          <div className="adk-html-feedback-actions">
            <button type="button" className="adk-tool-btn" aria-label="在页面上选取"
              title="在页面上选取（⌘⇧E）" aria-pressed={pinMode} data-active={pinMode} onClick={onTogglePick}><IconPin size={15} /></button>
            <button type="button" className="adk-tool-btn" title="评论" aria-label="评论" onClick={onToggleComments}>
              <IconComment size={15} />
            </button>
            <button type="button" className="adk-tool-btn" aria-label={collapsed ? '展开评论条' : '收起评论条'}
              onClick={() => setCollapsed(!collapsed)}>{collapsed ? <IconArrowUp size={15} /> : <IconClose size={13} />}</button>
            {!collapsed && <div className="adk-html-feedback-send">
              <button type="submit" className="adk-btn adk-btn-ghost adk-btn-sm" disabled={saving || !draft.trim()}>加入待发</button>
              <button type="button" className="adk-btn adk-btn-primary adk-btn-icon adk-btn-sm"
                aria-label="立即发送" disabled={saving || (!draft.trim() && !artifact.comments.some((comment) => comment.unreadByAgent))}
                onClick={() => void save(true)}><IconArrowUp size={14} /></button>
            </div>}
          </div>
        </form>
      </div>
    </div>
  );
};
