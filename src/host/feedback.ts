import type { Context } from '@deepseek-ai/cordis';
import { createUserMessage } from '@deepseek-ai/dsh-llm';
import type { SessionId } from '@deepseek-ai/dsh-session';
import type { Artifact, CommentAnchor, DocBlock } from '../shared/schema.js';

interface WakeableAgent {
  id?: string;
  status?: string;
  meta?: { origin?: string };
  followup?(msg: unknown): void;
  inject?(msg: unknown): void;
  steer?(msg: unknown): void;
}

function formatAnchor(anchor: CommentAnchor): string {
  switch (anchor.kind) {
    case 'slide_block': {
      const position = anchor.xRatio === undefined || anchor.yRatio === undefined ? ''
        : ` (x ${Math.round(anchor.xRatio * 100)}%, y ${Math.round(anchor.yRatio * 100)}%)`;
      const blocks = anchor.blockIds.length ? `, blocks [${anchor.blockIds.join(', ')}]` : '';
      return `slide ${anchor.slideId}${blocks}${position}`;
    }
    case 'html_page':
      return `HTML page ${anchor.route}`;
    case 'element':
      if (anchor.html) return `HTML page ${anchor.html.route}, selector ${anchor.selector}${anchor.quote ? `, text ${JSON.stringify(anchor.quote)}` : ''}`;
      return `variant ${anchor.variantId}, selector ${anchor.selector}${anchor.reactComponent ? ` (${anchor.reactComponent})` : ''}`;
    case 'block': {
      const target = anchor.target;
      if (target?.kind === 'whiteboard') {
        return `doc block ${anchor.blockId}, whiteboard ${target.artifactId}, element ${target.elementId}`;
      }
      const quote = anchor.quote ? `, quote ${JSON.stringify(anchor.quote)}` : '';
      return `doc block ${anchor.blockId}${target ? `, Mermaid element ${target.elementId}` : ''}${quote}`;
    }
    case 'whiteboard_node':
      return anchor.elementId
        ? `whiteboard page ${anchor.pageId}, element ${anchor.elementId}`
        : `whiteboard page ${anchor.pageId} (${anchor.x ?? 0}, ${anchor.y ?? 0})`;
    case 'verify_item':
      return `verify item ${anchor.itemId}`;
  }
}

export function getPendingDocumentAsks(blocks: DocBlock[]) {
  return blocks.flatMap(({ blockId, asks }) =>
    (asks ?? []).flatMap(({ askId, chosenValue, submitted }) =>
      chosenValue !== undefined && !submitted ? [{ blockId, askId, chosenValue }] : [],
    ),
  );
}

/**
 * Construct a compact, actionable feedback notice for the active Agent turn.
 */
