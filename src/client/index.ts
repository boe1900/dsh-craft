import type { Context } from '@deepseek-ai/cordis';
import type { UseChat } from '@deepseek-ai/dsh-client-ui-chat/client';
import type { ToolCallViewProps } from '@deepseek-ai/dsh-client-ui-tool/client';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { CRAFT_TOOLS } from '../shared/protocol.js';
import { ArtifactCard, type ArtifactSummaryMeta } from './components/ArtifactCard.js';
import {
  CraftComposerControl,
  CraftRightSidebarTab,
  CraftStudioPanel,
} from './components/CraftStudioPanel.js';
import { WorkspaceSurface } from './components/WorkspaceModal.js';
import { createCraftClient, type RpcCaller } from './hooks/useArtifactSync.js';
import { ensureCraftStyles } from './styles.js';

export const isPlugin = true;
export const name = 'dsh-craft';
export const inject = ['slots'];

function parseMetaFromProps(props: ToolCallViewProps): ArtifactSummaryMeta {
  if (props.phase === 'result' && props.block.meta && typeof props.block.meta === 'object') {
    const m = props.block.meta as Record<string, unknown>;
    if (typeof m.artifactId === 'string') {
      return {
        artifactId: m.artifactId,
        kind: String(m.kind ?? 'artifact'),
        title: String(m.title ?? m.artifactId),
        rev: typeof m.rev === 'number' ? m.rev : undefined,
        itemCount: typeof m.itemCount === 'number' ? m.itemCount : undefined,
        openComments: typeof m.openComments === 'number' ? m.openComments : undefined,
        warningCount: typeof m.warningCount === 'number' ? m.warningCount : undefined,
      };
    }
  }

  const rawArgs =
    props.phase !== 'preparing' && props.block.arguments && typeof props.block.arguments === 'object'
      ? (props.block.arguments as Record<string, unknown>)
      : {};
  const payload =
    rawArgs.payload && typeof rawArgs.payload === 'object'
      ? (rawArgs.payload as Record<string, unknown>)
      : {};

  return {
    artifactId: String(rawArgs.artifactId ?? rawArgs.id ?? ''),
    kind: String(
      rawArgs.kind ?? payload.kind ??
        (props.toolName.includes('slides')
          ? 'slides'
          : props.toolName.includes('doc')
            ? 'document'
            : props.toolName.includes('whiteboard')
              ? 'whiteboard'
              : props.toolName.includes('html')
                ? 'html'
                : 'artifact'),
    ),
    title: String(rawArgs.title ?? rawArgs.artifactId ?? props.toolName),
  };
}

function mountAudienceMirrorIfRequested(rpc?: RpcCaller): void {
  if (typeof window === 'undefined' || !rpc) return;
  const params = new URLSearchParams(window.location.search);
  const artifactId = params.get('craft-audience');
  const sessionId = params.get('sessionId') ?? 'default';
  if (!artifactId || document.getElementById('adk-audience-root')) return;

  const index = Number(params.get('slide'));
  const container = document.createElement('div');
  container.id = 'adk-audience-root';
  document.body.appendChild(container);
  createRoot(container).render(React.createElement(WorkspaceSurface, {
    artifactId,
    client: createCraftClient(rpc, sessionId),
    audienceSlideIndex: Number.isInteger(index) && index >= 0 ? index : 0,
  }));
}

