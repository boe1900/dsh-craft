import type { ChatSnapshot, UseChat } from '@deepseek-ai/dsh-client-ui-chat/client';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import type { Artifact } from '../../shared/schema.js';
import { createCraftClient, type CraftClientApi, type RpcCaller } from '../hooks/useArtifactSync.js';
import { renderBodyPortal } from '../utils/portal.js';
import {
  IconArrowUpRight,
  IconClose,
  IconPlay,
  IconSearch,
  IconSparkles,
  KindGlyph,
  kindDisplayName,
} from './CraftIcons.js';
import { openAudienceWindow, PresenterView } from './PresenterView.js';
import { getSlideMaxSteps, SlideStaticStage } from './SlideStage.js';
import { ACTIVE_ARTIFACT_KINDS } from '../../shared/protocol.js';
import { PPT_TEMPLATES, PPT_TEMPLATE_IDS, type PptTemplateId } from '../../shared/ppt-templates.js';
import { WorkspaceModal, WorkspaceSurface } from './WorkspaceModal.js';

export interface CraftRecipe {
  id: (typeof ACTIVE_ARTIFACT_KINDS)[number];
  title: string;
  subtitle: string;
  prompt: string;
}

export const CRAFT_RECIPES: readonly CraftRecipe[] = [
  {
    id: 'document',
    title: 'Document 文档',
    subtitle: '方案、报告与原文批注',
    prompt: '请用 Craft Document 写一份文档。先发布简短大纲，再按需求补全正文并发布。',
  },
  {
    id: 'slides',
    title: 'PPT 演示文稿',
    subtitle: '逐页预览与 PPTX 导出',
    prompt: '请用 Craft 的 ppt-master 制作 PPT，根据需求决定页数和排版。先发布封面，每完成一页就更新同一份 PPT 的预览，最后校验并发布整稿。',
  },
  {
    id: 'html',
    title: 'HTML 交互页面',
    subtitle: '交互原型与参数调节',
    prompt: '请用 Craft HTML Bench 制作并发布一个可交互的 HTML 页面。需要调节的参数用 @tweak 暴露。',
  },
  {
    id: 'whiteboard',
    title: 'Whiteboard 白板',
    subtitle: '架构、流程与关系图',
    prompt: '请用 Craft Whiteboard 绘制可编辑白板。普通流程图用节点和连线直接发布，先呈现主流程和必要分支，按需求补充细节。',
  },
];

export function buildRecipePrompt(recipe: CraftRecipe, requirements: string, templateId?: PptTemplateId): string {
  const parts = [recipe.prompt];
  if (recipe.id === 'slides') {
    parts.push(templateId
      ? '使用「' + PPT_TEMPLATES[templateId].name + '」模板，创建时将 templateId 设为 "' + templateId + '"。'
      : '按需求自由设计版式和视觉风格。');
  }
  if (requirements.trim()) parts.push(requirements.trim());
  return parts.join('\n\n');
}

