import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { Artifact } from '../../shared/schema.js';
import { createCraftClient, type CraftClientApi, type RpcCaller } from '../hooks/useArtifactSync.js';
import { renderBodyPortal } from '../utils/portal.js';
import { PresenterView } from './PresenterView.js';
import { WorkspaceModal, WorkspaceSurface } from './WorkspaceModal.js';

export interface CraftRecipe {
  id: Artifact['payload']['kind'];
  badge: string;
  title: string;
  subtitle: string;
  highlights: string[];
  defaultTopic: string;
  template: string;
}

export const CRAFT_RECIPES: readonly CraftRecipe[] = [
  {
    id: 'slides',
    badge: 'SLIDES',
    title: 'Slides 演示文稿',
    subtitle: '8~12 页结构化演示稿 · 双屏演说者视图 · 一键导出 PPTX / PDF',
    highlights: ['演说者提词器 & 倒计时', '激光笔 & 画笔批注', '可编辑 PPTX + PDF 导出'],
    defaultTopic: 'DeepSeek Harness 插件架构与实战',
    template:
      '请围绕「{{TOPIC}}」设计一份 8 页 Slides 演示文稿：使用深色现代科技风格，每页结构简洁清晰、信息密度适中并附带演说者备注（notes），使用 Craft Slides 工具展示。',
  },
  {
    id: 'artboard',
    badge: 'ARTBOARD',
    title: 'Artboard 方案对比看板',
    subtitle: '多套 HTML/UI 视觉变体同屏并排比较 · Pin 定点批注迭代',
    highlights: ['2~3 套方案同屏对比', '屏幕右上角精准打点批注', '一键采纳并通知 Agent 精修'],
    defaultTopic: 'AI 智能体工作台首页仪表盘',
    template:
      '请为「{{TOPIC}}」设计 3 套不同视觉方向的 HTML 界面原型方案（极简瑞士网格风、深色专业控制台风、温暖编辑杂志风），并使用 Craft Artboard 工具同屏并排展示供我挑选与批注。',
  },
  {
    id: 'html',
    badge: 'HTML BENCH',
    title: 'HTML Bench 交互调参台',
    subtitle: '独立运行态交互原型 · Live CSS/状态滑块微调 · Console 自动回传',
    highlights: ['实时滑块 & 配色调参', '内置运行时错误监控', '改动差异自动同步给模型'],
    defaultTopic: '实时收益预测交互计算器',
    template:
      '请构建一个「{{TOPIC}}」的独立交互式 HTML 原型，在 `<style>` 或配置中声明核心色彩、圆角、间距等可调参数（@tweak），并通过 Craft HTML Bench 工具展示以便我实时拖动调参。',
  },
  {
    id: 'document',
    badge: 'DOCUMENT',
    title: 'Document 结构化长文档',
    subtitle: 'PRD / 技术设计书 / 调研报告 · 逐段批注 · 清晰排版与 PDF 导出',
    highlights: ['按段落/标题精确定位批注', '所见即所得长文阅读器', '支持单页印刷级 PDF 导出'],
    defaultTopic: 'Craft 交互式工作区系统设计方案',
    template:
      '请撰写一份结构清晰的《{{TOPIC}}》设计评审文档，包含背景目标、核心架构、关键流程与风险评估四个章节，使用 Craft Document 工具展示以便我逐节审核与批注。',
  },
  {
    id: 'verify',
    badge: 'VERIFY',
    title: 'Verify 验收与 QA 看板',
    subtitle: '逐条核对交付声明、检查命令/测试证据与已知 Gap 缺口',
    highlights: ['声明 × 证据矩阵核验', '自动标出未验证的 Gap', '一键退回修复或确认通过'],
    defaultTopic: '当前仓库核心功能与构建质量检查',
    template:
      '请对「{{TOPIC}}」进行系统性检查，整理已完成特性、运行验证命令并收集真实输出证据与潜在 Gap，通过 Craft Verify 工具输出一份可逐条核验的 QA 验收报告。',
  },
];

