export type DocGuideTopic = 'overview' | 'nodes' | 'charts' | 'workflow' | 'all';

const OVERVIEW_GUIDE = `# Document 写作核心规范（Haklex LiteXML + Artideck 范式）

1. **什么时候选 Document（vs Whiteboard / Slides / HTML）**
   - 架构设计、RFC、代码/方案评审、深度拆解、故障复盘 → \`document\`
   - 拓扑/流程结构还在草拟、需要共同拖拽画框连线 → \`whiteboard\`。说明已有结构时，可在 \`document\` 中嵌入同工作区的白板。
   - 单个交互组件调参 → \`html\`；演示演讲 → \`slides\`

2. **高表现力文档结构节奏**
   - \`<h1>\` 标题 → 简洁导语 \`<p>\`。有适用于全文的公告或评审状态时，可在标题附近加 \`<banner type="note"><p>评审中</p></banner>\`。
   - 按模块分节 \`<h2>\` / \`<h3>\`：每节先给结论，再按“最适合读者理解”的方式选块：
     - 关系与时序 → \`<mermaid>\` 或用 \`<ref whiteboard="..." embed="true" />\` 嵌入白板（**禁止**用代码块画 ASCII 框图）。
     - 数值对比/趋势 → \`<chart>\`（\`ChartSpec\` JSON）
     - 精确属性/阈值矩阵 → \`<table>\`（\`<th><p>...</p></th>\`）
     - 有序多块步骤 → \`<steps><step title="...">...</step></steps>\`（标题不带序号，渲染器自动编号）
     - 折叠次要细节/长配置 → \`<details summary="...">...</details>\`
     - 需要人拍板的选择 → 行内 \`<ask id="..." recommend="..."><option value="...">...</option></ask>\`
     - 草稿待补充调研 → \`<pending intent="..." />\`（最终交付前全部填完清除）
   - 文末附 \`<hr />\` 与 \`<footnote-section><def ref="1">...</def></footnote-section>\`

3. **绝对红线（Hard Rules）**
   - **LiteXML 内禁止写任何 Markdown 语法**：\`**粗体**\`、\`\\\`code\\\`\`、\`## 标题\`、\`- 列表\`、\`[文](url)\` 会被当作纯字面量原样显示！必须使用 \`<b>\`、\`<code>\`、\`<h2>\`、\`<ul><li><p>...</p></li></ul>\`、\`<a href="...">\`。
   - **嵌套容器必须包裹块级子元素**：\`<alert>\`、\`<banner>\`、\`<details>\`、\`<step>\`、\`<grid><cell>\`、\`<blockquote>\`、\`<li>\`、\`<th>\`、\`<td>\` 内部必须放 \`<p>\` / \`<ul>\` / \`<codeblock>\` 等块级标签，不能裸放纯文本。
   - **根元素**：草稿文件用一个 \`<doc>...</doc>\` 包住全部标题和正文。
   - **纯文本转义**：正文、代码、Mermaid 与 JSON 中的字面量 \`&\`、\`<\`、\`>\` 分别写成 \`&amp;\`、\`&lt;\`、\`&gt;\`。`;

const NODES_GUIDE = `# LiteXML 节点速查表

## 基础结构与行内标签
- 块级：\`<h1>\`–\`<h6>\`、\`<p>\`、\`<blockquote attribution="— 来源"><p>...</p></blockquote>\`、\`<ul>\`、\`<ol start="1">\`、\`<ul type="check"><li checked="true"><p>已完成</p></li></ul>\`、\`<table><tr><th><p>列</p></th></tr><tr><td><p>值</p></td></tr></table>\`、\`<hr />\`
- 行内：\`<b>\`、\`<i>\`、\`<u>\`、\`<s>\`、\`<code>\`、\`<sub>\`、\`<sup>\`、\`<mark>\`、\`<a href="...">\`、\`<br />\`、\`<math>...</math>\`、\`<footnote ref="1" />\`、\`<spoiler>\`、\`<ruby rt="...">\`、\`<tag>\`、\`<mention platform="github" handle="...">\`

## 扩展块级标签
- \`<codeblock lang="ts">if (a &lt; b) warn();</codeblock>\`（注意标签名是 \`codeblock\`，不是 \`code-block\`）
- \`<code-snippet><file name="a.xml" lang="xml">&lt;p&gt;示例&lt;/p&gt;</file></code-snippet>\`
- Mermaid 由 Haklex 的 Pele 渲染器处理。首行写图类型，每条边或消息独占一行。箭头 \`-->\` 写成 \`--&gt;\`，标签内的换行写成 \`&lt;br/&gt;\`。发布返回 \`E_MERMAID_PARSE\` 时按块 ID 修图。
  \`\`\`xml
  <mermaid id="retry-flow">
  flowchart LR
    A["收到请求&lt;br/&gt;校验参数"] --&gt; B{"通过？"}
    B --&gt;|通过| C["处理请求"]
    B --&gt;|拒绝| D["返回错误"]
  </mermaid>
  \`\`\`
- \`<math display="block">\\int_0^1 x^2 dx</math>\`
- \`<alert type="note|tip|important|warning|caution"><p>...</p></alert>\` 用于所在章节的提示或风险。
- \`<banner type="note|tip|important|warning|caution"><p>...</p></banner>\` 用于全文公告或状态，适合放在标题附近。两者默认均为 \`note\`。
- \`<details summary="查看详情"><p>...</p></details>\`（默认折叠；需要默认展开才加 \`open="true"\`）
- \`<steps><step title="步骤名"><p>...</p></step></steps>\`
- \`<grid cols="2" gap="20px"><cell><h3>A</h3><p>...</p></cell><cell><h3>B</h3><p>...</p></cell></grid>\`
- \`<img src="assets/arch.png" alt="..." caption="..." width="640" />\`
- \`<link-card url="https://..." title="..." description="..." />\`
- \`<footnote-section><def ref="1">脚注内容</def></footnote-section>\`

## DSH Craft 协同标签
- 决策提问（推荐写在 \`<p>\` 内）：
  \`<p>重试策略：<ask id="retry-policy" recommend="exp"><option value="fixed">固定间隔</option><option value="exp">指数退避</option></ask></p>\`
- 白板引用使用当前工作区里实际存在的产物 ID。复用 \`artifact_create\` 返回的 \`artifactId\`。只知道标题时，读 \`.dsh-artifacts/whiteboard/*/meta.json\` 核对标题和目录 ID。找不到目标时，向用户确认或保留 \`<pending>\`。
- 白板正文预览用独立段落 \`<p><ref whiteboard="白板ID" embed="true">架构图</ref></p>\`。加 \`frame="Frame元素ID"\` 可预览当前画布中的某个 Frame。用 \`artifact_get\` 的 \`view:"feedback"\` 找到页面源文件并检查元素 ID。嵌入整页时省略 \`frame\`，\`main\` 是主画布的页 ID。
- 只需链接时省略 \`embed\`。用 \`<ref document="文档ID" />\`、\`<ref slides="幻灯片ID" />\` 或 \`<ref html="HTML产物ID" />\` 链接同工作区的其他产物。
- 待补全占位：
  \`<pending intent="待补充真实压测指标与回滚验证输出" />\``;