function PptTemplatePicker({ value, onChange }: { value?: PptTemplateId; onChange: (value?: PptTemplateId) => void }) {
  return (
    <fieldset className="adk-ppt-templates">
      <legend>PPT 模板</legend>
      <div className="adk-ppt-template-grid">
        <button type="button" aria-pressed={value === undefined} className="adk-ppt-template-option"
          onClick={() => onChange()}>
          <span aria-hidden="true" className="adk-ppt-template-thumb" data-template="default"><i /></span>
          <span>自由设计</span>
        </button>
        {PPT_TEMPLATE_IDS.map((id) => {
          const template = PPT_TEMPLATES[id];
          return (
            <button key={id} type="button" aria-pressed={value === id} className="adk-ppt-template-option"
              onClick={() => onChange(id)}>
              <span aria-hidden="true" className="adk-ppt-template-thumb" data-template={id}
                style={{ background: template.background, color: template.ink, '--ppt-template-accent': template.accent } as React.CSSProperties}><i /></span>
              <span>{template.name}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

function getItemCountLabel(artifact: Artifact): string {
  const p = artifact.payload;
  switch (p.kind) {
    case 'slides':
      return `${p.slides.length} 页`;
    case 'document':
      return `${p.blocks.length} 块`;
    case 'whiteboard':
      return `${Math.max(1, p.pages.length)} 页画布`;
    case 'html':
      return `${Object.keys(p.tweakSchema ?? {}).length} 参数`;
    default:
      return '';
  }
}

function formatRelativeTime(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  const diffSec = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (diffSec < 60) return '刚刚';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} 分钟前`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} 小时前`;
  const days = Math.floor(diffSec / 86400);
  if (days < 14) return `${days} 天前`;
  return new Date(ms).toLocaleDateString();
}

function copyText(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    return navigator.clipboard.writeText(text).then(
      () => true,
      () => false,
    );
  }
  return Promise.resolve(false);
}

function CreateArtifactForm({ onFillDraft }: { onFillDraft?: (prompt: string) => void }) {
  const fieldId = useId();
  const [recipe, setRecipe] = useState(CRAFT_RECIPES[0]!);
  const [templateId, setTemplateId] = useState<PptTemplateId>();
  const [requirements, setRequirements] = useState('');
  const [notice, setNotice] = useState('');
  const [copyFallback, setCopyFallback] = useState('');
  const templateName = recipe.id === 'slides'
    ? (templateId ? PPT_TEMPLATES[templateId].name : '自由设计')
    : undefined;

  const fillDraft = async () => {
    const prompt = buildRecipePrompt(recipe, requirements, templateId);
    setCopyFallback('');
    try {
      if (onFillDraft) {
        onFillDraft(prompt);
        setNotice('已填入聊天框，可编辑后发送');
      } else if (await copyText(prompt)) {
        setNotice('已复制提示词，粘贴到聊天框即可编辑');
      } else {
        setCopyFallback(prompt);
        setNotice('请复制下方提示词到聊天框');
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <section className="adk-create-artifact" aria-labelledby={fieldId + '-title'}>
      <h2 id={fieldId + '-title'}>新建产物</h2>
      <fieldset className="adk-create-types">
        <legend>选择创作类型</legend>
        <div className="adk-create-type-grid">
          {CRAFT_RECIPES.map((item) => (
            <label key={item.id} className="adk-create-type">
              <span className="adk-create-type-top">
                <KindGlyph kind={item.id} size={16} />
                <input type="radio" name={fieldId + '-type'} checked={recipe.id === item.id}
                  aria-label={item.title}
                  onChange={() => { setRecipe(item); setNotice(''); setCopyFallback(''); }} />
              </span>
              <strong>{item.title}</strong>
              <span className="adk-create-type-description">{item.subtitle}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {recipe.id === 'slides' && <div className="adk-create-panel">
        <PptTemplatePicker value={templateId}
          onChange={(value) => { setTemplateId(value); setNotice(''); setCopyFallback(''); }} />
      </div>}

      <div className="adk-create-panel adk-create-composer">
        <label htmlFor={fieldId + '-requirements'}>创作要求 <span>（可选）</span></label>
        <textarea id={fieldId + '-requirements'} value={requirements} rows={3}
          onChange={(event) => { setRequirements(event.target.value); setNotice(''); setCopyFallback(''); }}
          placeholder="填写主题或具体要求，也可以稍后在聊天框补充" />
        <div className="adk-create-footer">
          <span>{recipe.title}{templateName ? ' · ' + templateName : ''}</span>
          <button type="button" className="adk-btn adk-btn-primary adk-btn-sm" onClick={() => void fillDraft()}>
            {onFillDraft ? '填入聊天框' : '复制提示词'}
          </button>
        </div>
        {notice && <div className="adk-create-notice" role="status">{notice}</div>}
        {copyFallback && <textarea aria-label="可复制的提示词" readOnly value={copyFallback}
          rows={3} onFocus={(event) => event.currentTarget.select()} />}
      </div>
    </section>
  );
}

const ArtifactMiniPreview: React.FC<{ artifact: Artifact }> = ({ artifact }) => {
  const p = artifact.payload;
  if (p.kind === 'slides' && p.slides[0]) {
    return (
      <div
        style={{
          width: 192,
          height: 108,
          borderRadius: 6,
          overflow: 'hidden',
          position: 'relative',
          boxShadow: 'var(--adk-shadow-sm)',
          background: 'var(--adk-surface)',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%) scale(0.15)',
            transformOrigin: 'center center',
            pointerEvents: 'none',
          }}
        >
          <SlideStaticStage slide={p.slides[0]} payload={p} stepIndex={getSlideMaxSteps(p.slides[0])} />
        </div>
      </div>
    );
  }

  if (p.kind === 'html') {
    return (
      <div
        style={{
          width: '88%',
          height: 86,
          borderRadius: 7,
          border: '1px solid var(--adk-border)',
          background: 'var(--adk-surface)',
          display: 'grid',
          gridTemplateColumns: '38% 1fr',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            borderRight: '1px solid var(--adk-border)',
            padding: 8,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 8,
            background: 'var(--adk-surface-2)',
          }}
        >
          {[0.65, 0.4, 0.8].map((ratio, idx) => (
            <div key={idx} style={{ height: 3, borderRadius: 2, background: 'var(--adk-border)' }}>
              <div
                style={{
                  width: `${ratio * 100}%`,
                  height: '100%',
                  borderRadius: 2,
                  background: 'var(--adk-accent)',
                }}
              />
            </div>
          ))}
        </div>
        <div style={{ padding: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div
            style={{
              width: '72%',
              height: '72%',
              borderRadius: 6,
              border: '1px solid var(--adk-border)',
              background: 'var(--adk-canvas)',
            }}
          />
        </div>
      </div>
    );
  }

  if (p.kind === 'document') {
    return (
      <div
        style={{
          width: '78%',
          height: 92,
          borderRadius: 6,
          border: '1px solid var(--adk-border)',
          background: 'var(--adk-surface)',
          padding: '10px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <div style={{ height: 6, width: '54%', borderRadius: 3, background: 'var(--adk-ink-2)', opacity: 0.7 }} />
        <div style={{ height: 4, width: '92%', borderRadius: 2, background: 'var(--adk-border-strong)' }} />
        <div style={{ height: 10, width: '82%', borderRadius: 3, background: 'var(--adk-warn-soft)' }} />
        <div style={{ height: 4, width: '76%', borderRadius: 2, background: 'var(--adk-border)' }} />
      </div>
    );
  }

  if (p.kind === 'whiteboard') {
    return (
      <div
        style={{
          width: '84%',
          height: 86,
          borderRadius: 6,
          border: '1px solid var(--adk-border)',
          background: '#fafaf9',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-around',
          padding: '0 14px',
        }}
      >
        <div style={{ width: 42, height: 26, borderRadius: 6, border: '1.5px solid #0f766e', background: '#ccfbf1' }} />
        <div style={{ width: 18, height: 1.5, background: '#334155' }} />
        <div style={{ width: 26, height: 26, transform: 'rotate(45deg)', border: '1.5px solid #b45309', background: '#fef3c7' }} />
        <div style={{ width: 18, height: 1.5, background: '#334155' }} />
        <div style={{ width: 38, height: 26, borderRadius: 13, border: '1.5px solid #0369a1', background: '#e0f2fe' }} />
      </div>
    );
  }

  return (
    <div
      style={{
        width: '86%',
        height: 82,
        borderRadius: 6,
        border: '1px solid var(--adk-border)',
        background: 'var(--adk-surface)',
        padding: 8,
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: 6,
      }}
    >
      <div style={{ borderRadius: 4, background: 'var(--adk-surface-subtle)', border: '1px solid var(--adk-border)' }} />
      <div style={{ borderRadius: 4, background: 'var(--adk-ok-soft)', border: '1px solid rgba(22,163,74,0.28)' }} />
    </div>
  );
};

interface ArtifactInspectorOverlayProps {
  rpc?: RpcCaller;
  fallbackClient: CraftClientApi | null;
  activeArtifact: Artifact | null;
  presenterArtifact: Artifact | null;
  onCloseWorkspace: () => void;
  onClosePresenter: () => void;
}

const ArtifactInspectorOverlay: React.FC<ArtifactInspectorOverlayProps> = ({
  rpc,
  fallbackClient,
  activeArtifact,
  presenterArtifact,
  onCloseWorkspace,
  onClosePresenter,
}) => {
  const boundClient = useMemo(() => {
    if (!activeArtifact) return fallbackClient;
    if (rpc) return createCraftClient(rpc, activeArtifact.sessionId);
    return fallbackClient;
  }, [rpc, fallbackClient, activeArtifact]);

  return (
    <>
      {activeArtifact && boundClient && (
        <WorkspaceModal
          client={boundClient}
          artifactId={activeArtifact.id}
          onClose={onCloseWorkspace}
        />
      )}
      {presenterArtifact && presenterArtifact.payload.kind === 'slides' && (
        <PresenterView
          artifactId={presenterArtifact.id}
          title={presenterArtifact.title}
          payload={presenterArtifact.payload}
          role="presenter"
          onOpenAudience={(index) => openAudienceWindow(presenterArtifact, index)}
          onClose={onClosePresenter}
        />
      )}
    </>
  );
};

export interface CraftStudioPanelProps {
  rpc?: RpcCaller;
  onFillDraft?: (prompt: string) => void;
}

export const CraftStudioPanel: React.FC<CraftStudioPanelProps> = ({ rpc, onFillDraft }) => {
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<string>('all');
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openWorkspaceArt, setOpenWorkspaceArt] = useState<Artifact | null>(null);
  const [openPresenterArt, setOpenPresenterArt] = useState<Artifact | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const studioClient = useMemo(() => (rpc ? createCraftClient(rpc, '') : null), [rpc]);

  const loadArtifacts = useCallback(async () => {
    if (!studioClient) return;
    setLoading(true);
    setError(null);
    try {
      const list = await studioClient.listArtifacts({ all: true });
      setArtifacts(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [studioClient]);

  useEffect(() => {
    void loadArtifacts();
  }, [loadArtifacts]);

  // '/' keyboard shortcut focuses Library search bar (matching Artideck Library UX).
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== '/') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const countsByKind = useMemo(() => {
    const counts: Record<string, number> = { all: artifacts.length };
    for (const a of artifacts) {
      counts[a.payload.kind] = (counts[a.payload.kind] ?? 0) + 1;
    }
    return counts;
  }, [artifacts]);

  const filteredArtifacts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return artifacts.filter((a) => {
      if (kindFilter !== 'all' && a.payload.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q) ||
        a.payload.kind.toLowerCase().includes(q)
      );
    });
  }, [artifacts, kindFilter, search]);

  return (
    <div className="adk-studio-root">
      <div className="adk-studio-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginRight: 6 }}>
            <span style={{ color: 'var(--adk-accent)', display: 'inline-flex' }}>
              <IconSparkles size={16} />
            </span>
            <strong style={{ fontSize: 15, letterSpacing: '-0.015em' }}>Craft Library</strong>
          </div>

          <div className="adk-seg" style={{ flexWrap: 'wrap' }}>
            {(['all', ...ACTIVE_ARTIFACT_KINDS] as const).map((k) => {
              const count = countsByKind[k] ?? 0;
              return (
                <button
                  key={k}
                  type="button"
                  className="adk-seg-btn adk-tabular"
                  data-active={kindFilter === k}
                  onClick={() => setKindFilter(k)}
                >
                  {k === 'all' ? 'All' : kindDisplayName(k)}
                  <span style={{ opacity: 0.55 }}>{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <span
              style={{
                position: 'absolute',
                left: 9,
                color: 'var(--adk-muted)',
                display: 'inline-flex',
                pointerEvents: 'none',
              }}
            >
              <IconSearch size={13} />
            </span>
            <input
              ref={searchInputRef}
              type="text"
              className="adk-input"
              style={{ paddingLeft: 28, width: 210 }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索作品… (/)"
            />
          </div>
          <button type="button" className="adk-btn" onClick={() => void loadArtifacts()}>
            刷新
          </button>
        </div>
      </div>

      <div className="adk-scroll-area adk-studio-content">
        <CreateArtifactForm onFillDraft={onFillDraft} />

        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <strong style={{ fontSize: 13 }}>
              Artifacts ({filteredArtifacts.length})
            </strong>
            <span style={{ fontSize: 11.5, color: 'var(--adk-muted)' }}>
              持久化保存在 `.dsh-artifacts/`
            </span>
          </div>

          {loading && artifacts.length === 0 ? (
            <div style={{ padding: 28, textAlign: 'center', color: 'var(--adk-muted)', fontSize: 12.5 }}>
              正在加载 Artifacts 作品库…
            </div>
          ) : error ? (
            <div style={{ padding: 20, color: 'var(--adk-err)', fontSize: 12.5 }}>
              加载失败：{error}
            </div>
          ) : filteredArtifacts.length === 0 ? (
            <div
              style={{
                padding: 36,
                textAlign: 'center',
                borderRadius: 12,
                border: '1px dashed var(--adk-border-strong)',
                color: 'var(--adk-muted)',
                fontSize: 12.5,
              }}
            >
              暂无匹配的产物
            </div>
          ) : (
            <div className="adk-lib-grid">
              {filteredArtifacts.map((art) => {
                const openComments = art.comments.filter((c) => c.status === 'open').length;
                return (
                  <div
                    key={`${art.sessionId}:${art.id}`}
                    className="adk-lib-card"
                    onClick={() => setOpenWorkspaceArt(art)}
                  >
                    <div className="adk-lib-preview">
                      <ArtifactMiniPreview artifact={art} />
                      {art.payload.kind === 'slides' && (
                        <button
                          type="button"
                          className="adk-btn adk-btn-sm"
                          style={{ position: 'absolute', bottom: 8, right: 8 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenPresenterArt(art);
                          }}
                          title="全屏放映"
                        >
                          <IconPlay size={10} />
                          放映
                        </button>
                      )}
                    </div>

                    <div className="adk-lib-card-body">
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        <strong
                          style={{
                            fontSize: 13,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                          title={art.title}
                        >
                          {art.title}
                        </strong>
                        <IconArrowUpRight size={13} />
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          fontSize: 11.5,
                          color: 'var(--adk-muted)',
                        }}
                        className="adk-tabular"
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <span style={{ color: 'var(--adk-accent)', display: 'inline-flex' }}>
                            <KindGlyph kind={art.payload.kind} size={12} />
                          </span>
                          {kindDisplayName(art.payload.kind)} · {getItemCountLabel(art)}
                        </span>
                        <span>
                          {openComments > 0 ? `${openComments} 批注 · ` : ''}
                          {formatRelativeTime(art.updatedAt)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <ArtifactInspectorOverlay
        rpc={rpc}
        fallbackClient={studioClient}
        activeArtifact={openWorkspaceArt}
        presenterArtifact={openPresenterArt}
        onCloseWorkspace={() => {
          setOpenWorkspaceArt(null);
          void loadArtifacts();
        }}
        onClosePresenter={() => setOpenPresenterArt(null)}
      />
    </div>
  );
};

export interface CraftComposerControlProps {
  sessionId: string;
  rpc?: RpcCaller;
  useChat?: UseChat;
  onFillDraft?: (prompt: string) => void;
  onOpenStudioPanel?: () => void;
  onOpenRightSidebar?: () => void;
}

function latestCraftCreation({ legacy }: ChatSnapshot): number | undefined {
  for (let index = legacy.nodes.length - 1; index >= 0; index--) {
    const node = legacy.nodes[index];
    if (node.kind !== 'tool-result' || node.isError) continue;
    if (node.name !== 'artifact_create' && node.name !== 'artifact_ppt_master') continue;
    const meta = node.meta as { artifactId?: string; rev?: number } | undefined;
    if (meta?.artifactId && meta.rev === 1) return node.seq;
  }
}

export const CraftComposerControl: React.FC<CraftComposerControlProps> = ({
  sessionId,
  rpc,
  useChat,
  onFillDraft,
  onOpenStudioPanel,
  onOpenRightSidebar,
}) => {
  const [open, setOpen] = useState(false);
  const [badge, setBadge] = useState<{ client: CraftClientApi; count: number }>();
  const creationSeq = useChat?.(latestCraftCreation);

  const client = useMemo(
    () => (rpc ? createCraftClient(rpc, sessionId) : null),
    [rpc, sessionId],
  );

  useEffect(() => {
    if (!client) return;
    let current = true;
    void client.listArtifacts().then((artifacts) => {
      if (current) setBadge({ client, count: artifacts.length });
    }).catch(() => {
      // Non-blocking badge count.
    });
    return () => { current = false; };
  }, [client, creationSeq]);
  const count = badge?.client === client ? badge.count : 0;

  return (
    <>
      <button
        type="button"
        className="adk-root adk-composer-pill"
        title="在 DSH 右侧边栏打开 Craft 工作台"
        onClick={() => {
          if (onOpenRightSidebar) {
            onOpenRightSidebar();
          } else {
            setOpen(true);
          }
        }}
      >
        <span style={{ color: 'var(--adk-accent)', display: 'inline-flex' }}>
          <IconSparkles size={13} />
        </span>
        <span>Craft</span>
        {count > 0 && (
          <span
            className="adk-tabular"
            style={{
              minWidth: 16,
              height: 16,
              padding: '0 5px',
              borderRadius: 999,
              background: 'var(--adk-accent-soft)',
              color: 'var(--adk-accent)',
              fontSize: 10.5,
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {count}
          </span>
        )}
      </button>

      {open &&
        renderBodyPortal(
          <div className="adk-modal-backdrop" onClick={() => setOpen(false)}>
            <div
              className="adk-modal-window"
              style={{ width: 'min(760px, 94vw)', height: 'auto', maxHeight: '84vh' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="adk-modal-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <IconSparkles size={15} />
                  <strong style={{ fontSize: 13 }}>Craft 快捷创作</strong>
                </div>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  {onOpenStudioPanel && (
                    <button
                      type="button"
                      className="adk-btn adk-btn-sm"
                      onClick={() => {
                        setOpen(false);
                        onOpenStudioPanel();
                      }}
                    >
                      打开 Library
                    </button>
                  )}
                  <button
                    type="button"
                    className="adk-btn adk-btn-ghost adk-btn-icon adk-btn-sm"
                    onClick={() => setOpen(false)}
                  >
                    <IconClose size={13} />
                  </button>
                </div>
              </div>
              <div className="adk-scroll-area">
                <CreateArtifactForm onFillDraft={onFillDraft ? (prompt) => {
                  onFillDraft(prompt);
                  setOpen(false);
                } : undefined} />
              </div>
            </div>
          </div>,
        )}
    </>
  );
};

export interface CraftRightSidebarTabProps {
  sessionId: string;
  rpc?: RpcCaller;
  onFillDraft?: (prompt: string) => void;
  useTabInfo?: () => {
    tab?: {
      navigation?: {
        params?: Record<string, unknown>;
      };
    };
  };
}

export const CraftRightSidebarTab: React.FC<CraftRightSidebarTabProps> = ({
  sessionId,
  rpc,
  onFillDraft,
  useTabInfo,
}) => {
  const tabInfo = useTabInfo?.();
  const navParams = tabInfo?.tab?.navigation?.params as { artifactId?: string } | undefined;
  const requestedArtifactId =
    typeof navParams?.artifactId === 'string' ? navParams.artifactId : undefined;

  const client = useMemo(
    () => (rpc ? createCraftClient(rpc, sessionId) : null),
    [rpc, sessionId],
  );

  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [createMode, setCreateMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openWorkspaceArt, setOpenWorkspaceArt] = useState<Artifact | null>(null);
  const [openPresenterArt, setOpenPresenterArt] = useState<Artifact | null>(null);

  const refresh = useCallback(async () => {
    if (!client) return;
    setLoading(true);
    setError(null);
    try {
      const list = await client.listArtifacts();
      setArtifacts(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    if (requestedArtifactId) {
      setSelectedId(requestedArtifactId);
      setCreateMode(false);
    }
  }, [requestedArtifactId]);

  const activeArtifact = useMemo(() => {
    if (selectedId) {
      const found = artifacts.find((a) => a.id === selectedId);
      if (found) return found;
    }
    return artifacts[0] ?? null;
  }, [artifacts, selectedId]);

  return (
    <div
      className="adk-rightbar-root"
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        background: 'var(--adk-canvas)',
        color: 'var(--adk-ink)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          padding: '7px 10px',
          borderBottom: '1px solid var(--adk-border)',
          background: 'var(--adk-surface)',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            overflowX: 'auto',
            minWidth: 0,
          }}
        >
          {artifacts.map((art) => {
            const isSelected = !createMode && activeArtifact?.id === art.id;
            return (
              <button
                key={art.id}
                type="button"
                className={`adk-btn adk-btn-sm ${isSelected ? 'adk-btn-primary' : ''}`}
                title={art.title}
                onClick={() => {
                  setSelectedId(art.id);
                  setCreateMode(false);
                }}
              >
                <KindGlyph kind={art.payload.kind} size={11} />
                <span style={{ maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {art.title}
                </span>
              </button>
            );
          })}
          {artifacts.length === 0 && (
            <span style={{ fontSize: 11.5, color: 'var(--adk-muted)' }}>当前会话暂无 Artifact</span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
          {activeArtifact?.payload.kind === 'slides' && !createMode && (
            <button
              type="button"
              className="adk-btn adk-btn-sm"
              onClick={() => setOpenPresenterArt(activeArtifact)}
              title="全屏放映"
            >
              <IconPlay size={11} />
              放映
            </button>
          )}
          <button
            type="button"
            className={`adk-btn adk-btn-sm ${createMode ? 'adk-btn-primary' : ''}`}
            onClick={() => setCreateMode((v) => !v)}
          >
            {createMode ? '返回预览' : '+ 新建'}
          </button>
          <button type="button" className="adk-btn adk-btn-ghost adk-btn-sm" onClick={() => void refresh()}>
            刷新
          </button>
        </div>
      </div>

      {loading && artifacts.length === 0 ? (
        <div className="adk-scroll-area" style={{ color: 'var(--adk-muted)', fontSize: 12.5 }}>
          正在加载当前会话 Craft 产物…
        </div>
      ) : error && artifacts.length === 0 ? (
        <div className="adk-scroll-area" style={{ color: 'var(--adk-err)', fontSize: 12.5 }}>
          加载失败：{error}
        </div>
      ) : activeArtifact && client && !createMode ? (
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <WorkspaceSurface
            compact
            client={client}
            artifactId={activeArtifact.id}
            onExpandModal={() => setOpenWorkspaceArt(activeArtifact)}
          />
        </div>
      ) : (
        <div className="adk-scroll-area adk-rightbar-create">
          <CreateArtifactForm onFillDraft={onFillDraft} />
        </div>
      )}

      <ArtifactInspectorOverlay
        rpc={rpc}
        fallbackClient={client}
        activeArtifact={openWorkspaceArt}
        presenterArtifact={openPresenterArt}
        onCloseWorkspace={() => {
          setOpenWorkspaceArt(null);
          void refresh();
        }}
        onClosePresenter={() => setOpenPresenterArt(null)}
      />
    </div>
  );
};
