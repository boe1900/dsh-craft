---
name: document-authoring
description: Use when creating or updating a DSH Craft Document (`kind: "document"`, Haklex LiteXML `doc.xml`), deciding between Document vs Whiteboard/Artboard/Slides/HTML/Verify, authoring diagrams/charts/steps/tables/inline questions, or resolving document comments.
user_invocable: true
---

# DSH Craft Document Authoring

Documents (`kind: "document"`) are interactive engineering specs, architecture proposals, reviews, and walkthroughs rendered with Haklex Rich Editor + LiteXML (`<doc>...</doc>`). Write structured XML directly via `artifact_create` or patch blocks incrementally via `artifact_patch_doc`.

For complete tag attributes, `<chart>` `ChartSpec` schema, and node recipes, read [`references/nodes-and-recipes.md`](./references/nodes-and-recipes.md) or call the `artifact_doc_guide` tool.

---

## 1. Choose the Right Artifact Type First

| What is being decided or explained | Artifact `kind` | Why |
| --- | --- | --- |
| Architecture, engineering design, RFC, code review, proposal, postmortem, walkthrough | `document` | Prose + structure + inline diagrams, charts, tables, collapsible details, and `<ask>` choices |
| Structure still taking shape — parts, roles, data flows — or human will sketch | `whiteboard` | Freeform Excalidraw multi-page canvas |
| UI directions, layouts, screen flows, comparing multiple visual variants | `artboard` | Side-by-side HTML variants with `choose` / `verify` round controls |
| Tuning one surface, component, micro-interaction, or live parameter explorer | `html` | Single interactive HTML bench with `data-craft-tweaks` |
| Audience presentation with speaker notes | `slides` | Deck with layouts, step reveals, and notes |
| Proving behavior from real command outputs, numbers, and tested gaps | `verify` | Anchored claims (`rawOutput` + `copiedScalars`) and honest `<gap>` items |

**Whiteboard -> Document synergy**:
- Sketch on a `whiteboard` while boxes and arrows are the open question; once settled, write a `document` that explains the tradeoffs and embeds the whiteboard via `<p><ref whiteboard="<slug>" frame="<frameId>" embed="true" /></p>`.
- Explaining an **existing** architecture -> `document` (with `<mermaid>` and/or embedded `<ref whiteboard=... embed="true"/>`). Working one out visually together -> `whiteboard`.
- Same topic: update in place (`artifact_patch_doc`). New topic: create a new kebab-case slug `id`.

---

## 2. Choose Blocks for the Reader

Do not write a wall of paragraphs. Match each piece of information to the highest-signal block:

- **Relationships / flows / sequence** -> `<mermaid>` (clean flowchart / sequenceDiagram / stateDiagram-v2) OR embedded `<ref whiteboard="..." frame="..." embed="true" />`. Never draw ASCII box diagrams inside `<codeblock>`, and never generate fake screenshots of text.
- **Comparing numbers across categories / before-after / time** -> `<chart>` (with `<![CDATA[{ "version": 1, ... }]]>`); static tables only when exact lookup numbers matter.
- **Exact attributes, API fields, status matrices** -> `<table>` (`<tr>` with `<th><p>...</p></th>` / `<td><p>...</p></td>`).
- **Ordered multi-block procedure (commands + explanation)** -> `<steps>` with `<step title="...">` (omit manual numbering in titles; renderer numbers them). Short single-line items -> `<ol>`.
- **Task tracking / readiness** -> `<ul type="check"><li checked="true"><p>Done</p></li></ul>`.
- **Callouts vs citations**: warnings, notes, tips, caveats -> `<alert type="note|tip|important|warning|caution">` (with `<p>` child); top announcement -> `<banner type="info|warning|...">`; cited external quote -> `<blockquote attribution="— Source"><p>...</p></blockquote>`.
- **Secondary depth / raw payload / long logs** -> `<details summary="展开详情"><p>...</p></details>` (omit `open="true"` to default collapsed).
- **Decisions needing human pick** -> `<ask id="kebab-id" recommend="opt-a"><option value="opt-a">Option A</option><option value="opt-b">Option B</option></ask>` inside a `<p>` (or as its own `<p>`). Never reuse old ask IDs or fabricate answers.
- **Unfinished investigation in first draft** -> `<pending intent="待实测 Tokyo 与 Virginia 节点 P99 压测数据" />`. Clear every `<pending>` before final handoff.

---

## 3. Hard Authoring Rules (Must Follow)

1. **Zero Markdown syntax inside LiteXML**:
   - Inside `<doc>...</doc>`, Markdown is **NOT** parsed — `**bold**`, `*italic*`, `` `code` ``, `## heading`, `- item`, and `[text](url)` render as literal raw characters!
   - Always use XML tags: `<b>`, `<i>`, `<code>`, `<h2>`, `<ul><li><p>...</p></li></ul>`, `<a href="...">text</a>`.
2. **Nested editor containers require block children**:
   - `<alert>`, `<banner>`, `<details>`, `<step>`, `<grid><cell>`, `<blockquote>`, `<li>`, `<th>`, `<td>` must wrap inline text in block children (`<p>`, `<ul>`, `<codeblock>`, etc.), e.g. `<alert type="note"><p>摘要内容</p></alert>` and `<th><p>列头</p></th>`.
3. **`<chart>` uses `series[].key` (NOT `field`)**:
   - Always validate: `version: 1`, `type`, `x`, `series: [{ key, label? }]` (<= 6 series), `data` rows containing `x` and each `series[].key` with bare numeric/null values (units in `format.unit`), and `highlight` equal to a `series.key` (never a row category value).
4. **CDATA & XML escaping**:
   - Use `<![CDATA[...]]>` for `<chart>` JSON, `<excalidraw>` JSON, `<codeblock>`, and `<code-snippet><file>` bodies containing `<`, `>`, or `&`.
   - In prose (`<p>`, `<h1>`, `<li>`, `<td>`), escape `&amp;`, `&lt;`, `&gt;`, `&quot;` instead of CDATA.
5. **Preserve IDs, human edits, and close comment threads**:
   - Omit `id="..."` when authoring brand-new blocks (the server/editor assigns stable IDs); **preserve** existing `id="..."` when patching (`artifact_patch_doc`) so comments and `<ref block="..."/>` links stay attached.
   - When feedback arrives (`pendingHumanChanges` / open comments), call `artifact_get` first, apply changes + acknowledge human choices (`noteAsks`), then pass `replyToComments` or call `artifact_resolve_comments`.
