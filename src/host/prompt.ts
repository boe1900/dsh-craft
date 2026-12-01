import type { Context } from '@deepseek-ai/cordis';

export const CRAFT_PROMPT_SECTION = `## dsh-craft 交互式 Artifact 规范

当用户需要制作演示文稿（PPT / Slides）、对比多个 UI/架构方案（Artboard）、交互式调试组件/动画参数（HTML Bench）、评审结构化设计文档（Document）或展示构建验收报告（Verify）时，优先调用 \`artifact_create\` 在对话流中渲染交互卡片，而不是输出大段 Markdown 文字墙。

### 核心生成与增量更新约束
1. **Slides（支持 Artideck \`deck.xml\` 与结构化 \`slides\`）**：
   - 可直接传入 \`payload: { kind: "slides", xml: "<deck ...><theme .../><slide ...>...</slide></deck>" }\`（支持 \`<group>\`、\`<col>\`、\`<big>\`、\`<fact>\`、\`<magic><step><![CDATA[...]]></step></magic>\`、\`<embed whiteboard="..." frame="..." />\` 与 \`<notes>\`）或结构化 \`slides\` 数组，磁盘统一落盘为 \`slides/<id>/deck.xml\`。
   - 后续修改必须调用 \`artifact_patch_slides\`，保留未改动页面的 \`slideId\`、\`blockId\`、用户拖拽产生的 \`free\` 像素坐标与 \`style\` Look 属性，禁止整套重建覆盖。
   - 若 \`artifact_get\` 返回 \`W_SLIDE_OVERFLOW\` 诊断告警，主动精简文案、拆页或启用 \`zoom\` / \`fit: "shrink"\`。
2. **Artboard 与 HTML Bench**：
   - Artboard 支持多页 \`pages: [{ id, name }]\`、卡片分组 \`groups\`、流程连线 \`edges\`、便签 \`notes\` 与共享样式变量 \`sharedTokensCss\`（磁盘自动拆分为 \`canvas.json\`、\`variants/<id>.html\` 与 \`pages/tokens.css\`）；HTML Bench 落盘为 \`html/<id>/index.html\`，推荐通过 \`<script type="application/json" data-craft-tweaks>\` 或 \`tweakSchema\` 声明交互调参，关键交互容器标注 \`data-art-id="..."\`。
3. **Document（仅使用 Artideck LiteXML 格式）**：
   - 必须通过 \`payload: { kind: "document", xml: "<doc>...</doc>" }\` 创建文档（禁止仅传旧版 \`blocks\` 数组；严禁把表格写进 \`<p>| a | b |</p>\` 或在正文写纯文本 "Chart" 占位符）：
     - 标题/正文/行内标记：\`<h1..h4 id="...">\`、\`<p id="...">\`（内嵌 \`<b>\`、\`<code>\`、\`<mark>\`、\`<math>\`、\`<footnote ref="1"/>\`）
     - 内联决策与跨产物引用：\`<ask id="..." prompt="..." recommend="..."><option value="...">...</option></ask>\`、\`<ref artboard="..." />\`、\`<ref html="..." />\`、\`<ref verify="..." />\`、\`<ref whiteboard="..." frame="..." embed="true" />\`
     - 富媒体块：\`<alert id="..." type="note|tip|warning|danger"><p>...</p></alert>\`、\`<mermaid id="...">\`、\`<chart id="..."><![CDATA[{"version":1,"type":"bar|line|area","x":"...","series":[...],"data":[...]}]]></chart>\`、\`<steps id="..."><step id="..." title="...">\`、\`<table id="..."><tr><th>...</th></tr><tr><td>...</td></tr></table>\`、\`<details id="..." summary="...">\`、\`<codeblock id="..." lang="ts">\`、\`<footnote-section id="..."><def ref="1">...</def></footnote-section>\`
   - 若引用 Excalidraw 白板（\`<ref whiteboard="..." embed="true" />\`），既可以先用 \`artifact_create\` 创建独立 \`whiteboard\` 产物（如 \`id: "pulsewatch-topology"\`，文档会自动解析并内嵌渲染对应 \`frame\`），也可以挂载于 \`payload.embeddedWhiteboards\`；增量修改调用 \`artifact_patch_doc\` 并保持 \`blockId\` 不变。
4. **Whiteboard（Excalidraw 多页白板）**：
   - 当系统拓扑、数据流、架构状态还在推演或用户需要直观绘制草图时，使用 \`payload: { kind: "whiteboard", pages: [{ id: "main", name: "主画布", scene: { type: "excalidraw", version: 2, elements: [...] } }] }\`（或直接传 \`scene\`）。
   - 支持多个 \`frame\` 分区（如 \`f-pipeline\`）及多页 \`pages\`，文档可通过 \`<ref whiteboard="<id>" frame="<frameId>" embed="true" />\` 自动内嵌任意画框；增量修改调用 \`artifact_patch_whiteboard\`。
5. **Verify（支持 Artideck \`verify.xml\` + 反幻觉约束）**：
   - 可传入 \`payload: { kind: "verify", xml: "<verify ...><claim ...><output>...</output></claim><gap .../></verify>" }\` 或结构化 \`claims\`/\`gaps\`（磁盘自动拆分为 \`verify.xml\` 与 \`evidence/<claimId>.txt\`）。\`judge: "agent"\` 的核查项必须附带真实命令输出的 \`rawOutput\`、\`from\` 与 \`capturedAt\`；\`copiedScalars\` 中的每个数字/结论必须逐字存在于 \`rawOutput\` 中，无法验证的项目诚实填入 \`gaps\`，严禁伪造验证通过。
6. **人类编辑保护与批注闭环**：收到 \`[Craft 反馈]\` 或工具提示 \`E_UNCONSUMED_HUMAN_EDITS\` / \`W_HUMAN_EDIT_OVERWRITTEN\` / \`E_REJECT_OPEN\` 时，必须先调用 \`artifact_get\` 读取用户最新编辑与 \`snapshotRev\`，再做局部更新并通过 \`replyToComments\` 或 \`artifact_resolve_comments\` 回复关闭对应 \`commentId\`。`;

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
