# `dsh-craft` 详细设计文档（Pure TypeScript · DeepSeek Harness 原生插件）

本文档面向 AI 编程助手与开发者，定义了基于 [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness) 的交互式 Artifact 插件 `dsh-craft` 的完整架构、数据契约、宿主插件接口、协同防冲突协议、前端渲染规范与实施步骤。

> 本文档保留为历史设计记录。当前实现已移除旧的 Document 编辑器、Whiteboard 和 standalone Artifact 页面。Document 现在只使用 Markdown 原生存储和 docu.md Viewer 只读预览，当前约束以 [`README.md`](./README.md)、[`skills/document-authoring/SKILL.md`](./skills/document-authoring/SKILL.md) 与源码为准。

> 本文档在初版基础上，结合对原版 [Innei/craft](https://github.com/Innei/artideck) 核心运行时（`adeck-daemon`、`document-engine`、`dist/viewer`、`dist/runtime` 及 `.dsh` 接入层）的架构逆向分析，吸收了其**人类编辑防覆盖保护、批注快照回执状态机、静态+浏览器双阶段校验、Slides 受控排版与自由降级/演讲者同步、Artboard `props` 复用与流程连线、HTML 声明式参数面板、Verify 证据锚定校验**等核心设计精髓，并将其全部重构为 **100% Pure TypeScript + DSH Cordis 原生内嵌架构**。

---

## 1. 设计目标与严格边界

### 1.1 核心目标

让 DeepSeek Harness 中的 Coding Agent 在需要演示文稿（PPT/Slides）、方案对比、UI 调参、设计评审或验收核查时，不再输出大段 Markdown 文字墙，而是通过 DSH 原生工具调用在 Web/Desktop 界面中渲染可交互的 Artifact 卡片与工作区；用户在界面上的选型、直接编辑、样式微调、划句/定点批注与验收结论，通过 DSH 原生会话唤醒机制回传给当前 Agent 并触发下一轮增量修改。

### 1.2 与原版 Craft 的架构取舍对比

| 维度 | 原版 Craft 架构 | `dsh-craft` 原生重构架构 | 设计收益 |
| :--- | :--- | :--- | :--- |
| **进程模型** | 独立 `adeck` CLI + Rust `adeck-daemon` + Node `document-engine`（Unix Socket 通信）+ `adeck-hook` 监听二进制 | **单进程 Cordis 原生插件**：宿主引擎、工具集与状态存储直接运行在 DSH Cordis `ctx` 内 | 零外部二进制依赖、零跨进程 Socket 握手、无需维护独立 CLI 与 Hook 守护进程 |
| **协作与防覆盖** | Document 使用 4MB WASM Loro CRDT；Slides 使用字段级人类编辑审计账本与 `W_HUMAN_EDIT_OVERWRITTEN` | **Pure TS 块级版本 + `pendingHumanChanges` 变更账本**：记录人类编辑 Diff 与消费游标，实现零 WASM 的软保护与增量告警 | 保持轻量化 Pure TS 体积，同时彻底解决 Agent 静默覆盖用户手改内容的问题 |
| **反馈投递** | `adeck-hook watch` 轮询/监听文件变化再转 stdout JSON 唤醒 Agent | **Cordis RPC + `deliverWake` 直推**：前端点击 Submit 后直接落盘并调用 `agent.followup()` / `agent.inject()` | 端到端毫秒级闭环，天然具备事务一致性 |
| **校验闭环** | `adeck check` 分离静态检查与浏览器运行时上报（`overflow` / `runtime-error` / `browserPending`） | **保留双阶段诊断模型**：宿主静态校验 Schema/引用/Verify 证据，前端渲染后自动回传溢出与 iframe 运行时错误 | Agent 能在 `artifact_get` 中感知 PPT 页面溢出与前端 JS 异常，形成“生成-渲染-自纠”闭环 |

### 1.3 明确边界（Scope & Non-Goals）

* **语言与运行时**：100% 纯 TypeScript（Node.js 宿主 + React Web 前端），不引入 Python、Rust/Go 原生二进制、WASM 重型引擎或独立后台守护进程（Daemon）。
* **唯一适配目标**：仅适配 DeepSeek Harness（基于 [Cordis 插件架构](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/architecture.md)），不兼容 Claude Code / Codex / Cursor 等其他 Harness，不编写独立 CLI（`adeck`）。
* **MVP 核心范围**：一期重点实现 **5 种核心 Artifact**（其中 **Slides** 为核心刚需）：
  1. **Slides（演示文稿 / PPT）**：结构化多页幻灯片生成、受控布局与自由坐标拖拽降级、块级 Look 样式微调面板、分组缩略图 Grid、1280×720 溢出检测、全屏放映与双屏演讲者模式（页码/步序/激光笔/墨迹同步）、`.pptx` 与 PDF 导出。
  2. **Artboard**：多方案并排预览（支持共享 `tokens.css` + `props` 变体复用）、流程连线视图（Flows）、多轮选型提交/撤回生命周期、iframe DOM 节点定位/Inspector 微调与定点 Pin 批注。
  3. **HTML Bench**：单页交互调参台，支持表单控件按 `id` 持久化与声明式参数面板（`data-craft-tweaks`），Agent 重写代码时不丢失前端控件与参数状态。
  4. **Document**：基于块级 ID（`blockId`）的协同设计文档，支持局部 Patch、内联结构化提问（`<ask>`）、跨 Artifact 状态引用芯片（`<ref>`）、图表/Mermaid 块与划块批注。
  5. **Verify**：验收对照视图（Approved vs Built）与自动化检查项清单，支持 **Copier 标量证据锚定校验**、未验证缺口声明（`gaps`）及 **Reject 人类锁定原则**。
* **明确不做**：不做多轨视频剪辑（Storyboard）、不做独立数据脚本沙箱（Report）、不做独立无限画布矢量白板（Whiteboard）、不做跨机器云端发布（Cloud Publish）。

---

## 2. 技术栈与包结构

### 2.1 技术选型

* **插件打包与规范**：符合 DSH Bundle 规范（`package.json` 声明 `dsh.bundle.patch` + `cordis.patch.yml`），使用 `Rslib` 构建、`Rstest` 测试，`@deepseek-ai/cordis` 作为 `peerDependency`。
* **Schema 与校验**：`zod`（前后端、`ctx.tools` 入参、声明式参数清单与双阶段诊断共享同一套强类型校验）。
* **前端渲染与交互**：React 18+、Tailwind CSS（遵循 DSH Web Client 主题变量）、`@tiptap/react`（用于 Document 块级编辑与批注锚定）、`mermaid` & `katex`（按需渲染流程图与公式，与 Slides/Document 共用）。
* **PPT 导出（纯 TS）**：`pptxgenjs`（纯 TypeScript/JS 实现，将结构化 Slides 数据直接导出为标准 `.pptx` 文件），辅以 `@media print` 精确 `1280×720` 分页样式支持浏览器导出 PDF。

### 2.2 仓库目录结构

```text
dsh-craft/
├── package.json                  # 声明 name, dsh.bundle.patch, exports (host & client)
├── cordis.patch.yml              # Cordis 插件挂载配置
├── tsconfig.json
├── rslib.config.ts               # 双端构建配置（Node Host + Browser Client）
├── src/
│   ├── shared/
│   │   ├── schema.ts             # Zod Schemas：Artifact、5类Payload、CommentPin、HumanChange、Diagnostics
│   │   ├── tweaks.ts             # HTML/Artboard 声明式参数面板（data-craft-tweaks）校验与变量映射
│   │   ├── protocol.ts           # Host <-> Client RPC 接口与 Cordis 事件类型定义
│   │   └── iframe-bridge.ts      # 注入到 Artboard/HTML Bench iframe 内的轻量化通信脚本源码
│   ├── host/
│   │   ├── index.ts              # Cordis 插件主入口（register tools, RPC, prompt, effect 清理）
│   │   ├── store.ts              # .dsh-artifacts/ 原子读写、乐观锁(rev)、人类编辑变更账本与 ack 游标
│   │   ├── diagnostics.ts        # 静态校验(ID/引用/Verify标量锚定/人类覆盖检测) + 运行时诊断合并
│   │   ├── tools.ts              # 注册到 ctx.tools 的模型工具（含 Slides/Doc 局部 Patch 与 Unread Guard）
│   │   ├── feedback.ts           # 收集批注/选型/验收，构造结构化摘要并调用 deliverWake()
│   │   └── prompt.ts             # 注册引导提示词片段（含工具规范与防幻觉约束）
│   └── client/
│       ├── index.ts              # 注册 ConversationNodeDefinition 与 keyed Chat renderer
│       ├── utils/
│       │   ├── exportPptx.ts     # 基于 pptxgenjs 的纯前端 .pptx 导出器
│       │   └── exportPdf.ts      # 1280×720 打印分页 PDF 导出与隐含页过滤
│       ├── components/
│       │   ├── ArtifactCard.tsx  # Chat 流内嵌摘要卡片（展示类型/待决策/未解决批注/告警角标）
│       │   ├── WorkspaceModal.tsx# 全屏/抽屉工作区容器、诊断状态栏与提交/撤回反馈栏
│       │   ├── PinOverlay.tsx    # 通用定点 Pin 批注浮层（支持 waitingOn 状态、orphan 列表）
│       │   ├── TweakPanel.tsx    # 通用样式/参数调节面板（Slides 11项Look属性 & HTML Tweaks）
│       │   ├── SlidesView.tsx    # PPT 编辑、分组 Grid、1280×720 溢出测量、放映与 Pin 批注
│       │   ├── PresenterView.tsx # 双屏演讲者模式（BroadcastChannel 同步页码/步序/激光笔/墨迹）
│       │   ├── ArtboardView.tsx  # 多方案/流程连线画布 + tokens/props 注入 + DOM Inspector 微调
│       │   ├── HtmlBenchView.tsx # 状态托管 + 声明式 Tweaks 参数面板的 HTML 调参台
│       │   ├── DocumentView.tsx  # 基于 Tiptap + blockId 的协同文档、内联 Ask 与跨产物 Ref 芯片
│       │   └── VerifyView.tsx    # 验收对照、标量证据追溯提示、Gap 清单与 Reject 锁定交互
│       └── hooks/
│           └── useArtifactSync.ts# 订阅服务端状态更新、乐观提交与运行时诊断上报
└── tests/
    ├── store.test.ts             # 原子写入、rev 冲突与 pendingHumanChanges 账本测试
    ├── patch.test.ts             # Document & Slides 局部更新、W_HUMAN_EDIT_OVERWRITTEN 与批注保留测试
    ├── comments.test.ts          # 批注 Unread Guard（防未读关闭）与 Verify Reject 锁定测试
    └── diagnostics.test.ts       # Slides 溢出上报、Verify 标量锚定校验与跨 Artifact Ref 校验测试
```

### 2.3 DSH Bundle 清单约定

`package.json` 必须包含 DSH 可识别的 `dsh.bundle` 字段：

```json
{
  "name": "dsh-craft",
  "version": "0.1.0",
  "type": "module",
  "dsh": {
    "bundle": {
      "patch": "./cordis.patch.yml"
    }
  },
  "exports": {
    "./host": "./dist/host/index.js",
    "./client": "./dist/client/index.js"
  },
  "peerDependencies": {
    "@deepseek-ai/cordis": "*"
  }
}
```

`cordis.patch.yml` 将插件行插入当前 Profile 的运行树中，确保宿主与 Web 客户端同步加载。

---

## 3. 核心数据模型（`src/shared/schema.ts`）

所有数据结构均使用 `zod` 定义并导出对应 TypeScript 类型。所有 ID 遵循稳定命名约束（`/^[a-z0-9][a-z0-9_-]{0,63}$/`）。

### 3.1 批注锚点与投递状态机

吸收原版 `comments/{model,store,unread}.rs` 的核心机制，引入 **`waitingOn` 权责归属**、**`unreadByAgent` 未读保护**、**`orphan` 孤儿锚点保留** 与 **多维度定位上下文**：

```ts
import { z } from 'zod';

export const ArtifactTypeSchema = z.enum(['slides', 'artboard', 'html', 'document', 'verify']);

// 评论锚点：优先语义 ID 定位，保留前端组件/DOM 路径上下文，坐标仅作兜底
export const CommentAnchorSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('slide_block'),
    slideId: z.string(),                      // 幻灯片稳定 ID
    blockIds: z.array(z.string()).default([]),// 支持框选/多选块；空数组表示针对整页
    xRatio: z.number().min(0).max(1).optional(),
    yRatio: z.number().min(0).max(1).optional(),
    quote: z.string().max(240).optional(),    // 锚点下的原文快照，用于孤儿定位参考
  }),
  z.object({
    kind: z.literal('element'),
    variantId: z.string(),
    selector: z.string(),                     // 优先 [data-art-id="..."] / [data-testid="..."] / #id / CSS路径
    reactComponent: z.string().optional(),    // 通过 __reactFiber$ 提取的组件名（如有）
    sourceLocation: z.object({                // 通过调用栈/Dev源码映射提取的文件行号（如有）
      file: z.string(),
      line: z.number().int().positive().optional(),
    }).optional(),
    xRatio: z.number().min(0).max(1),
    yRatio: z.number().min(0).max(1),
    quote: z.string().max(240).optional(),
  }),
  z.object({
    kind: z.literal('block'),
    blockId: z.string(),                      // Document 稳定块 ID
    quote: z.string().max(240).optional(),
  }),
  z.object({
    kind: z.literal('verify_item'),
    itemId: z.string(),                       // 对应 VerifyClaim.id 或 VerifyGap.id
  }),
]);

export const CommentMessageSchema = z.object({
  id: z.string(),
  author: z.enum(['user', 'agent']),
  body: z.string(),
  createdAt: z.string(),
});

export const CommentPinSchema = z.object({
  id: z.string(),
  author: z.enum(['user', 'agent']),
  anchor: CommentAnchorSchema,
  body: z.string(),
  status: z.enum(['open', 'resolved']),
  // 归属权：人类评论/追问后为 'agent'；Agent 回复但未关闭等待确认时为 'human'
  waitingOn: z.enum(['agent', 'human']).default('agent'),
  // 投递保护：人类新增评论或追问置 true；Agent 调用 artifact_get 读取并拿到 snapshotRev 后置 false
  unreadByAgent: z.boolean().default(true),
  // 锚点所指的 slideId/blockId/variantId/itemId 被删除时置为 true，不丢弃评论
  orphan: z.boolean().default(false),
  createdAt: z.string(),
  updatedAt: z.string(),
  replies: z.array(CommentMessageSchema).default([]),
});
```

### 3.2 人类编辑保护与双阶段诊断模型

吸收原版 `W_HUMAN_EDIT_OVERWRITTEN` 与 `check` 静态/运行时分离机制：

```ts
// 记录用户手工编辑的字段级变更，防止 Agent 下次写入时静默覆盖
export const HumanChangeEntrySchema = z.object({
  seq: z.number().int().positive(),           // 递增序号，用于 ackChanges 消费游标
  targetType: z.enum(['slide', 'slide_block', 'slide_order', 'doc_block', 'artboard_tweak', 'html_tweak']),
  targetId: z.string(),                       // 如 slideId 或 "slideId:blockId" 或 doc blockId
  field: z.string(),                          // 如 "content", "style.fontSize", "layout", "deleted", "order"
  previousValue: z.unknown().optional(),      // 人类编辑前的值
  currentValue: z.unknown().optional(),       // 人类编辑后的值
  editedAt: z.string(),
});

export const DiagnosticItemSchema = z.object({
  code: z.string(),                           // 如 'W_HUMAN_EDIT_OVERWRITTEN' | 'W_SLIDE_OVERFLOW' | 'W_BOARD_CLIPPED' | 'E_VERIFY_UNANCHORED' | 'E_IFRAME_RUNTIME' | 'W_BROKEN_REF'
  severity: z.enum(['error', 'warning']),
  source: z.enum(['static', 'browser']),      // 区分宿主静态检查与前端浏览器运行时上报
  location: z.string().optional(),            // 如 slideId / variantId / blockId / claimId
  message: z.string(),
});

export const ArtifactDiagnosticsSchema = z.object({
  staticIssues: z.array(DiagnosticItemSchema).default([]),
  runtimeIssues: z.array(DiagnosticItemSchema).default([]),
  // 标记浏览器已完成渲染检测的 rev；若 browserCheckedRev < rev，说明当前改动尚未经浏览器实测（Pending）
  browserCheckedRev: z.number().int().min(0).default(0),
});
```

### 3.3 五类 Artifact Payload

#### 1. Slides（结构化演示文稿 / PPT —— 核心刚需）

吸收原版 `deck.xml` 的 11 种受控布局、受约束的 11 项 Look 样式属性、`free` 自由坐标降级、`hidden` 页、`group` 分组、分步揭示（`step`/`steps`）、跨页平滑过渡（`morphKey`）、`magic_move` 代码动画与主题发光控制：

```ts
export const ThemeColorRefSchema = z.union([
  z.enum(['paper', 'surface', 'ink', 'muted', 'faint', 'accent', 'info']),
  z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/),
]);

// 11 项受控 Look 样式属性 + 自由画布坐标（1280×720 基准像素）
export const SlideBlockStyleSchema = z.object({
  // 自由拖拽定位（仅当所在 Slide 的 free === true 时生效）
  x: z.number().min(0).max(1280).optional(),
  y: z.number().min(0).max(720).optional(),
  w: z.union([z.number().min(20).max(1280), z.literal('fill')]).optional(),
  h: z.number().min(20).max(720).optional(),
  fit: z.enum(['clip', 'shrink']).default('clip').optional(),

  // 文本排版（Look 面板可调，带严格边界防止破坏画布）
  size: z.number().min(8).max(400).optional(),        // 字号 px
  weight: z.number().int().min(100).max(900).optional(), // 100-900 步长 100
  font: z.string().max(80).optional(),                 // 'mono' 或字体名
  leading: z.number().min(0.8).max(3).optional(),      // 行高倍数
  tracking: z.number().min(-20).max(100).optional(),   // 字距 px
  align: z.enum(['left', 'center', 'right', 'justify']).optional(),
  color: ThemeColorRefSchema.optional(),

  // 盒模型与表面修饰
  pad: z.number().min(0).max(200).optional(),          // 内边距 px
  fill: ThemeColorRefSchema.optional(),                // 背景填充色
  opacity: z.number().min(0).max(100).optional(),      // 透明度 0-100
  radius: z.number().min(0).max(360).optional(),       // 圆角 px
  border: z.enum(['solid', 'dashed', 'dotted']).optional(),
  shadow: z.string().max(64).optional(),               // 格式如 "0 8 24 #00000040"
});

export const SlideBlockSchema = z.object({
  blockId: z.string(),          // 稳定块 ID，如 "sb_01"，前端直编与批注锚定必保不变
  type: z.enum([
    'title', 'subtitle', 'label', 'bullets', 'text',
    'code', 'magic_move', 'callout', 'metric', 'quote',
    'mermaid', 'math', 'image', 'html_embed', 'artifact_embed',
  ]),
  content: z.string(),          // 文本/Markdown/Mermaid/LaTeX/HTML 片段
  items: z.array(z.string()).optional(),          // bullets 使用
  // code 块增强：分步高亮行（如 "1|2-3|all"）与 diff 标记
  codeLang: z.string().optional(),
  codeHighlightLines: z.string().optional(),      // e.g. "1|2-3,5"
  codeDiff: z.boolean().optional(),
  // magic_move 块专用：多步代码快照序列
  magicSteps: z.array(z.string()).min(2).optional(),
  // artifact_embed 专用：在幻灯片中实时嵌入其他 Artifact 的子目标
  embedTarget: z.object({
    artifactId: z.string(),
    subId: z.string().optional(), // variantId / blockId / frameId
  }).optional(),
  // 渐进揭示与跨页过渡
  step: z.union([z.number().int().min(1), z.literal('with')]).optional(),
  steps: z.boolean().optional(),                  // 为 true 时列表逐项步进展示
  morphKey: z.string().optional(),                // 相邻两页同名块自动执行 FLIP 平滑移动过渡
  slot: z.enum(['header', 'main', 'left', 'right', 'footer']).default('main'),
  style: SlideBlockStyleSchema.optional(),
});

export const SlideSchema = z.object({
  slideId: z.string(),          // 稳定页 ID，如 "sl_01"
  layout: z.enum([
    'cover', 'section', 'statement', 'two_column', 'image',
    'quote', 'fact', 'code', 'metrics_grid', 'end', 'blank',
  ]),
  title: z.string().optional(),
  groupId: z.string().optional(),                 // 所属分组 ID（Grid 视图分排展示）
  free: z.boolean().default(false),               // 用户拖拽/缩放块后自动置 true，保留像素坐标
  hidden: z.boolean().default(false),             // 隐藏页：仅编辑可见，放映/PDF/PPTX 跳过且不占页码
  zoom: z.number().min(0.3).max(1).optional(),    // 密集页整体缩放兜底
  transition: z.enum(['view', 'fade', 'slide-left', 'slide-up', 'none']).optional(),
  notes: z.string().default(''),                  // 演讲者备注（Presenter Mode 展示）
  blocks: z.array(SlideBlockSchema),
});

export const SlideGroupSchema = z.object({
  id: z.string(),
  title: z.string(),
});

export const SlidesPayloadSchema = z.object({
  kind: z.literal('slides'),
  aspectRatio: z.enum(['16:9', '4:3']).default('16:9'),
  themePreset: z.enum(['paper', 'mono']).default('paper'),
  theme: z.enum(['auto', 'light', 'dark']).default('auto'),
  accentColor: z.string().default('#3186ff'),
  defaultTransition: z.enum(['view', 'fade', 'slide-left', 'slide-up', 'none']).default('view'),
  groups: z.array(SlideGroupSchema).default([]),
  slides: z.array(SlideSchema).min(1),
});
```

#### 2. Artboard（多方案对比 & 流程连线画布）

吸收原版 `canvas.json` 的分组/轮次提交模型、`tokens.css + props` 模板复用、设备仿真外壳与流程连线（Flows）：

```ts
export const ArtboardVariantSchema = z.object({
  id: z.string(),
  title: z.string(),
  summary: z.string().optional(),
  recommended: z.boolean().default(false),
  deviceFrame: z.enum(['desktop', 'phone', 'tablet', 'component']).default('component'),
  w: z.number().int().min(120).max(2560).default(640),
  h: z.number().int().min(120).max(2560).default(400),
  x: z.number().optional(),                       // 可选画布坐标（缺省由前端自动网格排布）
  y: z.number().optional(),
  // 完整自包含 HTML；或共享模板 HTML + 差异化 props（注入为 window.__CRAFT_PROPS__）
  html: z.string(),
  props: z.record(z.string(), z.unknown()).optional(),
});

export const ArtboardGroupSchema = z.object({
  id: z.string(),
  title: z.string(),
  mode: z.enum(['organize', 'choose', 'verify']).default('choose'), // choose 与 verify 严格互斥
  variantIds: z.array(z.string()),
  recommendedVariantId: z.string().optional(),
  selectedVariantId: z.string().optional(),
  verdict: z.enum(['pending', 'pass', 'reject']).optional(),        // mode === 'verify' 时使用
  from: z.string().optional(),                                      // verify 来源环境描述
  capturedAt: z.string().optional(),                                // ISO 捕获时间
});

export const ArtboardFlowEdgeSchema = z.object({
  id: z.string(),
  from: z.string(),                               // variantId 或 conditionId
  to: z.string(),
  label: z.string().max(32).optional(),
});

export const ArtboardFlowConditionSchema = z.object({
  id: z.string(),
  text: z.string(),
  x: z.number().optional(),
  y: z.number().optional(),
});

export const InspectorTweakSchema = z.object({
  variantId: z.string(),
  selector: z.string(),
  property: z.string(),                           // 如 'padding', 'color', 'fontSize'
  fromValue: z.string(),
  toValue: z.string(),
});

export const ArtboardPayloadSchema = z.object({
  kind: z.literal('artboard'),
  prompt: z.string(),
  roundStatus: z.enum(['draft', 'submitted']).default('draft'),     // 提交/撤回生命周期
  sharedTokensCss: z.string().optional(),         // 公共 CSS Variables（含 light/dark），避免每份 HTML 重复拷贝
  selectedVariantId: z.string().optional(),       // 兼容单组快捷选型
  variants: z.array(ArtboardVariantSchema).min(1).max(12),
  groups: z.array(ArtboardGroupSchema).default([]),
  edges: z.array(ArtboardFlowEdgeSchema).default([]),               // 流程连线视图
  conditions: z.array(ArtboardFlowConditionSchema).default([]),
  inspectorTweaks: z.array(InspectorTweakSchema).default([]),       // 用户在预览中做的临时样式微调
  removedElements: z.array(z.object({
    variantId: z.string(),
    selector: z.string(),
    text: z.string().optional(),
  })).default([]),                                // 用户在预览中标记移除的 DOM 元素
});
```

#### 3. HTML Bench（交互调参台）

在原有按 `id` 托管控件状态的基础上，增加原版 `data-ryugi-tweaks` 风格的**声明式参数清单（`tweakSchema`）**：

```ts
export const TweakControlDefSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('color'), default: z.string(), label: z.string().optional(), section: z.string().optional(), options: z.array(z.string()).max(32).optional() }),
  z.object({ type: z.literal('range'), default: z.number(), min: z.number(), max: z.number(), step: z.number().positive().default(1), label: z.string().optional(), section: z.string().optional() }),
  z.object({ type: z.literal('number'), default: z.number(), min: z.number().optional(), max: z.number().optional(), step: z.number().positive().optional(), label: z.string().optional(), section: z.string().optional() }),
  z.object({ type: z.literal('boolean'), default: z.boolean(), label: z.string().optional(), section: z.string().optional() }),
  z.object({ type: z.literal('enum'), default: z.string(), options: z.array(z.union([z.string(), z.object({ value: z.string(), label: z.string() })])).min(1).max(32), label: z.string().optional(), section: z.string().optional() }),
  z.object({ type: z.literal('text'), default: z.string().max(512), label: z.string().optional(), section: z.string().optional() }),
]);

export const HtmlBenchPayloadSchema = z.object({
  kind: z.literal('html'),
  html: z.string(),
  // HTML 内原生/自定义表单控件值字典（按稳定 id 恢复）
  controlState: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
  // 声明式参数清单（最多 32 个控件），前端自动生成右侧 Parameters 面板并注入 --tweak-<key>
  tweakSchema: z.record(z.string(), TweakControlDefSchema).optional(),
  tweakValues: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).default({}),
});
```

#### 4. Document（块级协同设计文档）

增强内联提问（`<ask>` 语义）、跨 Artifact 状态引用（`<ref>`）及富媒体块类型：

```ts
export const DocAskSchema = z.object({
  askId: z.string(),
  prompt: z.string(),
  options: z.array(z.object({
    value: z.string(),
    label: z.string(),
  })).optional(),                               // 省略则为开放文本输入框
  recommend: z.string().optional(),
  chosenValue: z.string().optional(),
  submitted: z.boolean().default(false),
});

export const DocRefSchema = z.object({
  targetKind: ArtifactTypeSchema,
  artifactId: z.string(),
  subId: z.string().optional(),                   // slideId / variantId / blockId / claimId
  label: z.string().optional(),
});

export const DocBlockSchema = z.object({
  blockId: z.string(),          // 8位短随机ID，如 "blk_a1b2"；修改内容时必须保持不变
  type: z.enum([
    'heading', 'paragraph', 'list', 'checklist', 'code',
    'mermaid', 'math', 'chart', 'callout', 'details', 'question',
  ]),
  level: z.number().int().min(1).max(4).optional(),
  markdown: z.string(),
  summary: z.string().optional(),                 // details 折叠标题
  chartSpec: z.record(z.string(), z.unknown()).optional(), // 结构化图表 JSON（bar/line/area/pie）
  asks: z.array(DocAskSchema).optional(),         // 块内嵌入的决策提问
  refs: z.array(DocRefSchema).optional(),         // 块内引用的其他 Artifact 芯片
  // 兼容 question 独立块写法
  options: z.array(z.string()).optional(),
  chosenOption: z.string().optional(),
});

export const DocumentPayloadSchema = z.object({
  kind: z.literal('document'),
  blocks: z.array(DocBlockSchema),
});
```

#### 5. Verify（反幻觉验收对照与核查报告）

吸收原版 `verify.xml` 的 **`judge: 'agent' | 'human'`**、**`copiedScalars` 原始输出锚定检验**、**`gaps` 缺口说明**与 **Reject 锁定原则**：

```ts
export const VerifyClaimSchema = z.object({
  id: z.string(),
  judge: z.enum(['agent', 'human']).default('agent'),
  claim: z.string(),
  resultSummary: z.string().optional(),           // 单行结果摘要，如 "897 passed (897)"
  // Copier 校验：此处声明的标量结果必须逐字出现在 rawOutput 中，否则宿主自动将 status 降级为 'unverified'
  copiedScalars: z.array(z.string()).default([]),
  command: z.string().optional(),
  from: z.string().optional(),                    // 环境与构建指纹，如 "local build @ 9f2a1c"
  capturedAt: z.string().optional(),              // 实际命令执行 ISO 时间
  status: z.enum(['verified', 'failed', 'unverified']),
  rawOutput: z.string().optional(),
  userVerdict: z.enum(['pending', 'pass', 'reject', 'waive']).default('pending'),
  // 若为 true，说明人类曾标记 Reject；即使 Agent 刷新了 rawOutput，仍需人类点 Pass 才能解锁
  humanLockedRejected: z.boolean().default(false),
});

export const VerifyGapSchema = z.object({
  id: z.string(),
  title: z.string(),
  why: z.string(),                                // 为什么当前无法验证
  needs: z.string(),                              // 解锁验证需要什么条件
  waived: z.boolean().default(false),
});

export const VerifyPayloadSchema = z.object({
  kind: z.literal('verify'),
  approvedVariantHtml: z.string().optional(),
  builtUrlOrHtml: z.string().optional(),
  linkedArtifactIds: z.array(z.string()).default([]), // 关联的 Artboard verify 组或子 Verify 报告
  claims: z.array(VerifyClaimSchema),
  gaps: z.array(VerifyGapSchema).default([]),
  overallVerdict: z.enum(['pending', 'pass', 'reject']).default('pending'),
});
```

### 3.4 顶层 Artifact 实体

```ts
export const ArtifactSchema = z.object({
  id: z.string(),               // 如 "art_01J..." 或语义 slug（lowercase-kebab）
  sessionId: z.string(),        // 关联的 DSH 会话 ID
  title: z.string(),
  rev: z.number().int().min(1), // 乐观锁版本号，每次变更 +1
  lastEditedBy: z.enum(['user', 'agent']).default('agent'),
  updatedAt: z.string(),
  // 人类编辑防覆盖账本：记录尚未被 Agent ack 消费的人类修改
  humanEditSeq: z.number().int().min(0).default(0),
  agentAckedSeq: z.number().int().min(0).default(0),
  pendingHumanChanges: z.array(HumanChangeEntrySchema).default([]),
  // 静态 + 运行时双阶段诊断状态
  diagnostics: ArtifactDiagnosticsSchema.default({}),
  payload: z.discriminatedUnion('kind', [
    SlidesPayloadSchema,
    ArtboardPayloadSchema,
    HtmlBenchPayloadSchema,
    DocumentPayloadSchema,
    VerifyPayloadSchema,
  ]),
  comments: z.array(CommentPinSchema).default([]),
});
```

---

## 4. 本地存储、并发防冲突与人类编辑保护（`src/host/store.ts` & `diagnostics.ts`）

### 4.1 磁盘目录规范

所有 Artifact 保存在当前工作区的 `.dsh-artifacts/` 目录下（首次初始化时建议自动检测或提示加入 `.gitignore`）：

```text
<workspaceRoot>/
└── .dsh-artifacts/
    └── <artifactId>/
        └── artifact.json       # 序列化后的完整 ArtifactSchema JSON
```

### 4.2 原子写入与乐观锁（`rev`）

1. **原子写入**：任何写操作必须先写入 `.dsh-artifacts/<artifactId>/artifact.json.tmp.<pid>`，调用 `fs.rename` 覆盖目标文件，防止读写撕裂。
2. **乐观锁（`rev`）**：
   * 前端提交用户修改时必须携带当前持有的 `expectedRev`。
   * 若磁盘上的 `rev !== expectedRev`，宿主返回 `CONFLICT` 错误并推送最新状态，避免覆盖 Agent 刚写入的更新。
3. **进程内事件广播**：由于宿主与 Web Server 共享同一个 Cordis 上下文，所有写入成功后直接通过 Cordis 事件（如 `ctx.emit('craft/updated', artifact)`）通知已连接的 Web 前端，**不需要使用 `chokidar` 监听文件变化**。

### 4.3 人类编辑防覆盖保护（`W_HUMAN_EDIT_OVERWRITTEN`）

借鉴原版 `document-engine.cjs` 的核心保护策略，在纯 TS 存储层实现**非阻塞但高可见的防覆盖账本**：

1. **写入记账**：当来自前端 RPC 的编辑修改了 Slides（文本、Look 样式、位置、Layout、顺序、备注）或 Document（`markdown`）或 HTML/Artboard 调参时，宿主自动递增 `humanEditSeq`，并将字段级变更追加到 `pendingHumanChanges`（同一目标+字段可合并最新 `currentValue` 而保留最早的 `previousValue`）。
2. **读取消费（Ack）**：Agent 调用 `artifact_get` 读取 Artifact 时，宿主返回完整的 `pendingHumanChanges` 列表，并将 `agentAckedSeq` 推进到读取时的 `humanEditSeq`（或提供显式 `ackChanges` 参数）。
3. **覆盖检测与告警**：当 Agent 调用 `artifact_patch_slides` 或 `artifact_patch_doc` 时：
   * 若目标 `slideId` / `blockId` 上存在**未消费的人类修改（`seq > agentAckedSeq`）**，宿主**默认拒绝写入该冲突块并返回 `E_UNCONSUMED_HUMAN_EDITS`**，强制 Agent 先调用 `artifact_get` 了解人类修改；
   * 若 Agent 已读取但新提交的值把人类刚改过的字段改回旧值或删除了人类编辑过的块，且未显式声明 `overwriteReason`，宿主允许落盘但在 Tool Result 的 `warnings` 中注入 **`W_HUMAN_EDIT_OVERWRITTEN`**（精确指明 `slideId` / `blockId`、人类写了什么、当前被改成了什么），提示 Agent 立即保留用户意图。

### 4.4 双阶段诊断引擎（`src/host/diagnostics.ts`）

* **静态校验（写入即算）**：
  * ID 唯一性检查（`slideId`、`blockId`、`variantId`、`claim.id`）；
  * Look 样式越界检查与 Slides `free` 坐标完整性检查；
  * Artboard 分组互斥检查（`choose` 与 `verify` 不可共存）；
  * Document `<ref>` 跨 Artifact 引用有效性检查（目标或子 ID 缺失生成 `W_BROKEN_REF`）；
  * **Verify 标量锚定检查**：若 `judge === 'agent'` 的 Claim 声明了 `copiedScalars`，宿主检查每个标量字符串是否真实存在于 `rawOutput` 子串中，若不存在或缺少 `rawOutput`/`from`，强制将 `status` 降级为 `'unverified'` 并生成 `E_VERIFY_UNANCHORED` 告警。
* **浏览器运行时校验（前端渲染后 RPC 上报）**：
  * **Slides 1280×720 溢出检测**：前端在 `SlidesView` 渲染基准画布后，通过 `scrollHeight > clientHeight` / `scrollWidth > clientWidth` 测量每个非隐藏页是否溢出，并通过 RPC `craft.reportRuntimeDiagnostics({ artifactId, rev, issues })` 回传 `W_SLIDE_OVERFLOW`。
  * **iframe 异常与裁剪检测**：`iframe-bridge.ts` 捕获 `window.onerror`、`unhandledrejection` 与容器溢出（`W_BOARD_CLIPPED`），实时回报宿主。
  * **Pending 语义**：只要 `diagnostics.browserCheckedRev < artifact.rev`，UI 与 `artifact_get` 均展示 `browserPending: true`（提示“改动尚未经浏览器画面核验”）。

---

## 5. Cordis 宿主插件、工具集与投递协议（`src/host/`）

### 5.1 注册给模型的工具（`ctx.tools.register`）

所有工具必须在 `ctx.effect()` 作用域内注册，确保插件卸载或 HMR 重载时自动清理：

| 工具名 | 用途 | 关键入参 |
| :--- | :--- | :--- |
| `artifact_create` | 创建一个新的 Slides / Artboard / HTML Bench / Document / Verify 产物，并在 Chat 中插入交互卡片 | `title`, `payload`（完整初始结构） |
| `artifact_get` | 读取最新内容、用户手工编辑结果、`pendingHumanChanges`、双阶段 `diagnostics`、未解决批注与当前 `snapshotRev` | `artifactId`, `ackHumanChanges?`（默认 `true`） |
| `artifact_patch_slides` | 针对 Slides 做局部更新，保留未改动页面、用户手改 Look 属性与批注；触发防覆盖保护检测 | `artifactId`, `ops`（`replaceSlide` / `insertSlideAfter` / `deleteSlide` / `reorderSlides` / `patchBlock` / `setTheme`）, `replyToComments?`, `overwriteReason?` |
| `artifact_update_html` | 更新 Artboard 某个方案或 HTML Bench 的 HTML / `sharedTokensCss`；**严格保留** `comments`、`controlState` 与兼容的 `tweakValues` | `artifactId`, `variantId?`, `html`, `sharedTokensCss?`, `replyToComments?` |
| `artifact_patch_doc` | 按 `blockId` 局部增删改 Document 块，禁止整篇覆盖；可同时标记已答复 `<ask>` 与回复指定批注 | `artifactId`, `ops`（`replace` / `insertAfter` / `delete`）, `noteAsks?`, `replyToComments?` |
| `artifact_patch_verify` | 增量更新 Verify 报告的 `claims`（命令输出、`copiedScalars`、`from`、`capturedAt`）或 `gaps`，并保留已被人类锁定的 `reject` 状态 | `artifactId`, `upsertClaims?`, `upsertGaps?`, `replyToComments?` |
| `artifact_resolve_comments` | 将用户批注标记为 `resolved` 并附带 Agent 回复；内置 **Unread Guard** 与 **Verify Reject 锁定校验** | `artifactId`, `snapshotRev`, `resolutions` (`[{ commentId, reply }]`) |

**两大核心联动安全阀**：
1. **Unread Guard（防未读误关批注，借鉴原版 `E_REJECT_OPEN`）**：当 Agent 在工具中调用 `replyToComments` 或 `artifact_resolve_comments` 时，必须传入其读取批注时拿到的 `snapshotRev`（若同轮内未读过且期间有新人类消息到达则拒绝）。如果某条批注在 `snapshotRev` 之后又有新的人类追问（`unreadByAgent === true`），宿主拒绝将该批注置为 `resolved`，返回明确错误提示 Agent 先调用 `artifact_get` 读取最新追问。
2. **Verify Reject 锁定**：锚定到 `verify_item` 且当前处于人类 `reject` 状态的批注，Agent 只能通过 `replyToComments` 追加说明（此时 `waitingOn` 变为 `'human'`），不能直接置为 `resolved`，必须由人类点击 `Pass` 或 `Waive` 后关闭。
3. **孤儿批注降级**：当 `artifact_patch_slides` 删除了某页、或 `artifact_patch_doc` 删除了某 `blockId` 时，宿主不删除锚定在该目标上的未解决 `CommentPin`，而是将其标记为 `orphan: true` 保留在右侧批注栏中，避免用户反馈静默蒸发。

### 5.2 Chat 内嵌节点（`SessionEventMap` + `ConversationNodeDefinition`）

* 当 `artifact_create` 执行成功时，宿主向当前会话追加一条自定义会话事件（或写入结构化 Tool Result），使 DSH Chat 历史记录中持久保留该 Artifact 卡片的引用（`artifactId`、`title`、`kind`）。
* 即使刷新浏览器或重启 DSH，前端也能通过 `ConversationNodeDefinition` 渲染出对应的 Artifact 入口卡片，并实时订阅 `craft/updated` 刷新卡片上的状态徽章（未解决批注数、人类未提交草稿、溢出/错误诊断角标）。

### 5.3 反馈回传与双态唤醒闭环（`src/host/feedback.ts`）

参考原版 `.dsh/index.mjs` 对 DSH 会话控制器的真实调用方式，当用户在前端工作区点击 **“提交反馈给 Agent (Submit Feedback)”** 时：

1. 前端通过 RPC 调用宿主接口 `craft.submitFeedback({ artifactId, expectedRev, action, selectedVariantId?, groupDecisions?, askAnswers?, claimVerdicts?, newComments })`。
2. 宿主执行原子校验与落盘（`rev + 1`），若是 Artboard 选型则将 `roundStatus` 置为 `'submitted'`（支持用户随后点 Withdraw 撤回）。
3. 宿主构造结构化、紧凑且带明确操作指引的 `user` 角色消息（`source: { kind: 'plugin:dsh-craft', form: 'notice', summary }`），例如：

```text
[Craft 反馈] Artifact: "Q4 架构演进汇报" (id: art_01J..., kind: slides, rev: 4)
- 人类未消费编辑 (1项):
  * slide sl_02 / block sb_01 (title): "Q4 架构规划" -> "Q4 架构演进与降本实践"
- 浏览器运行时诊断:
  * [W_SLIDE_OVERFLOW] slide sl_03 内容超出 1280×720 画布底边
- 未解决批注 (2条, waitingOn: agent):
  1. [comment_id: c_201 | 锚点: slide sl_03, block sb_04]: "这里的数据太密了，拆成两张 metric 卡片"
  2. [comment_id: c_202 | 锚点: slide sl_05]: "补充一页对比现有方案和迁移成本的演讲者备注"
请先调用 artifact_get 确认用户最新编辑与 snapshotRev，再调用 artifact_patch_slides 局部更新并保留人类修改，最后回复对应 comment_id。
```

4. **双态唤醒（`deliverWake`）**：通过 `ctx.agents?.get(sessionId)` 或 `ctx.sessionController?.resolveAgent(sessionId)` 获取当前活跃 Agent 实例：
   * 若 `agent.status === 'idle'` 且存在 `agent.followup`，调用 `agent.followup(message)` 唤醒新一轮推理；
   * 若 Agent 正在运行中且存在 `agent.inject`，调用 `agent.inject(message)` 实时注入当前回合，避免打断或丢失反馈；
   * 过滤派生子代理（Subagent），仅向主控会话投递。

---

## 6. Web 前端设计与交互规范（`src/client/`）

### 6.1 Chat 卡片与工作区分离

* **Chat 内嵌态（`ArtifactCard.tsx`）**：在对话流中占一张紧凑卡片，展示标题、Artifact 类型徽章（如 Slides 页数、Artboard 方案数）、状态胶囊（待决策 / 等待你确认 / 有 N 条未解决批注 / 已通过）、运行时诊断提示（如 `1 页溢出`），以及“打开工作区”按钮（Slides 卡片额外提供“直接放映”与“演讲者模式”快捷按钮）。
* **工作区态（`WorkspaceModal.tsx`）**：点击卡片展开全屏或右侧大抽屉视图，包含：
  * **顶部工具栏**：Artifact 标题、版本同步状态（同步中 / 冲突刷新 / 运行时检测状态）、快捷操作（如导出 `.pptx` / PDF、视图模式切换）；
  * **主画布区**：对应 Artifact 专属交互视图；
  * **右侧协作面板**：Tab 切换 **批注列表（含 `waitingOn` 过滤与孤儿批注区）** 与 **参数/样式调节面板（`TweakPanel.tsx`）**；
  * **底部提交栏**：区分“本地草稿中”与“已提交给 Agent（可撤回 Withdraw）”，显式提供“提交反馈给 Agent”主按钮。

### 6.2 各视图实现要点

#### Slides 视图（`SlidesView.tsx` & `PresenterView.tsx`）

1. **双模式视图切换（单页编辑 ↔ 分组缩略图 Grid）**：
   * **单页编辑态**：左侧缩略图栏（支持拖拽重排页序 `reorderSlides`、复制/隐藏/跳过单页）+ 中央 `1280×720` 等比缩放画布（CSS `transform: scale(...)`，自适应 DSH Light/Dark 主题与 `paper`/`mono` 预设）+ 底部可折叠演讲者备注栏（`notes` 防抖自动保存）。
   * **Grid 视图**：按 `SlideGroupSchema`（`groups`）分排展示全部幻灯片，标记 `hidden` 页（半透明虚线框）与溢出告警页（红色溢出角标），方便整体编排演讲节奏。
2. **页面内直接编辑、自由拖拽降级与 Look 调节面板**：
   * 双击任意块进入就地编辑，失焦/防抖（500ms）后携带 `expectedRev` 写回宿主并记入 `pendingHumanChanges`。
   * 单击选中块时，在画布四边显示拖拽手柄；一旦用户拖动或缩放块尺寸，该页自动置为 `free: true` 并锁定所有块的 `1280×720` 像素坐标（`x/y/w/h`），后续 Agent 增量修改必须保留该坐标。
   * 右侧 `TweakPanel` 开放受约束的 **11 项 Look 属性**调节（`size`, `weight`, `font`, `leading`, `tracking`, `pad`, `fill`, `opacity`, `radius`, `border`, `shadow`）与 `fit: 'shrink'` 开关。
3. **1280×720 真实溢出测量回传**：
   * 画布每次渲染新 `rev` 后，使用 `ResizeObserver` / DOM `scrollHeight > clientHeight` 检查所有非隐藏页与文本块，若发生内容溢出或被裁剪，立即通过 RPC 上报 `W_SLIDE_OVERFLOW` 到宿主 `diagnostics.runtimeIssues`，并在缩略图左上角标红提示。
4. **批注模式与跨页/步进渲染**：
   * 支持列表逐条步进（`steps`）、代码高亮步进（`codeHighlightLines`）与 `magic_move` 代码 Diff 过渡。
   * 点击画布上任意块（或框选多块 `blockIds`）挂载 `kind: 'slide_block'` Pin 气泡。
5. **全屏放映与双屏演讲者模式（`PresenterView.tsx`）**：
   * **全屏放映**：Fullscreen API 隐藏编辑 UI，自动过滤 `hidden: true` 页，支持 `←` / `→` / `Space` / `Esc` 翻页与步进。
   * **双屏演讲者模式**：通过 `window.open` 打开独立子窗口，两者通过 `BroadcastChannel('dsh-craft-presenter:' + artifactId)` 实时双向同步：
     * **页码与动画步序（`slideIndex` + `stepIndex`）**；
     * **激光笔坐标（`laser: { x, y } | null`）**；
     * **实时手绘批注墨迹（`ink` 矢量笔画增删与 `reset`）**。
     * 主屏/观众窗口严格隐藏 `notes` 与 `hidden` 页；演讲者窗口展示“当前页 + 下一页/下一步预览 + `notes` 提词器 + 计时器 + 激光笔/画笔工具栏”。
6. **双格式导出（`.pptx` & PDF）**：
   * **`.pptx` 导出（`exportPptx.ts`）**：使用 `pptxgenjs` 遍历非隐藏 `slides`，按 `layout` 与 `style` 映射为原生文本框、列表、指标卡片、代码块与 `slide.addNotes(notes)`；对于 `mermaid`/`math`/`artifact_embed` 等复杂块可先光栅化为高分 PNG 嵌入 PPT。
   * **PDF 导出（`exportPdf.ts`）**：注入 `@page { size: 1280px 720px; margin: 0; }` 与 `@media print` 样式，过滤隐藏页并将多步动画展开为最终态后触发浏览器精确分页打印导出。

#### Artboard 视图（`ArtboardView.tsx`）

* **画布模式与流程连线模式（Flows）**：
  * 支持无限画布缩放/平移（网格背景 + 卡片编组边框），每个分组标明 `choose`（选型模式，单选 + `Recommended` 徽章）或 `verify`（验收模式，默认 2 列对照布局，展示 `from` 与 `capturedAt`）。
  * 当存在 `edges` 时，画布自动绘制 SVG 贝塞尔连线与 `conditions` 分支菱形节点，清晰呈现多屏交互跳转路径。
* **共享 Tokens + `props` 注入与设备外壳**：
  * 渲染每个 Variant 的 `<iframe sandbox="allow-scripts" srcDoc={wrappedHtml} />` 前，宿主/前端自动注入 `<style id="craft-tokens">{sharedTokensCss}</style>`、`<script>window.__CRAFT_PROPS__ = ...</script>` 与 `iframe-bridge.ts`。
  * 若 `deviceFrame === 'phone'`，外层包裹标准 402×874 移动端仿真壳（含状态栏与 Home Indicator 占位），免去 Agent 手写设备壳的冗余 HTML。
* **DOM 节点定位与 Inspector 微调**：
  * 注入的 `iframe-bridge.ts` 在批注/检视模式下悬停高亮目标元素，点击时通过 `postMessage` 回传：`selector`（优先 `[data-art-id]` / `[data-testid]` / `#id` / CSS 路径）、`text` 摘要、React Fiber 组件名（如可读取）、源码位置与 `xRatio`/`yRatio`。
  * 用户可在侧边 Inspector 对选中 DOM 节点临时微调样式（记录到 `inspectorTweaks`）或标记“预览移除”（记录到 `removedElements`），连同 Pin 批注一起提交给 Agent 落回源码。

#### HTML Bench 视图（`HtmlBenchView.tsx`）

* **双轨状态持久化**：
  1. **控件状态托管**：`iframe-bridge.ts` 监听表单变化并通过 `postMessage({ type: 'STATE_CHANGE', state })` 实时同步给 `controlState`；Agent 更新 `html` 导致重载后，父组件在 `iframe.onload` 后立即下发 `RESTORE_STATE`。
  2. **声明式参数面板（`data-craft-tweaks`）**：若 HTML 中包含 `<script type="application/json" data-craft-tweaks>`（或 Payload 携带 `tweakSchema`），右侧自动生成统一的 `TweakPanel`（支持 `color | range | number | boolean | enum | text`），并将参数实时写入 iframe `<html>` 的 CSS 变量 `--tweak-<key>` 与 `window.__CRAFT_TWEAKS__`，支持一键 Reset，且代码重写时不丢失仍有效的参数值。
* **运行时异常捕获**：`iframe-bridge.ts` 监听 `error` 与 `unhandledrejection`，回传给宿主记录到 `diagnostics.runtimeIssues`。

#### Document 视图（`DocumentView.tsx`）

* 基于 `@tiptap/react` 渲染 `DocumentPayload.blocks`，每个块外层绑定 `data-block-id={block.blockId}`，正文修改防抖（500ms）后写回宿主并记入 `pendingHumanChanges`。
* **内联提问（`asks`）**：渲染为嵌入段落或卡片中的单选药丸组 / 开放输入框，显示 `Recommended` 提示；用户选择后先呈草稿态，点击提交栏后统一随反馈发送给 Agent。
* **跨产物引用芯片（`refs`）**：渲染为可点击的状态芯片（如 `[Artboard · 方案B 已选中]` / `[Verify · 2项待核验]`），点击直接在右侧滑出预览抽屉，无需跳出当前文档上下文。
* **原生图谱与图表**：代码块支持高亮与折叠，原生渲染 `mermaid` 流程图、`math` KaTeX 公式及 `chart` 结构化统计图。

#### Verify 视图（`VerifyView.tsx`）

* **上半区（UI 对照）**：若存在 `approvedVariantHtml` 和 `builtUrlOrHtml`，渲染可切换“并排对比 / 滑块对比”的双栏视图。
* **下半区（反幻觉核查清单 & 缺口面板）**：
  * 按 `from`（环境指纹）分组渲染 `claims`，展示状态徽章（`verified` / `failed` / `unverified`）、**标量证据锚定标识**（若 `copiedScalars` 未在 `rawOutput` 中命中，显著标红提示“待人工核验：摘要数值未在日志中匹配”）、可折叠 `rawOutput` 终端日志，以及 `Pass` / `Reject` / `Waive` 按钮。
  * **Reject 锁定提示**：一旦某条 Claim 被用户点 `Reject`（`humanLockedRejected: true`），即使 Agent 刷新了日志，界面仍显著标注“曾被驳回，需人工复核后点击 Pass”，防止误通过。
  * 底部展示 `gaps`（无法自动化验证的环境缺口清单），支持用户直接点 `Waive`（豁免）或留言说明。

---

## 7. Prompt 引导规范（`src/host/prompt.ts`）

通过 `ctx.systemPrompt`（或会话引导消息）注入精简的系统提示词片段，指导模型正确使用工具：

1. **何时触发**：当用户要求制作汇报/分享/发布用的 PPT（Slides）、设计 UI 布局、对比多种交互方案、编写架构/技术设计文档需要评审、调试动画/组件参数、或汇报构建验收结果时，优先调用 `artifact_create` 而不是在对话中输出大段文字描述。
2. **Slides 生成与增量规范**：
   * 必须先规划多样化的页面序列（`cover` → `section` / `statement` / `two_column` / `fact` / `code` / `image` → `end`），避免全篇使用同一种标题+列表模板；每页聚焦 1 个核心信息、不超过 3～5 条精炼要点，详细口播稿写入 `notes`。
   * 后续修改必须调用 `artifact_patch_slides` 并严格保留未改动页面的 `slideId`、`blockId`、用户拖拽后的 `free` 坐标及 Look 样式属性；禁止整套覆盖重建。
   * 看到 `W_SLIDE_OVERFLOW` 诊断告警时，主动精简文案、拆分页面或微调 `zoom`/`fit: 'shrink'`。
3. **Artboard 与 HTML Bench 约束**：
   * 多方案仅局部 token/开关不同时，优先使用 `sharedTokensCss` + 同一份 HTML 模板配合 `props` 变体参数，不要复制粘贴多份冗长 HTML。
   * 需要用户调节 UI/动画参数时，优先通过 `tweakSchema`（或 `<script type="application/json" data-craft-tweaks>`）声明参数，而非手写重复的滑块 DOM；关键容器必须标注 `data-art-id="..."`。
4. **Document 增量规范**：修改已有 Document 时必须调用 `artifact_patch_doc` 并严格引用原有的 `blockId`，跨页面引用使用 `refs` 而不是手写链接文本。
5. **Verify 反幻觉约束**：`judge === 'agent'` 的 Claim 必须附上真实命令输出的 `rawOutput`、`from` 与 `capturedAt`，且 `copiedScalars` 中的数值必须与日志逐字一致；无法验证的项目诚实写入 `gaps`，禁止伪造通过状态。
6. **人类编辑保护与批注闭环**：收到 `[Craft 反馈]` 或遇到 `E_UNCONSUMED_HUMAN_EDITS` / `W_HUMAN_EDIT_OVERWRITTEN` 提示时，**必须先调用 `artifact_get`** 消费人类最新编辑与 `snapshotRev`，再逐条增量更新并回复 `commentId`。

---

## 8. AI 实施里程碑（开发顺序）

请按以下 4 个阶段顺序编码与自测，每阶段完成后运行 `tsc --noEmit` 与 `rstest` 验证通过再进入下一阶段：

| 阶段 | 交付内容 | 验收标准 |
| :--- | :--- | :--- |
| **M1: 契约、存储与保护账本** | `src/shared/schema.ts`、`src/shared/tweaks.ts`、`src/host/store.ts`、`src/host/diagnostics.ts`、`tests/store.test.ts`、`tests/diagnostics.test.ts` | 覆盖 5 类 Artifact 与 Tweaks 的 Zod 校验；并发写入触发 `rev` 冲突保护；原子写入无残缺文件；`pendingHumanChanges` 记账与 `copiedScalars` 标量锚定校验通过 |
| **M2: Cordis 宿主与安全闭环** | `package.json`、`cordis.patch.yml`、`src/host/index.ts`、`tools.ts`、`feedback.ts`、`prompt.ts`、`tests/comments.test.ts` | 插件可被 `dsh --profile web` 正常挂载；7 个 `ctx.tools` 注册成功；Unread Guard 拦截未读追问误关闭；Verify Reject 锁定生效；`submitFeedback` 通过 `deliverWake` 自动唤醒 `agent.followup()` / `agent.inject()` |
| **M3: 前端基座与核心 Slides** | `src/client/index.ts`、`ArtifactCard.tsx`、`WorkspaceModal.tsx`、`TweakPanel.tsx`、`SlidesView.tsx`、`PresenterView.tsx`、`exportPptx.ts`、`exportPdf.ts`、`tests/patch.test.ts` | Chat 内显示卡片；1280×720 缩放与溢出测量上报、自由拖拽降级 `free`、Look 面板调参、分组 Grid、双屏演讲者模式（页码/步序/激光笔/墨迹同步）、`.pptx`/PDF 导出与 `W_HUMAN_EDIT_OVERWRITTEN` 全部跑通 |
| **M4: 视觉画板、文档与验收** | `ArtboardView.tsx`、`HtmlBenchView.tsx`、`DocumentView.tsx`、`VerifyView.tsx`、`PinOverlay.tsx`、`iframe-bridge.ts` | iframe 沙箱 Pin 批注（含组件/CSS 定位与 Inspector 微调）、Flows 流程连线、HTML Tweaks 面板与控件状态保留、Document 内联 Ask/Ref 块级协同与 Verify 标量校验及 Reject 锁定全部跑通 |
