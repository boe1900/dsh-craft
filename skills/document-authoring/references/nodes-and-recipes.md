# Document LiteXML Nodes & Recipes Reference

> Adapted for DSH Craft from `@haklex/rich-litexml` (`litexml-authoring`, MIT) and Artideck artifact conventions (Artideck License 1.1, internal use).

## Quick Node Disambiguation

| Need | Use | Avoid |
| --- | --- | --- |
| Prose / explanation | `<p>` | bare unwrapped text under `<doc>` |
| Quoted external text | `<blockquote attribution="...">` | `<alert>` |
| Semantic callout / warning | `<alert type="note\|tip\|important\|warning\|caution">` | `<blockquote>` |
| Document-wide status or announcement | `<banner type="note\|tip\|important\|warning\|caution">` | Repeated banners for individual sections |
| Numbers compared over categories / time | `<chart>` | `<table>` / prose |
| Exact attribute / status matrix | `<table>` (`<th><p>...</p></th>`) | `<grid>` / Markdown pipe tables |
| Multi-column editorial cards | `<grid cols="2" gap="20px"><cell>...</cell></grid>` | `<table>` |
| Flow / sequence / state diagram | `<mermaid>` | ASCII art in `<codeblock>` |
| Rich spatial diagram / multi-page board | `whiteboard` artifact + `<p><ref whiteboard="board-id" embed="true"/></p>` | `<mermaid>` when layout needs freehand positioning |
| Numbered multi-block procedure | `<steps><step title="...">...</step></steps>` | `<ol>` |
| Short ordered list / checklist | `<ol>` / `<ul type="check">` | `<steps>` |
| Collapsible secondary logs / config | `<details summary="...">...</details>` | inline `<spoiler>` |
| Single-language code | `<codeblock lang="ts">...</codeblock>` | `<code-snippet>` |
| Multi-file code snippet | `<code-snippet><file name="..." lang="...">...</file></code-snippet>` | repeated `<codeblock>` |
| Inline decision / option pick | `<ask id="..." recommend="..."><option value="...">...</option></ask>` | plain bullet lists |
| Open investigation gap in draft | `<pending intent="..." />` | TODO comments in prose |

---

## Structural & Inline Tags

- **Headings**: `<h1>` through `<h6>` (optional `id`, `align`).
- **Paragraph**: `<p>` (optional `id`, `align`). Always wraps prose.
- **Inline formatting** (only inside `<p>`, `<h1>`–`<h6>`, `<li>`, `<th>`, `<td>`):
  - `<b>` / `<strong>`, `<i>` / `<em>`, `<u>`, `<s>` / `<del>` / `<strike>`, `<code>`, `<sub>`, `<sup>`, `<mark>`, `<br />`
  - `<a href="https://..." target="_blank">Link text</a>`
  - `<spoiler>hidden reveal</spoiler>`, `<ruby rt="yomi">Kanji</ruby>`, `<tag>AI</tag>`, `<mention platform="github" handle="user">Display</mention>`
- **Lists**:
  - Unordered: `<ul><li><p>Item</p></li></ul>`
  - Ordered: `<ol start="1"><li><p>Step</p></li></ol>`
  - Checklist: `<ul type="check"><li checked="true"><p>Done</p></li><li checked="false"><p>Todo</p></li></ul>`
- **Tables**:
  - `<table><tr><th><p>Header</p></th></tr><tr><td><p>Cell</p></td></tr></table>`
- **Quote & Divider**:
  - `<blockquote attribution="— Author"><p>Quote</p></blockquote>`
  - `<hr />`

---

## Extension Tags Supported in DSH Craft

