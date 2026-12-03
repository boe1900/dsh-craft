import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  id: Artifact['payload']['kind'];
  badge: string;
  title: string;
  subtitle: string;
  defaultTopic: string;
  template: string;
}

export const CRAFT_RECIPES: readonly CraftRecipe[] = [
  {
    id: 'slides',
    badge: 'SLIDES',
    title: 'Slides 演示文稿',
    subtitle: '结构化演示稿 · 双屏提词 · PPTX / PDF 导出',
    defaultTopic: 'DeepSeek Harness 插件架构与实战',
    template:
      '请根据「{{TOPIC}}」用 Craft 的 ppt-master 制作一份演示文稿。采用自由设计，根据需求决定页数、风格和每页排版。先发布封面预览，再在同一张卡片发布整稿。',
  },
  {
    id: 'html',
    badge: 'HTML',
    title: 'HTML 交互调参台',
    subtitle: '独立运行态交互原型 · Live 参数滑块微调',
    defaultTopic: '实时收益预测交互计算器',
    template:
      '请构建一个「{{TOPIC}}」的独立交互式 HTML 原型，在 `<style>` 或配置中声明核心色彩、圆角、间距等可调参数（@tweak），并通过 Craft HTML Bench 工具展示以便我实时拖动调参。',
  },
  {
    id: 'document',
    badge: 'DOCUMENT',
    title: 'Document 评审文档',
    subtitle: 'PRD / 设计书 / 调研报告 · 边栏批注与引用',
    defaultTopic: 'PulseWatch 边缘延迟与可用性监控架构',
    template:
      '请为「{{TOPIC}}」用 Craft Document 写一份设计评审文档。先用简短大纲创建卡片，再用文件工具补充正文并发布。只核对与结论有关的材料，按内容需要选用图、表或决策问题。',
  },
  {
    id: 'whiteboard',
    badge: 'WHITEBOARD',
    title: 'Whiteboard 架构白板',
    subtitle: 'Excalidraw 多页画板 · 可自由拖拽绘制并被文档内嵌引用',
    defaultTopic: 'PulseWatch 系统拓扑与跨区容灾流转',
    template:
      '请使用 Craft Whiteboard 工具为「{{TOPIC}}」创建一个交互式 Excalidraw 白板（支持按 `frame` 分区与多页 `pages`），清晰绘制核心模块、箭头流向与关键节点说明，以便我在画布上拖拽调整或被 Document 内嵌引用。',
  },
];

export function buildRecipePrompt(recipe: CraftRecipe, customTopic: string, templateId?: PptTemplateId): string {
  const topic = customTopic.trim() || recipe.defaultTopic;
  if (recipe.id === 'slides' && templateId) {
    const params = JSON.stringify({ title: topic, templateId });
    return `请围绕「${topic}」制作一份演示文稿。使用 Craft 的「${PPT_TEMPLATES[templateId].name}」模板，先调用 artifact_ppt_master(${params})。按内容决定页数和每页排版，先发布封面预览，再在同一张卡片发布整稿。`;
  }
  return recipe.template.replace('{{TOPIC}}', topic);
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
  onStartSession?: (prompt: string) => void;
}

export const CraftStudioPanel: React.FC<CraftStudioPanelProps> = ({ rpc, onStartSession }) => {
  const [topic, setTopic] = useState('');
  const [templateId, setTemplateId] = useState<PptTemplateId>();
  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<string>('all');
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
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

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2600);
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

  const handleLaunchRecipe = useCallback(
    async (recipe: CraftRecipe) => {
      const prompt = buildRecipePrompt(recipe, topic, templateId);
      if (onStartSession) {
        onStartSession(prompt);
        showToast(`已创建对话并填入「${recipe.title}」指令`);
        return;
      }
      const copied = await copyText(prompt);
      showToast(copied ? '已复制提示词，可粘贴到任意对话发送' : '请复制模板后在对话中使用');
    },
    [onStartSession, showToast, templateId, topic],
  );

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
          {toast && <span className="adk-badge adk-badge-accent">{toast}</span>}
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

      <div className="adk-scroll-area" style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ fontSize: 12.5, color: 'var(--adk-ink-2)' }}>
              <strong style={{ color: 'var(--adk-ink)', marginRight: 6 }}>快速发起</strong>
              输入主题后选择模式，立即在新对话开启交互创作
            </div>
            <input
              type="text"
              className="adk-input"
              style={{ width: 280 }}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="输入创作主题（可选）"
            />
          </div>

          <PptTemplatePicker value={templateId} onChange={setTemplateId} />

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))',
              gap: 10,
            }}
          >
            {CRAFT_RECIPES.map((recipe) => (
              <button
                key={recipe.id}
                type="button"
                onClick={() => void handleLaunchRecipe(recipe)}
                style={{
                  textAlign: 'left',
                  padding: '11px 13px',
                  borderRadius: 11,
                  border: '1px solid var(--adk-border)',
                  background: 'var(--adk-surface)',
                  color: 'var(--adk-ink)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  boxShadow: 'var(--adk-shadow-sm)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--adk-accent)', display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 600 }}>
                    <KindGlyph kind={recipe.id} size={13} />
                    {recipe.badge}
                  </span>
                  <IconArrowUpRight size={12} />
                </div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{recipe.title}</div>
                <div style={{ fontSize: 11.5, color: 'var(--adk-muted)', lineHeight: 1.45 }}>
                  {recipe.subtitle}
                </div>
              </button>
            ))}
          </div>
        </section>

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
              暂无匹配的 Craft Artifact。点击上方任意模式卡片即可发起创作。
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
  sendPrompt?: (text: string) => Promise<void>;
  onOpenStudioPanel?: () => void;
  onOpenRightSidebar?: () => void;
}