export function buildRecipePrompt(recipe: CraftRecipe, customTopic: string): string {
  const topic = customTopic.trim() || recipe.defaultTopic;
  return recipe.template.replace('{{TOPIC}}', topic);
}

const KIND_LABELS: Record<string, string> = {
  slides: 'Slides',
  artboard: 'Artboard',
  html: 'HTML Bench',
  document: 'Document',
  verify: 'Verify',
};

function getItemCount(artifact: Artifact): number {
  const p = artifact.payload;
  switch (p.kind) {
    case 'slides':
      return p.slides.length;
    case 'artboard':
      return p.variants.length;
    case 'document':
      return p.blocks.length;
    case 'verify':
      return p.claims.length;
    case 'html':
      return 1;
  }
}

function getOpenComments(artifact: Artifact): number {
  return artifact.comments.filter((c) => c.status === 'open').length;
}

function formatTime(iso: string): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return iso;
  return new Date(ms).toLocaleString();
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
          onClose={onClosePresenter}
        />
      )}
    </>
  );
};

interface ArtifactGalleryListProps {
  artifacts: Artifact[];
  loading: boolean;
  error: string | null;
  emptyText: string;
  onOpenWorkspace: (artifact: Artifact) => void;
  onOpenPresenter: (artifact: Artifact) => void;
}