### `<chart>` — Data Visualization (`@haklex/rich-ext-chart`)
```xml
<chart>{
  "version": 1,
  "type": "bar",
  "title": "区域 P99 延迟对比",
  "subtitle": "灰度前 vs 改造后 (7d)",
  "x": "region",
  "series": [
    { "key": "before", "label": "改造前" },
    { "key": "after", "label": "改造后" }
  ],
  "highlight": "after",
  "format": { "unit": "ms", "compact": true, "decimals": 0 },
  "refs": [{ "y": 280, "label": "SLA 阈值" }],
  "data": [
    { "region": "Tokyo", "before": 312, "after": 148 },
    { "region": "Virginia", "before": 390, "after": 214 }
  ],
  "source": "PulseWatch 7d benchmark"
}</chart>
```
**Rules**:
- `type`: `"bar"` | `"line"` | `"area"` | `"pie"` | `"scatter"` (at most 6 series; `"pie"` has <= 6 rows and no negative values).
- `series` MUST use `"key"` (never `"field"`). Every row in `data` must define `x` and all `series[].key` fields as numbers or `null`.
- `highlight` MUST be a `series.key` (e.g. `"after"`), NEVER a category row value (e.g. `"Tokyo"`).

### `<mermaid>` — Diagrams

Escape literal XML characters in Mermaid source. Put the diagram type on its own line, followed by one statement per line. Use a stable block ID. Pele handles rendering in Haklex. Fix errors reported as `E_MERMAID_PARSE` on the indicated block.

```xml
<mermaid id="request-flow">
flowchart LR
  A["收到请求&lt;br/&gt;校验参数"] --&gt; B{"通过？"}
  B --&gt;|通过| C["处理请求"]
  B --&gt;|拒绝| D["返回错误"]
</mermaid>
```

For sequence diagrams, start with `sequenceDiagram` and use lines such as `Client-&gt;&gt;API: 发起请求`. For state diagrams, start with `stateDiagram-v2` and use lines such as `[*] --&gt; Idle`. Put the source directly inside the block without a Markdown fence.

### `<codeblock>` & `<code-snippet>`
```xml
<codeblock lang="ts">
export function clampThreshold(ms: number): number {
  return ms &lt; 50 ? 50 : ms;
}
</codeblock>
```

For multiple files, give each file its own name and language.

```xml
<code-snippet>
  <file name="example.xml" lang="xml">&lt;p&gt;Example&lt;/p&gt;</file>
  <file name="run.sh" lang="bash">npm run verify</file>
</code-snippet>
```

### `<math>` — KaTeX Equations
```xml
<p>采样间隔由公式 <math>d(n) = \min(30000, 500 \cdot 2^n)</math> 决定。</p>
<math display="block">P_{99}(W) = \inf \{ x : F_W(x) \ge 0.99 \}</math>
```

### `<alert>`, `<banner>`, `<details>`, `<steps>`, `<grid>`

Place a banner near the title when the whole document has a status or announcement. Place an alert in the section it applies to. Both default to `note`.

```xml
<banner type="note"><p>评审状态：待确认告警抑制窗口。</p></banner>

<alert type="warning">
  <p>调整冷却窗口前需先关联 <ref whiteboard="pulsewatch-topology" />。</p>
</alert>

<steps>
  <step title="开启边缘退避">
    <p>探针侧执行指数退避并附带 Jitter。</p>
  </step>
  <step title="验证告警降噪">
    <codeblock lang="bash">npm run verify:noise</codeblock>
  </step>
</steps>

<details summary="查看完整采样配置" open="false">
  <codeblock lang="json">{ "intervalMs": 5000, "jitter": 0.2 }</codeblock>
</details>
```

### `<footnote>` & `<footnote-section>`
```xml
<p>当前口径采用滑动 5 分钟窗口<footnote ref="1" />。</p>
...
<footnote-section>
  <def ref="1">剔除探针冷启动前 30 秒采样点。</def>
</footnote-section>
```

### `<ask>`, `<ref>`, `<pending>`
```xml
<p>默认抑制策略：
  <ask id="suppression-mode" recommend="adaptive">
    <option value="fixed">固定 15 分钟</option>
    <option value="adaptive">自适应冷却</option>
  </ask>
</p>

<!-- Use an existing whiteboard ID from the current workspace -->
<p><ref whiteboard="pulsewatch-topology" embed="true">核心链路拓扑</ref></p>
<p>打开 <ref whiteboard="pulsewatch-topology">原白板</ref>。</p>

<!-- Explicit placeholder while draft is incomplete -->
<pending intent="待补充 50k QPS 下的内存占用压测表" />
```

To embed one region, add the ID of a Frame element on the current page. Use the page source returned by `artifact_get` with `view: "feedback"` to find the Frame. Omit `frame` for a full-page preview. `main` is a page ID.
