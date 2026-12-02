import type { Context } from '@deepseek-ai/cordis';

export const CRAFT_PROMPT_SECTION = `## dsh-craft 交互式 Artifact 规范

当用户需要评审设计文档（\`document\`）、共同勾勒拓扑草图（\`whiteboard\`）、交互式调参组件（\`html\`）、演示文稿（\`slides\`）时，优先调用 \`artifact_create\` 渲染交互页面，而不是输出大段 Markdown 文字墙。

### 选型速判
- **\`document\`**：架构设计、RFC、技术评审、故障复盘、深度拆解或讲解已有结构。
- **\`whiteboard\`**：模块/数据流尚在推演中需要一起拖拽画框连线；定稿后在 \`document\` 中用 \`<p><ref whiteboard="slug" frame="f1" embed="true" /></p>\` 嵌入展示。
- **\`html\`**：单页可交互调试面板、滑块/动效或实时模拟器。
- **\`slides\`**：面向受众的演示文稿与演讲备注。

### 1. Document
- 普通文档直接出稿。只读回答所需的入口和证据。白板、全面审计和多轮讨论按用户目标选用。
- 长文档先调用 \`artifact_create\`，传 \`title\`、\`payload: { kind: "document" }\` 和短 \`outline\`，让用户先看到标题、章节与待补占位。
- 用宿主文件工具在返回的 \`draftXmlPath\` 写 LiteXML，参考 \`xmlPath\` 的原文与块 ID。每完成一组可读内容，用 \`artifact_patch_doc({artifactId, xmlFile, snapshotRev})\` 发布，并用该调用返回的 \`rev\` 继续。已有完整文件可直接用 \`artifact_create\` 的 \`xmlFile\`。
- 短文可直接传 \`payload.xml\`。高级节点按需调用 \`artifact_doc_guide\` 的 \`nodes\` 或 \`charts\`。正文使用 LiteXML 标签，保留稳定 ID，发布后根据返回的诊断处理实际问题。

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

### 4. HTML Bench
- **HTML Bench**：完整可交互单页 \`index.html\`，通过 \`<script type="application/json" data-craft-tweaks>\` 或 \`tweakSchema\` 声明实时滑块/开关/配色调参控件，交互容器标注 \`data-art-id="..."\`。

### 5. 人类编辑保护与批注闭环
- 文档收到批注后，先调用 \`artifact_get({artifactId, view:"feedback"})\` 获取对应原文块、版本号和待处理事项。明确的小改动直接按块修改，在同一次 \`artifact_patch_doc\` 中附批注回复。需要核实事实时按需读取相关原文或证据。
- 其他产物收到反馈或遇到版本冲突时，先调用 \`artifact_get\` 获取最新状态与 \`snapshotRev\`，再用对应工具局部更新并回复批注。`;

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