const ArtifactGalleryList: React.FC<ArtifactGalleryListProps> = ({
  artifacts,
  loading,
  error,
  emptyText,
  onOpenWorkspace,
  onOpenPresenter,
}) => {
  if (loading && artifacts.length === 0) {
    return <div className="adk-studio-empty">正在加载 Artifacts 作品列表…</div>;
  }
  if (error) {
    return <div className="adk-studio-empty adk-studio-error">加载失败：{error}</div>;
  }
  if (artifacts.length === 0) {
    return <div className="adk-studio-empty">{emptyText}</div>;
  }
  return (
    <div className="adk-studio-artifacts">
      {artifacts.map((art) => {
        const openComments = getOpenComments(art);
        return (
          <div key={`${art.sessionId}:${art.id}`} className="adk-studio-art-card">
            <div className="adk-studio-art-top">
              <span className="adk-pill">{KIND_LABELS[art.payload.kind] ?? art.payload.kind}</span>
              <span className="adk-studio-meta">rev {art.rev}</span>
            </div>
            <div className="adk-studio-art-title" title={art.title}>
              {art.title}
            </div>
            <div className="adk-studio-meta">
              {getItemCount(art)} 项内容 · {openComments} 条待处理批注
            </div>
            <div className="adk-studio-meta" title={art.updatedAt}>
              更新于 {formatTime(art.updatedAt)}
            </div>
            <div className="adk-studio-art-actions">
              <button
                type="button"
                className="adk-btn adk-btn-primary"
                onClick={() => onOpenWorkspace(art)}
              >
                打开工作区
              </button>
              {art.payload.kind === 'slides' && (
                <button
                  type="button"
                  className="adk-btn"
                  onClick={() => onOpenPresenter(art)}
                >
                  直接放映
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export interface CraftStudioPanelProps {
  rpc?: RpcCaller;
  onStartSession?: (prompt: string) => void;
}

export const CraftStudioPanel: React.FC<CraftStudioPanelProps> = ({ rpc, onStartSession }) => {
  const [topic, setTopic] = useState('');
  const [kindFilter, setKindFilter] = useState<string>('all');
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [openWorkspaceArt, setOpenWorkspaceArt] = useState<Artifact | null>(null);
  const [openPresenterArt, setOpenPresenterArt] = useState<Artifact | null>(null);

  const studioClient = useMemo(
    () => (rpc ? createCraftClient(rpc, '') : null),
    [rpc],
  );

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

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2600);
  }, []);

  const filteredArtifacts = useMemo(
    () =>
      kindFilter === 'all'
        ? artifacts
        : artifacts.filter((a) => a.payload.kind === kindFilter),
    [artifacts, kindFilter],
  );

  const handleLaunchRecipe = useCallback(
    async (recipe: CraftRecipe) => {
      const prompt = buildRecipePrompt(recipe, topic);
      if (onStartSession) {
        onStartSession(prompt);
        showToast(`已创建对话并填入「${recipe.title}」提示词`);
        return;
      }
      const copied = await copyText(prompt);
      showToast(copied ? '已复制提示词，可粘贴到任意对话发送' : '请复制模板后在对话中使用');
    },
    [onStartSession, showToast, topic],
  );

  const handleCopyRecipe = useCallback(
    async (recipe: CraftRecipe) => {
      const prompt = buildRecipePrompt(recipe, topic);
      const ok = await copyText(prompt);
      showToast(ok ? `已复制「${recipe.title}」提示词` : '浏览器未授权剪贴板复制');
    },
    [showToast, topic],
  );

  return (
    <div className="adk-studio">
      <div className="adk-studio-inner">
        <div className="adk-studio-header">
          <div>
            <div className="adk-studio-brand">
              <span className="adk-pill">CRAFT STUDIO</span>
              <h1 className="adk-studio-title">DSH Craft 交互式创作工作台</h1>
            </div>
            <p className="adk-studio-subtitle">
              选择一个创作模式即可带入提示词开新对话，或直接打开历史会话中已生成的交互式 Artifact（Slides / Artboard / HTML Bench / Document / Verify）。
            </p>
          </div>
          <div className="adk-studio-header-actions">
            {toast && <span className="adk-studio-toast">{toast}</span>}
            <button type="button" className="adk-btn" onClick={() => void loadArtifacts()}>
              刷新作品库
            </button>
          </div>
        </div>

        <section className="adk-studio-section">
          <div className="adk-studio-section-head">
            <div>
              <h2>5 大交互式创作模式</h2>
              <p>先填一个主题（可选），再点击卡片即可在新对话输入框填入完整 Craft 指令。</p>
            </div>
            <input
              type="text"
              className="adk-studio-topic-input"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="输入创作主题（例如：Q3 技术架构复盘、新品落地页设计）"
            />
          </div>

          <div className="adk-studio-recipes">
            {CRAFT_RECIPES.map((recipe) => (
              <div key={recipe.id} className="adk-studio-recipe-card">
                <div className="adk-studio-art-top">
                  <span className="adk-pill">{recipe.badge}</span>
                </div>
                <div className="adk-studio-recipe-title">{recipe.title}</div>
                <div className="adk-studio-recipe-sub">{recipe.subtitle}</div>
                <ul className="adk-studio-highlights">
                  {recipe.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
                <div className="adk-studio-art-actions">
                  <button
                    type="button"
                    className="adk-btn adk-btn-primary"
                    onClick={() => void handleLaunchRecipe(recipe)}
                  >
                    {onStartSession ? '开新对话使用' : '复制提示词'}
                  </button>
                  {onStartSession && (
                    <button
                      type="button"
                      className="adk-btn"
                      onClick={() => void handleCopyRecipe(recipe)}
                    >
                      复制提示词
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="adk-studio-section">
          <div className="adk-studio-section-head">
            <div>
              <h2>已生成的 Artifacts 作品库 ({artifacts.length})</h2>
              <p>保存在当前工作区 `.dsh-artifacts/` 目录下的持久化工件，支持跨会话随时继续编辑或放映。</p>
            </div>
            <div className="adk-studio-filters">
              {(['all', 'slides', 'artboard', 'html', 'document', 'verify'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={kindFilter === k ? 'adk-btn adk-btn-primary' : 'adk-btn'}
                  onClick={() => setKindFilter(k)}
                >
                  {k === 'all' ? '全部' : KIND_LABELS[k]}
                </button>
              ))}
            </div>
          </div>

          <ArtifactGalleryList
            artifacts={filteredArtifacts}
            loading={loading}
            error={error}
            emptyText="当前工作区暂无已保存的 Craft Artifact。点击上方任意创作模式，或在对话中让 AI 生成 Slides / 对比看板即可在此查看。"
            onOpenWorkspace={(art) => setOpenWorkspaceArt(art)}
            onOpenPresenter={(art) => setOpenPresenterArt(art)}
          />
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
  const [artifacts, setArtifacts] = useState<Artifact[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [openWorkspaceArt, setOpenWorkspaceArt] = useState<Artifact | null>(null);
  const [openPresenterArt, setOpenPresenterArt] = useState<Artifact | null>(null);

  const client = useMemo(
    () => (rpc ? createCraftClient(rpc, sessionId) : null),
    [rpc, sessionId],
  );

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
    if (open) void refresh();
  }, [open, refresh]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const handleSendRecipe = useCallback(
    async (recipe: CraftRecipe) => {
      const prompt = buildRecipePrompt(recipe, topic);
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
    [sendPrompt, topic],
  );

  return (
    <>
      <button
        type="button"
        className="adk-composer-trigger"
        title="在 DSH 右侧边栏打开 Craft 工作台"
        onClick={() => {
          if (onOpenRightSidebar) {
            onOpenRightSidebar();
          } else {
            setOpen(true);
          }
        }}
      >
        <span className="adk-composer-spark">✦</span>
        <span>Craft</span>
        {artifacts.length > 0 && <span className="adk-composer-badge">{artifacts.length}</span>}
      </button>

      {open &&
        renderBodyPortal(
          <div className="adk-modal-backdrop" onClick={() => setOpen(false)}>
            <div
              className="adk-modal adk-launcher-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="adk-modal-header">
                <div className="adk-modal-title">
                  <span className="adk-pill">CRAFT</span>
                  <span>当前会话工作台</span>
                </div>
                <div className="adk-actions">
                  {notice && <span className="adk-studio-toast">{notice}</span>}
                  {onOpenStudioPanel && (
                    <button
                      type="button"
                      className="adk-btn"
                      onClick={() => {
                        setOpen(false);
                        onOpenStudioPanel();
                      }}
                    >
                      打开 Craft 主工作台
                    </button>
                  )}
                  <button type="button" className="adk-btn" onClick={() => void refresh()}>
                    刷新
                  </button>
                  <button type="button" className="adk-btn" onClick={() => setOpen(false)}>
                    关闭
                  </button>
                </div>
              </div>

              <div className="adk-scroll-area adk-launcher-body">
                <div className="adk-studio-section">
                  <div className="adk-studio-section-head">
                    <div>
                      <h3>本会话已生成的 Artifacts ({artifacts.length})</h3>
                      <p>无需翻找聊天记录，直接在这里打开全屏工作区或 Slides 放映。</p>
                    </div>
                  </div>
                  <ArtifactGalleryList
                    artifacts={artifacts}
                    loading={loading}
                    error={error}
                    emptyText="当前对话还没有 Craft 产物，可以在下方选择一个模式直接发起创作。"
                    onOpenWorkspace={(art) => {
                      setOpen(false);
                      setOpenWorkspaceArt(art);
                    }}
                    onOpenPresenter={(art) => {
                      setOpen(false);
                      setOpenPresenterArt(art);
                    }}
                  />
                </div>

                <div className="adk-studio-section">
                  <div className="adk-studio-section-head">
                    <div>
                      <h3>在当前对话中快速发起</h3>
                      <p>输入主题后点击，立即发送给 AI 生成可交互产物。</p>
                    </div>
                    <input
                      type="text"
                      className="adk-studio-topic-input"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="输入本轮创作主题（可选）"
                    />
                  </div>
                  <div className="adk-studio-recipes adk-studio-recipes-compact">
                    {CRAFT_RECIPES.map((recipe) => (
                      <div key={recipe.id} className="adk-studio-recipe-card">
                        <div className="adk-studio-art-top">
                          <span className="adk-pill">{recipe.badge}</span>
                        </div>
                        <div className="adk-studio-recipe-title">{recipe.title}</div>
                        <div className="adk-studio-recipe-sub">{recipe.subtitle}</div>
                        <div className="adk-studio-art-actions">
                          <button
                            type="button"
                            className="adk-btn adk-btn-primary"
                            disabled={sendingId === recipe.id}
                            onClick={() => void handleSendRecipe(recipe)}
                          >
                            {sendingId === recipe.id
                              ? '发送中…'
                              : sendPrompt
                                ? '直接发送生成'
                                : '复制提示词'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>,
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
      const prompt = buildRecipePrompt(recipe, topic);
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
    [refresh, sendPrompt, topic],
  );

  return (
    <div className="adk-rightbar-shell">
      <div className="adk-rightbar-bar">
        <div className="adk-rightbar-chips">
          {artifacts.map((art) => {
            const isSelected = !createMode && activeArtifact?.id === art.id;
            return (
              <button
                key={art.id}
                type="button"
                className={isSelected ? 'adk-rightbar-chip adk-rightbar-chip-active' : 'adk-rightbar-chip'}
                title={art.title}
                onClick={() => {
                  setSelectedId(art.id);
                  setCreateMode(false);
                }}
              >
                <span>{KIND_LABELS[art.payload.kind] ?? art.payload.kind}</span>
                <span>·</span>
                <span className="adk-rightbar-chip-title">{art.title}</span>
              </button>
            );
          })}
          {artifacts.length === 0 && (
            <span className="adk-studio-meta">当前会话暂无 Artifact</span>
          )}
        </div>
        <div className="adk-actions" style={{ flexShrink: 0 }}>
          {activeArtifact?.payload.kind === 'slides' && !createMode && (
            <button
              type="button"
              className="adk-btn"
              onClick={() => setOpenPresenterArt(activeArtifact)}
            >
              直接放映
            </button>
          )}
          <button
            type="button"
            className={createMode ? 'adk-btn adk-btn-primary' : 'adk-btn'}
            onClick={() => setCreateMode((v) => !v)}
          >
            {createMode ? '返回预览' : '+ 新建'}
          </button>
          <button type="button" className="adk-btn" onClick={() => void refresh()}>
            刷新
          </button>
        </div>
      </div>

      {loading && artifacts.length === 0 ? (
        <div className="adk-scroll-area">
          <div className="adk-studio-empty">正在加载当前会话 Craft 产物…</div>
        </div>
      ) : error && artifacts.length === 0 ? (
        <div className="adk-scroll-area">
          <div className="adk-studio-empty adk-studio-error">加载失败：{error}</div>
        </div>
      ) : activeArtifact && client && !createMode ? (
        <div className="adk-rightbar-workspace">
          <WorkspaceSurface
            compact
            client={client}
            artifactId={activeArtifact.id}
            onExpandModal={() => setOpenWorkspaceArt(activeArtifact)}
          />
        </div>
      ) : (
        <div className="adk-scroll-area adk-launcher-body">
          <div className="adk-studio-section">
            <div className="adk-studio-section-head">
              <div>
                <h3>在当前对话快速创作</h3>
                <p>生成后将直接在此侧边栏实时预览与批注。</p>
              </div>
              {notice && <span className="adk-studio-toast">{notice}</span>}
            </div>
            <input
              type="text"
              className="adk-studio-topic-input"
              style={{ width: '100%', flex: 'none', boxSizing: 'border-box' }}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="输入创作主题（可选）"
            />
            <div className="adk-studio-recipes adk-studio-recipes-compact">
              {CRAFT_RECIPES.map((recipe) => (
                <div key={recipe.id} className="adk-studio-recipe-card">
                  <div className="adk-studio-art-top">
                    <span className="adk-pill">{recipe.badge}</span>
                  </div>
                  <div className="adk-studio-recipe-title">{recipe.title}</div>
                  <div className="adk-studio-recipe-sub">{recipe.subtitle}</div>
                  <div className="adk-studio-art-actions">
                    <button
                      type="button"
                      className="adk-btn adk-btn-primary"
                      disabled={sendingId === recipe.id}
                      onClick={() => void handleSendRecipe(recipe)}
                    >
                      {sendingId === recipe.id
                        ? '发送中…'
                        : sendPrompt
                          ? '直接发送生成'
                          : '复制提示词'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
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