export const CraftComposerControl: React.FC<CraftComposerControlProps> = ({
  sessionId,
  rpc,
  sendPrompt,
  onOpenStudioPanel,
  onOpenRightSidebar,
}) => {
  const [open, setOpen] = useState(false);
  const [topic, setTopic] = useState('');
  const [templateId, setTemplateId] = useState<PptTemplateId>();
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const client = useMemo(
    () => (rpc ? createCraftClient(rpc, sessionId) : null),
    [rpc, sessionId],
  );

  const refresh = useCallback(async () => {
    if (!client) return;
    try {
      const list = await client.listArtifacts();
      setArtifacts(list);
    } catch {
      // Non-blocking badge count.
    }
  }, [client]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleSendRecipe = useCallback(
    async (recipe: CraftRecipe) => {
      const prompt = buildRecipePrompt(recipe, topic, templateId);
      if (sendPrompt) {
        setSendingId(recipe.id);
        setNotice(null);
        try {
          await sendPrompt(prompt);
          setOpen(false);
          return;
        } catch (err) {
          setNotice(err instanceof Error ? err.message : String(err));
        } finally {
          setSendingId(null);
        }
      }
      const ok = await copyText(prompt);
      setNotice(ok ? `已复制「${recipe.title}」提示词` : '无法发送，请手动复制');
    },
    [sendPrompt, templateId, topic],
  );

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
        {artifacts.length > 0 && (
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
            {artifacts.length}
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
                  {notice && <span className="adk-badge adk-badge-accent">{notice}</span>}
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
              <div className="adk-scroll-area" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <input
                  type="text"
                  className="adk-input"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="输入本轮创作主题（可选）"
                />
                <PptTemplatePicker value={templateId} onChange={setTemplateId} />

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 10 }}>
                  {CRAFT_RECIPES.map((recipe) => (
                    <button
                      key={recipe.id}
                      type="button"
                      disabled={sendingId === recipe.id}
                      onClick={() => void handleSendRecipe(recipe)}
                      style={{
                        textAlign: 'left',
                        padding: 12,
                        borderRadius: 10,
                        border: '1px solid var(--adk-border)',
                        background: 'var(--adk-surface)',
                        color: 'var(--adk-ink)',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 5,
                      }}
                    >
                      <span style={{ color: 'var(--adk-accent)', fontSize: 11, fontWeight: 600 }}>
                        {recipe.badge}
                      </span>
                      <strong style={{ fontSize: 13 }}>{recipe.title}</strong>
                      <span style={{ fontSize: 11.5, color: 'var(--adk-muted)' }}>{recipe.subtitle}</span>
                    </button>
                  ))}
                </div>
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
  sendPrompt?: (text: string) => Promise<void>;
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
  sendPrompt,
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
  const [topic, setTopic] = useState('');
  const [templateId, setTemplateId] = useState<PptTemplateId>();
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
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

  const handleSendRecipe = useCallback(
    async (recipe: CraftRecipe) => {
      const prompt = buildRecipePrompt(recipe, topic, templateId);
      if (sendPrompt) {
        setSendingId(recipe.id);
        setNotice(null);
        try {
          await sendPrompt(prompt);
          setNotice(`已发送「${recipe.title}」指令，等待 AI 生成…`);
          setTimeout(() => void refresh(), 1800);
          return;
        } catch (err) {
          setNotice(err instanceof Error ? err.message : String(err));
        } finally {
          setSendingId(null);
        }
      }
      const ok = await copyText(prompt);
      setNotice(ok ? `已复制「${recipe.title}」提示词` : '无法发送，请手动复制');
    },
    [refresh, sendPrompt, templateId, topic],
  );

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
        <div className="adk-scroll-area" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div>
              <strong style={{ fontSize: 13 }}>在当前对话快速创作</strong>
              <div style={{ fontSize: 11.5, color: 'var(--adk-muted)', marginTop: 2 }}>
                生成后直接在此右侧栏实时预览与批注
              </div>
            </div>
            {notice && <span className="adk-badge adk-badge-accent">{notice}</span>}
          </div>

          <input
            type="text"
            className="adk-input"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="输入创作主题（可选）"
          />

          <PptTemplatePicker value={templateId} onChange={setTemplateId} />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 10 }}>
            {CRAFT_RECIPES.map((recipe) => (
              <div
                key={recipe.id}
                style={{
                  padding: 12,
                  borderRadius: 11,
                  border: '1px solid var(--adk-border)',
                  background: 'var(--adk-surface)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  boxShadow: 'var(--adk-shadow-sm)',
                }}
              >
                <span style={{ color: 'var(--adk-accent)', display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11, fontWeight: 600 }}>
                  <KindGlyph kind={recipe.id} size={12} />
                  {recipe.badge}
                </span>
                <strong style={{ fontSize: 13 }}>{recipe.title}</strong>
                <span style={{ fontSize: 11.5, color: 'var(--adk-muted)', lineHeight: 1.45, flex: 1 }}>
                  {recipe.subtitle}
                </span>
                <button
                  type="button"
                  className="adk-btn adk-btn-primary adk-btn-sm"
                  disabled={sendingId === recipe.id}
                  onClick={() => void handleSendRecipe(recipe)}
                >
                  {sendingId === recipe.id ? '发送中…' : sendPrompt ? '发送生成' : '复制模板'}
                </button>
              </div>
            ))}
          </div>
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