export function buildFeedbackNoticeText(artifact: Artifact): string {
  const lines: string[] = [
    `[Craft 反馈] Artifact: "${artifact.title}" (id: ${artifact.id}, kind: ${artifact.payload.kind}, rev: ${artifact.rev})`,
  ];

  const unconsumed = artifact.pendingHumanChanges.filter((c) => c.seq > artifact.agentAckedSeq);
  if (unconsumed.length > 0) {
    lines.push(`- 用户未消费的直接编辑 (${unconsumed.length}项):`);
    for (const ch of unconsumed.slice(0, 10)) {
      lines.push(
        `  * [${ch.targetType}] ${ch.targetId}.${ch.field}: ${JSON.stringify(ch.previousValue)} -> ${JSON.stringify(ch.currentValue)}`,
      );
    }
  }

  if (artifact.payload.kind === 'artboard') {
    const p = artifact.payload;
    lines.push(`- Artboard 轮次状态: ${p.roundStatus}`);
    if (p.selectedVariantId) {
      lines.push(`- 已选方案: ${p.selectedVariantId}`);
    }
    for (const grp of p.groups) {
      if (grp.selectedVariantId) {
        lines.push(`  * 分组 "${grp.title}" (${grp.id}) 已选: ${grp.selectedVariantId}`);
      }
      if (grp.verdict && grp.verdict !== 'pending') {
        lines.push(`  * 验收组 "${grp.title}" (${grp.id}) 结论: ${grp.verdict}`);
      }
    }
    if (p.inspectorTweaks.length > 0) {
      lines.push(`- Inspector 样式微调 (${p.inspectorTweaks.length}项):`);
      for (const tw of p.inspectorTweaks.slice(0, 8)) {
        lines.push(`  * ${tw.variantId} ${tw.selector}: ${tw.property} = ${tw.toValue}`);
      }
    }
    if (p.removedElements.length > 0) {
      lines.push(`- 用户标记移除元素 (${p.removedElements.length}项):`);
      for (const rm of p.removedElements.slice(0, 8)) {
        lines.push(`  * ${rm.variantId} ${rm.selector}`);
      }
    }
  } else if (artifact.payload.kind === 'document') {
    const answered = getPendingDocumentAsks(artifact.payload.blocks);
    if (answered.length > 0) {
      lines.push(`- 文档内联问题选择 (${answered.length}项):`);
      for (const { blockId, askId, chosenValue } of answered) {
        lines.push(`  * block ${blockId} / ask ${askId}: ${chosenValue}`);
      }
    }
  } else if (artifact.payload.kind === 'verify') {
    const p = artifact.payload;
    lines.push(`- 验收总结论: ${p.overallVerdict}`);
    const rejected = p.claims.filter((c) => c.userVerdict === 'reject');
    if (rejected.length > 0) {
      lines.push(`- 人工驳回项 (${rejected.length}条):`);
      for (const c of rejected) lines.push(`  * [${c.id}] ${c.claim}`);
    }
  }

  const runtimeWarnings = artifact.diagnostics.runtimeIssues;
  if (runtimeWarnings.length > 0) {
    lines.push(`- 浏览器运行时诊断 (${runtimeWarnings.length}条):`);
    for (const w of runtimeWarnings.slice(0, 6)) {
      lines.push(`  * [${w.code}] ${w.location ?? ''} ${w.message}`.trim());
    }
  }

  const openForAgent = artifact.comments.filter(
    (c) => c.status === 'open' && c.waitingOn === 'agent',
  );
  if (openForAgent.length > 0) {
    lines.push(`- 未解决批注 (${openForAgent.length}条):`);
    for (const [idx, c] of openForAgent.entries()) {
      const latestText =
        c.replies.length > 0 ? c.replies[c.replies.length - 1]!.body : c.body;
      lines.push(
        `  ${idx + 1}. [comment_id: ${c.id} | 锚点: ${formatAnchor(c.anchor)}${c.orphan ? ' (孤儿锚点)' : ''}]: "${latestText}"`,
      );
    }
  }

  if (artifact.payload.kind === 'document') {
    lines.push(
      `调用 artifact_get({"artifactId":${JSON.stringify(artifact.id)},"view":"feedback"}) 读取待处理批注、原文块、已选项和 snapshotRev。明确的局部修改直接用 artifact_patch_doc 的 ops，修改并用 replyToComments 一次提交。需要额外上下文时，按块 ID 从 xmlPath 读取相关原文。仅需答复时用 artifact_resolve_comments。`,
    );
  } else if (artifact.payload.kind === 'slides' && artifact.payload.pptMaster) {
    lines.push('调用 artifact_get 的 feedback 视图，按 slideId 找到对应 sourcePath，修改源 SVG，再用 artifact_ppt_master 传最新 snapshotRev 编译并回复批注。');
  } else {
    lines.push(
      '请先调用 artifact_get 确认用户最新编辑与 snapshotRev，再按需调用对应增量工具更新并在完成时回复对应 comment_id。',
    );
  }
  return lines.join('\n');
}

function getOptionalService<T>(ctx: Context, serviceName: string): T | undefined {
  const getter = ctx as unknown as {
    get?(key: string): T | undefined;
    root?: { get?(key: string): T | undefined };
  };
  try {
    return getter.get?.(serviceName) ?? getter.root?.get?.(serviceName);
  } catch {
    return undefined;
  }
}

/**
 * Wake the owning DSH Agent session using followup (when idle) or inject/steer (when active).
 */
export async function deliverFeedbackWake(
  ctx: Context,
  artifact: Artifact,
): Promise<{ delivered: boolean; mode?: 'followup' | 'inject' | 'steer' }> {
  const sid = artifact.sessionId as SessionId;
  const agentsSvc = getOptionalService<{ get?(id: SessionId): WakeableAgent | undefined }>(
    ctx,
    'agents',
  );

  let agent = agentsSvc?.get?.(sid);
  if (!agent) {
    const controller = getOptionalService<{
      resolveAgent?(id: SessionId): Promise<WakeableAgent | undefined>;
    }>(ctx, 'sessionController');
    agent = await controller?.resolveAgent?.(sid);
  }

  if (!agent || agent.meta?.origin === 'subagent') {
    return { delivered: false };
  }

  const text = buildFeedbackNoticeText(artifact);
  const message = createUserMessage({
    content: [{ type: 'text', text }],
    source: {
      kind: 'user',
    },
  });

  if (agent.status === 'idle' && typeof agent.followup === 'function') {
    agent.followup(message);
    return { delivered: true, mode: 'followup' };
  }
  if (typeof agent.inject === 'function') {
    agent.inject(message);
    return { delivered: true, mode: 'inject' };
  }
  if (typeof agent.steer === 'function') {
    agent.steer(message);
    return { delivered: true, mode: 'steer' };
  }
  if (typeof agent.followup === 'function') {
    agent.followup(message);
    return { delivered: true, mode: 'followup' };
  }
  return { delivered: false };
}