type SlotRegistry = {
  inject(name: string, factory: () => () => void): void;
  register(
    spec: {
      name: string;
      key?: string;
      id?: string;
      order?: number;
      label?: () => string;
      inject?: (sessionId: string) => Record<string, unknown>;
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    component: React.FC<any>,
  ): () => void;
};

type DraftOptions = { prompt: string; whenDraftExists: 'append' };

type SessionsServiceLike = {
  binding?(id: string): unknown;
  scope?(id: string): {
    get?(key: string): {
      input?: { requestDraftInitialization?(binding: unknown, options: DraftOptions): 'applied' | 'preserved' | 'blocked' };
    } | undefined;
  } | undefined;
};

type UiWorkspaceServiceLike = {
  startSession?(
    workspaceId?: string,
    options?: { prompt?: string; whenDraftExists?: 'replace' | 'append' | 'keep' },
  ): void;
};

type LayoutServiceLike = {
  selectPanel?(panelId: string | null): void;
};

type SidebarRightServiceLike = {
  openTab?(kind: string, options?: { params?: Record<string, unknown> }): void;
  active?(): { kind: string } | undefined;
  toggleExpanded?(): void;
};

type SidebarRightTabsServiceLike = {
  register?(def: {
    id: string;
    kind: string;
    priority?: 'extension' | 'builtin' | 'fallback';
    title: (address: string) => string;
    guide?: ReadonlyArray<{
      id: string;
      order: number;
      title: () => string;
      description?: () => string;
    }>;
  }): () => void;
};

const CRAFT_RIGHT_TAB_ID = 'dsh-craft';
const CRAFT_RIGHT_TAB_KIND = 'craft';

function CraftSidebarIcon(props: { size?: number }): React.ReactElement {
  const size = props?.size ?? 18;
  return React.createElement(
    'svg',
    {
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: 1.6,
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    },
    React.createElement('rect', { x: 3, y: 4, width: 18, height: 14, rx: 2.5 }),
    React.createElement('path', { d: 'M8 21h8' }),
    React.createElement('path', { d: 'M12 18v3' }),
    React.createElement('path', { d: 'M8 9h4' }),
    React.createElement('path', { d: 'M8 13h8' }),
  );
}

function syncCraftThemeAttr(colorScheme?: string): void {
  if (typeof document === 'undefined' || !document.documentElement) return;
  const docEl = document.documentElement;
  let dark = colorScheme === 'dark';
  if (!colorScheme) {
    const htmlTheme = typeof docEl.getAttribute === 'function' ? docEl.getAttribute('data-theme') : null;
    if (htmlTheme === 'dark' || docEl.classList?.contains?.('dark')) {
      dark = true;
    } else if (htmlTheme === 'light') {
      dark = false;
    } else if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
  }
  if (docEl.dataset) {
    docEl.dataset.craftTheme = dark ? 'dark' : 'light';
  } else if (typeof docEl.setAttribute === 'function') {
    docEl.setAttribute('data-craft-theme', dark ? 'dark' : 'light');
  }
}

export function apply(ctx: Context): void {
  ensureCraftStyles();
  syncCraftThemeAttr();

  let connectionSvc = (ctx as unknown as {
    get?(k: string): { rpc?: RpcCaller } | undefined;
  }).get?.('connection');
  if (connectionSvc?.rpc) {
    mountAudienceMirrorIfRequested(connectionSvc.rpc);
  }

  const slots = (ctx as unknown as { slots?: SlotRegistry }).slots;
  if (!slots) return;

  let sessionsSvc: SessionsServiceLike | undefined;
  let uiWorkspaceSvc: UiWorkspaceServiceLike | undefined;
  let layoutSvc: LayoutServiceLike | undefined;
  let sidebarRightSvc: SidebarRightServiceLike | undefined;

  const getRpc = (): RpcCaller | undefined =>
    (connectionSvc ??
      (ctx as unknown as { get?(k: string): { rpc?: RpcCaller } | undefined }).get?.('connection'))
      ?.rpc;

  const getSidebarRight = (): SidebarRightServiceLike | undefined =>
    sidebarRightSvc ??
    (ctx as unknown as { get?(k: string): SidebarRightServiceLike | undefined }).get?.(
      'sidebarRight',
    );

  const buildFillDraft = (sessionId: string): ((prompt: string) => void) | undefined => {
    const sess =
      sessionsSvc ??
      (ctx as unknown as { get?(k: string): SessionsServiceLike | undefined }).get?.('sessions');
    const binding = sess?.binding?.(sessionId);
    const input = sess?.scope?.(sessionId)?.get?.('conversation')?.input;
    if (!sess || !binding || !input?.requestDraftInitialization) return undefined;
    return (prompt: string) => {
      if (sess.binding?.(sessionId) !== binding) {
        throw new Error('当前会话状态已失效，请重新打开');
      }
      const result = input.requestDraftInitialization?.(binding, { prompt, whenDraftExists: 'append' });
      if (result !== 'applied') {
        throw new Error('当前草稿暂时无法更新，请稍后再试');
      }
    };
  };

  const maybeInject = (ctx as unknown as {
    inject?(deps: string[], cb: (c: Record<string, unknown>) => void): void;
  }).inject;
  if (typeof maybeInject === 'function') {
    try {
      maybeInject.call(ctx, ['connection'], (c) => {
        connectionSvc = c.connection as { rpc?: RpcCaller } | undefined;
        mountAudienceMirrorIfRequested(connectionSvc?.rpc);
      });
      maybeInject.call(ctx, ['sessions'], (c) => {
        sessionsSvc = c.sessions as SessionsServiceLike | undefined;
      });
      maybeInject.call(ctx, ['uiWorkspace'], (c) => {
        uiWorkspaceSvc = c.uiWorkspace as UiWorkspaceServiceLike | undefined;
      });
      maybeInject.call(ctx, ['layout'], (c) => {
        layoutSvc = c.layout as LayoutServiceLike | undefined;
      });
      maybeInject.call(ctx, ['sidebarRight'], (c) => {
        sidebarRightSvc = c.sidebarRight as SidebarRightServiceLike | undefined;
      });
      maybeInject.call(ctx, ['theme'], (c) => {
        const themeSvc = c.theme as { getTheme?(): { active?: { colorScheme?: string } } } | undefined;
        syncCraftThemeAttr(themeSvc?.getTheme?.()?.active?.colorScheme);
        const onFn = (ctx as unknown as { on?(evt: string, cb: () => void): void }).on;
        if (typeof onFn === 'function') {
          onFn.call(ctx, 'theme/change', () => {
            syncCraftThemeAttr(themeSvc?.getTheme?.()?.active?.colorScheme);
          });
        }
      });
      maybeInject.call(ctx, ['sidebarRightTabs'], (c) => {
        const tabs = c.sidebarRightTabs as SidebarRightTabsServiceLike | undefined;
        const effectFn = (c as unknown as { effect?(cb: () => () => void, label?: string): void }).effect;
        if (!tabs?.register) return;
        const registerTab = () =>
          tabs.register!({
            id: CRAFT_RIGHT_TAB_ID,
            kind: CRAFT_RIGHT_TAB_KIND,
            priority: 'extension',
            title: () => 'Craft 工作台',
            guide: [
              {
                id: 'craft-workspace',
                order: 15,
                title: () => 'Craft 工作台',
                description: () => '在右侧边栏分屏预览、批注与调参当前对话的交互产物',
              },
            ],
          });
        if (typeof effectFn === 'function') {
          effectFn.call(c, registerTab, 'dsh-craft: right sidebar tab type');
        } else {
          registerTab();
        }
      });
    } catch {
      // Optional UI services absent in minimal test harnesses.
    }
  }

  const makeToolInjection = (sessionId: string) => {
    const rpc = getRpc();
    const sr = getSidebarRight();
    return {
      craftClient: rpc ? createCraftClient(rpc, sessionId) : null,
      openInRightSidebar: sr?.openTab
        ? (artifactId: string) => {
            sr.openTab?.(CRAFT_RIGHT_TAB_KIND, { params: { artifactId } });
          }
        : undefined,
    };
  };

  for (const toolName of CRAFT_TOOLS) {
    slots.inject('tool.call.toolview', () =>
      slots.register(
        {
          name: 'tool.call.toolview',
          key: toolName,
          inject: makeToolInjection,
        },
        (
          props: ToolCallViewProps & {
            craftClient?: ReturnType<typeof createCraftClient> | null;
            openInRightSidebar?: (artifactId: string) => void;
          },
        ) => {
          const meta = parseMetaFromProps(props);
          const isError = props.phase === 'result' && Boolean(props.block.isError);
          if (props.toolName === 'artifact_ppt_master' && props.phase !== 'preparing' && !isError) {
            const args = props.block.arguments as { artifactId?: string; previewOnly?: boolean } | undefined;
            if (args?.artifactId && args.previewOnly === true) {
              const status = meta.itemCount ? `已预览 ${meta.itemCount} 页` : '正在更新 PPT 预览…';
              return React.createElement('small', { className: 'adk-root adk-tabular', role: 'status' }, status);
            }
          }
          return React.createElement(ArtifactCard, {
            client: props.craftClient ?? null,
            meta,
            phase: props.phase,
            isError,
            onOpenInRightSidebar: props.openInRightSidebar,
          });
        },
      ),
    );
  }

  // Native DSH Right Sidebar Tab Body (split-pane side-by-side workspace)
  slots.inject('sidebar.right.pane.tab', () =>
    slots.register(
      {
        name: 'sidebar.right.pane.tab',
        key: CRAFT_RIGHT_TAB_ID,
        inject: (sessionId: string) => ({
          sessionId,
          rpc: getRpc(),
          onFillDraft: buildFillDraft(sessionId),
        }),
      },
      (props: {
        sessionId: string;
        rpc?: RpcCaller;
        onFillDraft?: (prompt: string) => void;
        useTabInfo?: () => { tab?: { navigation?: { params?: Record<string, unknown> } } };
      }) =>
        React.createElement(CraftRightSidebarTab, {
          sessionId: props.sessionId,
          rpc: props.rpc,
          onFillDraft: props.onFillDraft,
          useTabInfo: props.useTabInfo,
        }),
    ),
  );

  // 1. Global Left Sidebar + Main Studio Panel (mirrors dsh-guizang-design's entry pattern)
  slots.inject('sidebar.panellist', () =>
    slots.register(
      {
        name: 'sidebar.panellist',
        id: 'craft',
        order: 7,
        label: () => 'Craft 工作台',
      },
      CraftSidebarIcon,
    ),
  );

  slots.inject('main', () =>
    slots.register(
      {
        name: 'main',
        key: 'craft',
      },
      () => {
        const ws =
          uiWorkspaceSvc ??
          (ctx as unknown as { get?(k: string): UiWorkspaceServiceLike | undefined }).get?.('uiWorkspace');
        const lay =
          layoutSvc ??
          (ctx as unknown as { get?(k: string): LayoutServiceLike | undefined }).get?.('layout');
        return React.createElement(CraftStudioPanel, {
          rpc: getRpc(),
          onFillDraft: ws?.startSession
            ? (prompt: string) => {
                ws.startSession?.(undefined, {
                  prompt,
                  whenDraftExists: 'append',
                });
                lay?.selectPanel?.(null);
              }
            : undefined,
        });
      },
    ),
  );

  // 2. Session Composer Toolbar Entry -> opens native DSH Right Sidebar
  slots.inject('conversation.input.left', () =>
    slots.register(
      {
        name: 'conversation.input.left',
        id: 'dsh-craft',
        order: 20,
        inject: (sessionId: string) => {
          const lay =
            layoutSvc ??
            (ctx as unknown as { get?(k: string): LayoutServiceLike | undefined }).get?.('layout');
          const sr = getSidebarRight();
          return {
            sessionId,
            rpc: getRpc(),
            onFillDraft: buildFillDraft(sessionId),
            onOpenStudioPanel: lay?.selectPanel
              ? () => lay.selectPanel?.('craft')
              : undefined,
            onOpenRightSidebar: sr?.openTab
              ? () => {
                  if (sr.active?.()?.kind === CRAFT_RIGHT_TAB_KIND && sr.toggleExpanded) {
                    sr.toggleExpanded();
                  } else {
                    sr.openTab?.(CRAFT_RIGHT_TAB_KIND);
                  }
                }
              : undefined,
          };
        },
      },
      (props: {
        sessionId: string;
        rpc?: RpcCaller;
        useChat?: UseChat;
        onFillDraft?: (prompt: string) => void;
        onOpenStudioPanel?: () => void;
        onOpenRightSidebar?: () => void;
      }) =>
        React.createElement(CraftComposerControl, {
          sessionId: props.sessionId,
          rpc: props.rpc,
          useChat: props.useChat,
          onFillDraft: props.onFillDraft,
          onOpenStudioPanel: props.onOpenStudioPanel,
          onOpenRightSidebar: props.onOpenRightSidebar,
        }),
    ),
  );
}

export { ArtifactCard, CraftComposerControl, CraftRightSidebarTab, CraftStudioPanel };
