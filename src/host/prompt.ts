import type { Context } from '@deepseek-ai/cordis';

export const CRAFT_PROMPT_SECTION = `## dsh-craft 交互式产物

按用户要交付的产物选型。\`document\` 用于说明和评审，\`html\` 用于可交互页面，\`slides\` 用于演示。普通请求只读取必要证据，直接生成选定产物。

- PPT 默认根据用户描述自由设计。用户选了内置模板时，用 \`artifact_ppt_master\` 创建并传入相应 \`templateId\`。简洁白底对应 \`clean-white\`，商务蓝对应 \`business-blue\`，深色科技对应 \`dark-tech\`。按工具返回的模板说明写页面，Craft 在发布时套用共用母版。

- 创建 Markdown 文档时，用 \`artifact_create({kind:"document", title, markdown})\`。长文档可以先创建标题和初始内容，再用 \`artifact_patch_doc\` 传完整 Markdown 或工作区中的 \`.md\` 文件。文档由 docu.md Viewer 只读预览，Markdown 是唯一真源。
- 创建 HTML 或幻灯片时，用 \`artifact_create\` 的顶层 \`kind\` 和 \`title\` 打开卡片并获取格式和 \`draftPath\`。用宿主文件工具写草稿，按返回的发布调用传 \`sourceFile\` 和 \`snapshotRev\`。HTML 或幻灯片已有完整原生文件时，创建时可直接传 \`sourceFile\`。
- Markdown 文档需要图表、架构图或版式时，若当前会话的 Skill 目录包含 \`documd-visuals\`，先用 \`skill({name:"documd-visuals"})\` 加载，再按其资源目录读取相关指南和示例。若不可用，直接使用标准 Markdown。保持图形数据内联，避免引用无法随文档转发的外部资源。
- 用户选择 ppt-master 时，第一步用 \`artifact_ppt_master({title:"演示标题"})\` 初始化项目。材料齐全时，改写返回的封面草稿，用 \`coverPublishArgs\` 发布封面，再按需读取图表、可编辑数据或流程页的上游参考。需要 PowerPoint 原生图表或表格时设置 \`nativeChartsAndTables:true\`。每完成一页，把 SVG 写入 \`svgDir\`，登记到 \`rosterPath\`，立即用上次返回的 \`previewArgs\` 更新同一份 PPT，再写下一页。所有页面完成后，用最新的 \`publishArgs\` 校验并发布整稿。PPTX 通过 Craft 界面按需导出。用户要求交付 PPTX 时，在整稿发布调用加 \`exportPptx:true\`，直接交付返回的 \`pptxPath\`。
- Markdown 文档当前不提供批注、编辑、Ask、Ref 或导出能力。需要结构图时直接在 Markdown 中使用 Mermaid 或 docu.md 支持的 Markdown 语法。
- 收到反馈时用 \`artifact_get({artifactId, view:"feedback"})\` 获取来源路径和版本。修改文档时替换完整 Markdown，并传最新 \`snapshotRev\`。`;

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
