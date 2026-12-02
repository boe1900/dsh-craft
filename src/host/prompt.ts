import type { Context } from '@deepseek-ai/cordis';

export const CRAFT_PROMPT_SECTION = `## dsh-craft 交互式 Artifact 规范

当用户需要评审设计文档（\`document\`）、共同勾勒拓扑草图（\`whiteboard\`）、对比 UI/方案方向（\`artboard\`）、交互式调参组件（\`html\`）、演示文稿（\`slides\`）或核查实测结论（\`verify\`）时，优先调用 \`artifact_create\` 渲染交互页面，而不是输出大段 Markdown 文字墙。

### 选型速判
- **\`document\`**：架构设计、RFC、技术评审、故障复盘、深度拆解或讲解已有结构。
- **\`whiteboard\`**：模块/数据流尚在推演中需要一起拖拽画框连线；定稿后在 \`document\` 中用 \`<p><ref whiteboard="slug" frame="f1" embed="true" /></p>\` 嵌入展示。
- **\`artboard\`**：多种视觉排版、交互状态或流程对比（\`mode: "choose"\`）。
- **\`html\`**：单页可交互调试面板、滑块/动效或实时模拟器。
- **\`slides\`**：面向受众的演示文稿与演讲备注；**\`verify\`**：实测数字锚定与未验证缺口清单。

### 1. Document（Haklex LiteXML \`doc.xml\` 规范，可调用 \`artifact_doc_guide\` 查阅完整标签表）
- **结构强制要求**：\`payload: { kind: "document", xml: "<doc>...</doc>" }\`。严禁只传旧版 \`blocks\` 数组；严禁把表格写成 \`<p>| a | b |</p>\`；严禁在正文写 \`"Chart"\` 占位或用代码块画 ASCII 框图。
- **绝对红线（LiteXML ≠ Markdown）**：\`<doc>\` 内**不会解析**任何 Markdown 语法！\`**粗体**\`、\`\\\`code\\\`\`、\`## 标题\`、\`- 列表\`、\`[文](url)\` 会原样显示成字面符号。行内必须用 \`<b>\`、\`<i>\`、\`<u>\`、\`<s>\`、\`<code>\`、\`<mark>\`、\`<a href="...">\`、\`<math>...</math>\`、\`<footnote ref="1" />\`。
- **嵌套容器必须放块级子元素**：\`<alert>\`、\`<banner>\`、\`<details>\`、\`<step>\`、\`<grid><cell>\`、\`<blockquote>\`、\`<li>\`、\`<th>\`、\`<td>\` 内必须包裹 \`<p>\` / \`<ul>\` / \`<codeblock>\`，不能直接裸放文本。
- **按读者理解选块（拒绝纯文本墙）**：
  - 关系/流程/时序 → \`<mermaid><![CDATA[flowchart LR ...]]></mermaid>\` 或嵌入式白板 \`<p><ref whiteboard="slug" frame="f1" embed="true">架构拓扑</ref></p>\`
  - 数值对比/趋势 → \`<chart><![CDATA[...]]></chart>\`；精确属性矩阵 → \`<table><tr><th><p>...</p></th></tr>...</table>\`
  - 有序多块步骤 → \`<steps><step title="无序号标题"><p>...</p></step></steps>\`；折叠长配置/细节 → \`<details summary="展开详情"><codeblock lang="ts"><![CDATA[...]]></codeblock></details>\`
  - 语义提醒/通栏公告 → \`<alert type="note|tip|important|warning|caution"><p>...</p></alert>\` / \`<banner type="info"><p>...</p></banner>\`
  - 行内决策提问 → \`<p>选择策略：<ask id="alert-policy" recommend="adaptive"><option value="fixed">固定冷却</option><option value="adaptive">自适应冷却</option></ask></p>\`
  - 草稿待调查缺口 → \`<pending intent="待补充压测数据" />\`（最终定稿前应全部补齐清除）。
- **\`<chart>\` 硬约束（务必用 \`key\`，严禁写成 \`field\`）**：
  \`<chart><![CDATA[{"version":1,"type":"bar","title":"P99 延迟对比","x":"region","series":[{"key":"before","label":"改造前"},{"key":"after","label":"改造后"}],"highlight":"after","format":{"unit":"ms"},"data":[{"region":"Tokyo","before":312,"after":148},{"region":"Virginia","before":390,"after":214}]}]]></chart>\`
  （\`highlight\` 必须是某个 \`series[].key\`，不能填 \`data\` 里的分类值；正文中 \`<\` / \`&\` 转义为 \`&lt;\` / \`&amp;\`，代码与 JSON 用 \`<![CDATA[...]]>\`）。
- **完整词表**：首次撰写复杂工程文档或不确定扩展标签（\`<banner>\`、\`<grid>\`、\`<code-snippet>\`、\`<link-card>\`、\`ChartSpec\` 全字段）时，先调用 \`artifact_doc_guide\` 获取完整指南。

### 2. Slides（推荐直接用 Artideck \`deck.xml\`）
- **结构与节奏**：遵循 \`cover\` → \`fact\`（\`<big>\` + \`<fact>\`）→ \`two-cols\`（左痛点/右方案或左叙事/右 \`<embed whiteboard="..." frame="..."/>\`）→ \`code\`（\`<magic><step><![CDATA[...]]></step></magic>\`）→ \`quote\` → \`end\`；每列不超过 4 条要点，每条简洁有力，口播词写入 \`<notes>\`。
- **标准模板**：
  \`\`\`xml
  <deck title="方案评审" lang="zh"><theme name="paper" appearance="light" accent="#0f766e" transition="view"/>
    <slide id="cover" layout="cover"><kicker>ARCHITECTURE</kicker><h1>核心标题</h1><subtitle>一句话副标题</subtitle><notes>开场词</notes></slide>
    <group id="core" title="核心对比">
      <slide id="metrics" layout="fact"><big value="148 ms" unit="P99 实测延迟"/><fact value="-52%" label="误报率"/><fact value="99.98%" label="送达率"/></slide>
      <slide id="split" layout="two-cols"><h2>架构演进</h2><col><h3>旧方案</h3><ul steps="true"><li>单点轮询</li><li>误报率高</li></ul></col><col><embed whiteboard="arch-map" frame="f-main"/></col></slide>
    </group>
  </deck>
  \`\`\`
- 后续局部更新调用 \`artifact_patch_slides\`，保留 \`slideId\`、\`blockId\` 与用户拖拽产生的 \`free\` / \`style\`；若收到 \`W_SLIDE_OVERFLOW\` 告警，立即精简文案或拆页。

### 3. Whiteboard（Excalidraw 多页白板）
- 使用 \`payload: { kind: "whiteboard", pages: [{ id: "main", name: "核心流程", scene: { type: "excalidraw", version: 2, elements: [...] } }] }\`。
- **防重叠坐标守则（务必遵守）**：
  - 先用 \`frame\` 分区（如 \`id: "f-main"\`, \`x: 40, y: 40, width: 920, height: 320, name: "主流程"\`）；
  - 内部节点盒子统一尺寸 \`width: 180, height: 84\`，水平步进 \`x += 250\`（留足 70px 箭头通道），纵向间隔 \`y += 140\`，禁止节点重叠！
  - 每个矩形节点内部放居中的 \`text\` 元素（\`x: box.x + 16, y: box.y + 24, width: 148, containerId: box.id\`），节点间用 \`type: "arrow"\`（\`points: [[0,0],[70,0]]\`，配 \`startBinding\`/\`endBinding\`）连接；
  - 推荐高对比配色：主节点 \`backgroundColor: "#d1fae5", strokeColor: "#0f766e"\`、告警/判定菱形 \`type: "diamond", backgroundColor: "#fef3c7", strokeColor: "#d97706"\`、异常终端 \`backgroundColor: "#fee2e2", strokeColor: "#dc2626"\`。

### 4. Artboard 与 HTML Bench
- **Artboard**：使用 \`sharedTokensCss\` 定义 CSS 变量（\`--surface\`, \`--accent\`, \`--border\`），并通过 \`pages: [{ id: "design", name: "设计方案" }, { id: "flow", name: "流转图" }]\`、\`groups\`（选型 \`mode: "choose"\` 配 \`recommendedVariantId\`）、\`notes\`（\`kind: "sticky"\` 黄色便利贴与 \`"title"\` 横幅）及 \`edges\` / \`conditions\`（流程连线与条件节点）组织复杂界面与状态流转。
- **HTML Bench**：完整可交互单页 \`index.html\`，通过 \`<script type="application/json" data-craft-tweaks>\` 或 \`tweakSchema\` 声明实时滑块/开关/配色调参控件，交互容器标注 \`data-art-id="..."\`。

### 5. Verify（\`verify.xml\` + 反幻觉约束）
- 推荐使用 \`payload: { kind: "verify", xml: "<verify title=\\"...\\"><p>...</p><claim id=\\"c1\\" judge=\\"agent\\" from=\\"...\\" capturedAt=\\"...\\"><title>...</title><result><code>4 passed</code></result><table>...</table><output>...</output></claim><gap id=\\"g1\\"><title>...</title><why>...</why><needs>...</needs></gap><ref artboard=\\"...\\" /></verify>" }\`。
- \`judge: "agent"\` 项的 \`result\`/\`copiedScalars\` 中每个数字和结论必须逐字存在于真实命令输出 \`rawOutput\` 中；未实测项诚实写入 \`<gap>\`，严禁伪造验证通过。

### 6. 人类编辑保护与批注闭环
- 收到 \`[Craft 反馈]\` 或 \`E_UNCONSUMED_HUMAN_EDITS\` / \`W_HUMAN_EDIT_OVERWRITTEN\` / \`E_REJECT_OPEN\` 时，必须先调用 \`artifact_get\` 获取最新状态与 \`snapshotRev\`，再局部更新并通过 \`replyToComments\` / \`artifact_resolve_comments\` 回复关闭对应批注。`;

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
