import type { Context } from '@deepseek-ai/cordis';
import type { ToolCallViewProps } from '@deepseek-ai/dsh-client-ui-tool/client';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { CRAFT_TOOLS } from '../shared/protocol.js';
import { ArtifactCard, type ArtifactSummaryMeta } from './components/ArtifactCard.js';
import { CraftComposerControl, CraftStudioPanel } from './components/CraftStudioPanel.js';
import { PresenterView } from './components/PresenterView.js';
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
      payload.kind ??
        (props.toolName.includes('slides')
          ? 'slides'
          : props.toolName.includes('doc')
            ? 'document'
            : props.toolName.includes('verify')
              ? 'verify'
              : 'artboard'),
    ),
    title: String(rawArgs.title ?? rawArgs.artifactId ?? props.toolName),
  };
}

function mountAudienceMirrorIfRequested(rpc?: RpcCaller): void {
  if (typeof window === 'undefined' || !rpc) return;
  const params = new URLSearchParams(window.location.search);
  const artifactId = params.get('craft-audience');
  const sessionId = params.get('sessionId') ?? 'default';
  if (!artifactId) return;

  const client = createCraftClient(rpc, sessionId);
  void client
    .getArtifact(artifactId)
    .then((artifact) => {
      if (artifact.payload.kind !== 'slides') return;
      const host = document.createElement('div');
      host.id = 'adk-audience-root';
      document.body.appendChild(host);
      createRoot(host).render(
        React.createElement(PresenterView, {
          artifactId: artifact.id,
          title: artifact.title,
          payload: artifact.payload,
          role: 'audience',
          onClose: () => window.close(),
        }),
      );
    })
    .catch(() => {
      // Ignore standalone audience mount failure.
    });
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

type SessionsServiceLike = {
  binding?(id: string): unknown;
  scope?(id: string): { get?(key: string): { send?(text: string): Promise<void> } | undefined } | undefined;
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

export function apply(ctx: Context): void {
  ensureCraftStyles();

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

  const getRpc = (): RpcCaller | undefined =>
    (connectionSvc ??
      (ctx as unknown as { get?(k: string): { rpc?: RpcCaller } | undefined }).get?.('connection'))
      ?.rpc;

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
    } catch {
      // Optional UI services absent in minimal test harnesses.
    }
  }

  const makeToolInjection = (sessionId: string) => {
    const rpc = getRpc();
    return {
      craftClient: rpc ? createCraftClient(rpc, sessionId) : null,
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
          },
        ) => {
          const meta = parseMetaFromProps(props);
          const isError = props.phase === 'result' && Boolean(props.block.isError);
          return React.createElement(ArtifactCard, {
            client: props.craftClient ?? null,
            meta,
            phase: props.phase,
            isError,
          });
        },
      ),
    );
  }

  // 1. Global Sidebar + Main Studio Panel (mirrors dsh-guizang-design's entry pattern)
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
          onStartSession: ws?.startSession
            ? (prompt: string) => {
                ws.startSession?.(undefined, {
                  prompt,
                  whenDraftExists: 'replace',
                });
                lay?.selectPanel?.(null);
              }
            : undefined,
        });
      },
    ),
  );

  // 2. Session Composer Toolbar Entry (quick access inside active conversations)
  slots.inject('conversation.input.left', () =>
    slots.register(
      {
        name: 'conversation.input.left',
        id: 'dsh-craft',
        order: 20,
        inject: (sessionId: string) => {
          const sess =
            sessionsSvc ??
            (ctx as unknown as { get?(k: string): SessionsServiceLike | undefined }).get?.('sessions');
          const lay =
            layoutSvc ??
            (ctx as unknown as { get?(k: string): LayoutServiceLike | undefined }).get?.('layout');
          const binding = sess?.binding?.(sessionId);
          const scope = sess?.scope?.(sessionId);
          return {
            sessionId,
            rpc: getRpc(),
            sendPrompt:
              sess && binding && scope
                ? async (text: string) => {
                    if (sess.binding?.(sessionId) !== binding) {
                      throw new Error('当前会话状态已失效，请重新打开');
                    }
                    const conv = scope.get?.('conversation');
                    if (!conv?.send) {
                      throw new Error('当前会话发送接口不可用');
                    }
                    await conv.send(text);
                  }
                : undefined,
            onOpenStudioPanel: lay?.selectPanel
              ? () => lay.selectPanel?.('craft')
              : undefined,
          };
        },
      },
      (props: {
        sessionId: string;
        rpc?: RpcCaller;
        sendPrompt?: (text: string) => Promise<void>;
        onOpenStudioPanel?: () => void;
      }) =>
        React.createElement(CraftComposerControl, {
          sessionId: props.sessionId,
          rpc: props.rpc,
          sendPrompt: props.sendPrompt,
          onOpenStudioPanel: props.onOpenStudioPanel,
        }),
    ),
  );
}

export { ArtifactCard, CraftComposerControl, CraftStudioPanel };