const CHARTS_GUIDE = `# <chart> ChartSpec 完整规范（注意使用 series[].key！）

\`\`\`xml
<chart>{
  "version": 1,
  "type": "bar",
  "title": "各区域 P99 延迟对比",
  "subtitle": "采样窗口：最近 7 天",
  "x": "region",
  "xLabel": "边缘区域",
  "series": [
    { "key": "before", "label": "改造前" },
    { "key": "after", "label": "改造后" }
  ],
  "highlight": "after",
  "format": { "unit": "ms", "compact": true, "decimals": 0 },
  "y": { "min": 0, "max": 450 },
  "refs": [{ "y": 280, "label": "SLA 红线" }],
  "data": [
    { "region": "Tokyo", "before": 312, "after": 148 },
    { "region": "Virginia", "before": 390, "after": 214 }
  ],
  "source": "PulseWatch 灰度观测"
}</chart>
\`\`\`

硬约束：
1. \`series\` 每项必须写 **\`"key"\`**（严禁写成 \`"field"\`），最多 6 个系列。
2. \`type\` 支持 \`bar\` / \`line\` / \`area\` / \`pie\` / \`scatter\`；\`pie\` 最多 6 行且数值非负。
3. \`data\` 每行必须包含 \`x\` 字段与所有 \`series[].key\`，数值必须为纯数字或 \`null\`（单位放 \`format.unit\`）。
4. \`highlight\` 必须是某个 \`series[].key\`（或饼图切片名），不能填 \`data\` 里的分类值。`;

const WORKFLOW_GUIDE = `# 文档增量修改与协同闭环工作流

1. **从文件起稿和发布**
   - 新长文调用 \`artifact_create\`，传顶层 \`kind: "document"\`、\`title\` 和短 \`outline\`。
   - 将 \`xmlPath\` 的大纲复制到 \`draftXmlPath\`。在同一份草稿里逐节用正文替换 \`<pending>\`，保留一个 \`<doc>...</doc>\` 根、已有块 ID 和后续章节的占位。
   - 写完一节或一组紧密相关的章节后，立即用 \`artifact_patch_doc\` 的 \`xmlFile\` 和 \`snapshotRev\` 发布，文档会更新。用返回的 \`rev\` 继续下一节。收到版本冲突时先读取并合并最新版本。
2. **Block ID 守则**
   - 新建文档块时可省略 \`id\`，由引擎分配稳定 \`blockId\`。
   - 收到用户反馈时，调用 \`artifact_get({artifactId, view:"feedback"})\` 获取 \`snapshotRev\`、未消费编辑、待回复批注、待落实选项和相关块的 LiteXML。明确的局部修改用 \`artifact_patch_doc\` 的 \`ops\`。需要额外上下文时按块 ID 从 \`xmlPath\` 读取。
   - 保留原有 \`id\` 与人类手工修改，严禁全篇粗暴覆盖未确认的人类编辑。
3. **问询（Ask）与批注闭环**
   - 收到 \`[Craft 反馈]\` 后，确认用户已选择的 \`<ask>\` 选项与批注诉求。
   - 修改对应段落后，将 \`replyToComments: [{commentId, reply}]\` 放在同一次 \`artifact_patch_doc\` 调用中。已落实的选择用 \`noteAsks: [{blockId, askId}]\` 记录。只需答复时调用 \`artifact_resolve_comments\`。
   - 严禁替用户编造未提交的 \`<ask>\` 选择或验收结论。`;

export function getDocumentGuide(topic: DocGuideTopic = 'all'): string {
  switch (topic) {
    case 'overview':
      return OVERVIEW_GUIDE;
    case 'nodes':
      return NODES_GUIDE;
    case 'charts':
      return CHARTS_GUIDE;
    case 'workflow':
      return WORKFLOW_GUIDE;
    case 'all':
    default:
      return [OVERVIEW_GUIDE, NODES_GUIDE, CHARTS_GUIDE, WORKFLOW_GUIDE].join('\n\n---\n\n');
  }
}
