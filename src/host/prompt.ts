import type { Context } from '@deepseek-ai/cordis';

export const CRAFT_PROMPT_SECTION = `## dsh-craft 交互式产物

按用户要交付的产物选型。\`document\` 用于说明和评审，\`whiteboard\` 用于画结构和流程，\`html\` 用于可交互页面，\`slides\` 用于演示。普通请求只读取必要证据，直接生成选定产物。

- 用户明确要白板时，用 \`artifact_create({kind:"whiteboard", title:"白板标题"})\` 打开卡片并获取 Excalidraw 示例。用 DSH 的 \`write\` 将主画布写入返回的 \`draftPath\`，按返回的 \`artifact_patch_whiteboard\` 调用发布。需要多页时，每页写一份草稿，传独立的 \`pageId\` 和最新的 \`snapshotRev\`。修改已有白板时，用 \`artifact_get({artifactId, view:"feedback"})\` 取路径和版本，再读对应页面，保留现有元素 ID 和用户编辑。
- 创建 HTML 或幻灯片时，用 \`artifact_create\` 的顶层 \`kind\` 和 \`title\` 打开卡片并获取格式和 \`draftPath\`。用宿主文件工具写草稿，按返回的发布调用传 \`sourceFile\` 和 \`snapshotRev\`。白板、HTML 或幻灯片已有完整原生文件时，创建时可直接传 \`sourceFile\`。
- 用户选择 ppt-master 时，用 \`artifact_ppt_master({title:"演示标题"})\` 初始化项目。需要 PowerPoint 原生图表或表格时加 \`nativeChartsAndTables:true\`。材料齐全时，按返回的封面草稿直接写入 \`coverPath\`，立即用 \`coverPublishArgs\` 发布封面。图表或流程页按需用一次 \`artifact_ppt_master({references:["chart","flow"]})\` 取相关上游规范。其余页面写入 \`svgDir\` 并补齐 \`rosterPath\` 后，用预览结果返回的 \`exportArgs\` 编译整稿。
- 长文档先用 \`artifact_create\` 的顶层 \`kind:"document"\`、\`title\` 和短 \`outline\` 打开，再写 \`draftXmlPath\`，用 \`artifact_patch_doc\` 的 \`xmlFile\` 和 \`snapshotRev\` 发布。格式按需查 \`artifact_doc_guide\`。Mermaid 用一块 \`<mermaid id="..."><![CDATA[...]]></mermaid>\`，首行写真实图类型，后续各语句分行。不要加 Markdown 围栏。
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
