import type { Context } from '@deepseek-ai/cordis';

export const CRAFT_PROMPT_SECTION = `## dsh-craft 交互式产物

按用户要交付的产物选型。\`document\` 用于说明和评审，\`whiteboard\` 用于画结构和流程，\`html\` 用于可交互页面，\`slides\` 用于演示。普通请求只读取必要证据，直接生成选定产物。

- 用户明确要白板时，读完画图所需的信息就调用 \`artifact_create\`，传 \`title\` 和 \`payload: { kind: "whiteboard" }\`。按返回的 Excalidraw 示例用 DSH 的 \`write\` 写入 \`draftPath\`，再调用 \`artifact_patch_whiteboard\` 发布到卡片。默认在主画布画出关键节点和连线。改已有白板时，用 \`artifact_get({artifactId, view:"feedback"})\` 取页面路径和版本，再用 \`read\` 读取最新页面，保留现有节点 ID 和用户编辑。
- HTML 和幻灯片先调用 \`artifact_create\`，只传标题和 \`payload.kind\`，先打开卡片并拿到该类型的格式提示及 \`draftPath\`。用宿主文件工具写草稿，用创建结果指定的工具传 \`sourceFile\` 和当前 \`snapshotRev\` 发布。继续修改时只编辑对应文件，用最新返回的 \`rev\`。白板、HTML 或幻灯片已有完整原生文件时，创建时可直接传 \`sourceFile\`。
- 长文档先用 \`artifact_create\` 和短 \`outline\` 打开，再写 \`draftXmlPath\`，用 \`artifact_patch_doc\` 的 \`xmlFile\` 和 \`snapshotRev\` 发布。格式按需查 \`artifact_doc_guide\`。Mermaid 用一块 \`<mermaid id="..."><![CDATA[...]]></mermaid>\`，首行写真实图类型，后续各语句分行。不要加 Markdown 围栏。
- 收到反馈时用 \`artifact_get({artifactId, view:"feedback"})\` 获取批注、来源路径和版本。明确的小改动直接改对应位置，保留已有 ID 和人类编辑。发布时可同时回复已处理的批注。查看本次返回的诊断，定点处理实际问题。`;

export function registerCraftPrompt(ctx: Context): void {
  const sp = (ctx as unknown as {
    systemPrompt?: {
      section(def: {
        name: string;
        order: number;
        text: string;
        interpolate?: boolean;
      }): () => void;
    };
  }).systemPrompt;
  if (!sp?.section) return;

  ctx.effect(() =>
    sp.section({
      name: 'dsh-craft',
      order: 45,
      text: CRAFT_PROMPT_SECTION,
      interpolate: false,
    }),
  );
}
