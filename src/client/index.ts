import type { Context } from '@deepseek-ai/cordis';
import type { ToolCallViewProps } from '@deepseek-ai/dsh-client-ui-tool/client';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { ARTIDECK_TOOLS } from '../shared/protocol.js';
import { ArtifactCard, type ArtifactSummaryMeta } from './components/ArtifactCard.js';
import { PresenterView } from './components/PresenterView.js';
import { createArtideckClient, type RpcCaller } from './hooks/useArtifactSync.js';
import { ensureArtideckStyles } from './styles.js';

export const inject = ['slots', 'connection'];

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
  const artifactId = params.get('artideck-audience');
  const sessionId = params.get('sessionId') ?? 'default';
  if (!artifactId) return;

  const client = createArtideckClient(rpc, sessionId);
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

export function apply(ctx: Context): void {
  ensureArtideckStyles();

  const connection = (ctx as unknown as {
    connection?: { rpc?: RpcCaller };
  }).connection;
  mountAudienceMirrorIfRequested(connection?.rpc);

  const slots = (ctx as unknown as {
    slots?: {
      inject(name: string, factory: () => () => void): void;
      register(
        spec: {
          name: string;
          key: string;
          inject?: (sessionId: string) => Record<string, unknown>;
        },
        component: React.FC<
          ToolCallViewProps & {
            artideckClient?: ReturnType<typeof createArtideckClient> | null;
          }
        >,
      ): () => void;
    };
  }).slots;

  if (!slots) return;

  const makeInjection = (sessionId: string) => ({
    artideckClient: connection?.rpc ? createArtideckClient(connection.rpc, sessionId) : null,
  });

  for (const toolName of ARTIDECK_TOOLS) {
    slots.inject('tool.call.toolview', () =>
      slots.register(
        {
          name: 'tool.call.toolview',
          key: toolName,
          inject: makeInjection,
        },
        (props) => {
          const meta = parseMetaFromProps(props);
          const isError = props.phase === 'result' && Boolean(props.block.isError);
          return React.createElement(ArtifactCard, {
            client: props.artideckClient ?? null,
            meta,
            phase: props.phase,
            isError,
          });
        },
      ),
    );
  }
}

export { ArtifactCard };
