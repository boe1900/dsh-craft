import type { Context } from '@deepseek-ai/cordis';

export const CRAFT_PROMPT_SECTION = `## dsh-craft 交互式产物

按用户要交付的产物选型。\`document\` 用于说明和评审，\`whiteboard\` 用于画结构和流程，\`html\` 用于可交互页面，\`slides\` 用于演示。普通请求只读取必要证据，直接生成选定产物。

- PPT 默认根据用户描述自由设计。用户选了内置模板时，用 \`artifact_ppt_master\` 创建并传入相应 \`templateId\`。简洁白底对应 \`clean-white\`，商务蓝对应 \`business-blue\`，深色科技对应 \`dark-tech\`。按工具返回的模板说明写页面，Craft 在发布时套用共用母版。

- 普通流程图用 \`artifact_create({kind:"whiteboard", title, flowchart:{nodes, edges}})\` 直接排版并发布。节点填写 \`{id, text, shape?}\`，连线填写 \`{from, to, label?}\`。先让主流程和必要分支可读，按需再补分区、旁注或细节。
- 自定义布局或多页白板用 \`artifact_create({kind:"whiteboard", title})\` 获取 Excalidraw 示例和 \`draftPath\`。用 DSH 的 \`write\` 写主画布，按返回的调用用 \`artifact_patch_whiteboard\` 先发布主画布。每个附加页用独立的 \`pageId\`、草稿和最新的 \`snapshotRev\`。修改已发布的白板时先用 \`artifact_get({artifactId, view:"feedback"})\` 取路径和版本，再读对应页面，保留已有元素 ID 和用户编辑。
- 创建 HTML 或幻灯片时，用 \`artifact_create\` 的顶层 \`kind\` 和 \`title\` 打开卡片并获取格式和 \`draftPath\`。用宿主文件工具写草稿，按返回的发布调用传 \`sourceFile\` 和 \`snapshotRev\`。白板、HTML 或幻灯片已有完整原生文件时，创建时可直接传 \`sourceFile\`。
- 用户选择 ppt-master 时，第一步用 \`artifact_ppt_master({title:"演示标题"})\` 初始化项目。材料齐全时，改写返回的封面草稿，用 \`coverPublishArgs\` 发布封面，再按需读取图表、可编辑数据或流程页的上游参考。需要 PowerPoint 原生图表或表格时设置 \`nativeChartsAndTables:true\`。每完成一页，把 SVG 写入 \`svgDir\`，登记到 \`rosterPath\`，立即用上次返回的 \`previewArgs\` 更新同一份 PPT，再写下一页。所有页面完成后，用最新的 \`publishArgs\` 校验并发布整稿。PPTX 通过 Craft 界面按需导出。用户要求交付 PPTX 时，在整稿发布调用加 \`exportPptx:true\`，直接交付返回的 \`pptxPath\`。
- 长文档用 \`artifact_create\` 的顶层 \`kind:"document"\`、\`title\` 和短 \`outline\` 发布大纲。把 \`xmlPath\` 的大纲复制到 \`draftXmlPath\`，用宿主文件工具编辑当前节的 \`<pending>\`。写好一节或一组紧密相关的章节，就用 \`artifact_patch_doc\` 的 \`xmlFile\` 和 \`snapshotRev\` 发布，再用返回的 \`rev\` 继续编辑同一份草稿。草稿保留一个 \`<doc>...</doc>\` 根和未完成章节的占位。格式按需查 \`artifact_doc_guide\`。Mermaid 用一块 \`<mermaid id="...">...</mermaid>\`，首行写真实图类型，后续各语句分行。代码与图表正文中的字面量 \`&\`、\`<\`、\`>\` 用 XML 实体转义。不要加 Markdown 围栏。
- 文档引用同工作区白板时，用真实 \`artifactId\` 写 \`<p><ref whiteboard="白板ID" embed="true">白板名称</ref></p>\`。只有标题时先在 \`.dsh-artifacts/whiteboard/*/meta.json\` 确认目标。需要只链接时省略 \`embed\`。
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
