---
name: document-authoring
description: Use when creating or updating a DSH Craft Document (`kind: "document"`, Haklex LiteXML `doc.xml`), deciding between Document vs Whiteboard/Slides/HTML, authoring diagrams/charts/steps/tables/inline questions, or resolving document comments.
user_invocable: true
---

# DSH Craft Document Authoring

Documents use Haklex Rich Editor and LiteXML. For an ordinary document, read the brief and the few files needed to support it. Use whiteboards, repository-wide research, or review rounds when the request calls for them.

## Draft and publish

1. For a long document, start with `artifact_create` using the top-level fields `kind: "document"`, `title`, and `outline: ["First section", "Second section"]`. The card shows the title, headings, and pending sections. Short documents can use `payload.xml`. Use `xmlFile` on creation if the source file is already complete.
2. Use the host's file tools to write a complete LiteXML document at the returned `draftXmlPath`. Wrap all headings and blocks in one `<doc>...</doc>` root. Use `xmlPath` as the published reference and preserve existing block IDs. The published path is managed by Craft.
3. Publish a coherent batch with `artifact_patch_doc` using `artifactId`, `xmlFile`, and `snapshotRev` from the creation result or last successful publish. The open document updates through the usual sync. Keep `<pending>` for sections that still need work. Use the returned diagnostics to check the final publish.
4. For feedback, call `artifact_get({artifactId, view:"feedback"})` for the latest revision, pending threads and choices, and the relevant LiteXML blocks. Use `artifact_patch_doc` with block operations for small edits. Read other blocks from `xmlPath` only as needed. On a revision conflict, use the latest feedback view and merge newer edits before retrying.

Read [node recipes](./references/nodes-and-recipes.md) or call `artifact_doc_guide` with the section you need.

## 1. Choose the Right Artifact Type First

| What is being decided or explained | Artifact `kind` | Why |
| --- | --- | --- |
| Architecture, engineering design, RFC, code review, proposal, postmortem, walkthrough | `document` | Prose + structure + inline diagrams, charts, tables, collapsible details, and `<ask>` choices |
| Structure still taking shape — parts, roles, data flows — or human will sketch | `whiteboard` | Freeform Excalidraw multi-page canvas |
| Tuning one surface, component, micro-interaction, or live parameter explorer | `html` | Single interactive HTML bench with `data-craft-tweaks` |
| Audience presentation with speaker notes | `slides` | Deck with layouts, step reveals, and notes |

**Whiteboard -> Document synergy**:
- Once the whiteboard is settled, write a `document` that explains the tradeoffs and embeds it via `<p><ref whiteboard="board-id" embed="true">Architecture</ref></p>`. Use the actual `artifactId` from creation. If only the title is known, match it in the current workspace's `.dsh-artifacts/whiteboard/*/meta.json` and use the corresponding directory ID.
- Explaining an **existing** architecture -> `document` (with `<mermaid>` and/or embedded `<ref whiteboard=... embed="true"/>`). Working one out visually together -> `whiteboard`.
- Same topic: update in place (`artifact_patch_doc`). New topic: create a new kebab-case slug `id`.

---

## 2. Choose Blocks for the Reader

Do not write a wall of paragraphs. Match each piece of information to the highest-signal block:

- **Relationships / flows / sequence** -> `<mermaid>` (clean flowchart / sequenceDiagram / stateDiagram-v2) or embed an existing board with `<ref whiteboard="board-id" embed="true" />`. Add `frame` only when targeting an actual Frame element on the board's current page. Omit `embed` for a link chip.
- **Comparing numbers across categories / before-after / time** -> `<chart>`; static tables only when exact lookup numbers matter.
- **Exact attributes, API fields, status matrices** -> `<table>` (`<tr>` with `<th><p>...</p></th>` / `<td><p>...</p></td>`).
- **Ordered multi-block procedure (commands + explanation)** -> `<steps>` with `<step title="...">` (omit manual numbering in titles; renderer numbers them). Short single-line items -> `<ol>`.
- **Task tracking / readiness** -> `<ul type="check"><li checked="true"><p>Done</p></li></ul>`.
- **Section-level notes, tips, or warnings** → `<alert type="note|tip|important|warning|caution">` with a `<p>` child.
- **Document-wide status or announcement** → an optional banner near the title, such as `<banner type="note"><p>Draft open for review.</p></banner>`. Banners use the same `type` values as alerts.
- **Cited external quote** → `<blockquote attribution="— Source"><p>...</p></blockquote>`.
- **Secondary depth / raw payload / long logs** -> `<details summary="展开详情"><p>...</p></details>` (omit `open="true"` to default collapsed).
- **Decisions needing human pick** -> `<ask id="kebab-id" recommend="opt-a"><option value="opt-a">Option A</option><option value="opt-b">Option B</option></ask>` inside a `<p>` (or as its own `<p>`). Never reuse old ask IDs or fabricate answers.
- **Unfinished investigation in first draft** -> `<pending intent="待实测 Tokyo 与 Virginia 节点 P99 压测数据" />`. Resolve remaining placeholders before final handoff, or state which evidence is still missing.

---

## 3. Hard Authoring Rules (Must Follow)

1. **Zero Markdown syntax inside LiteXML**:
   - Inside `<doc>...</doc>`, Markdown is **NOT** parsed — `**bold**`, `*italic*`, `` `code` ``, `## heading`, `- item`, and `[text](url)` render as literal raw characters!
   - Always use XML tags: `<b>`, `<i>`, `<code>`, `<h2>`, `<ul><li><p>...</p></li></ul>`, `<a href="...">text</a>`.
2. **Nested editor containers require block children**:
   - `<alert>`, `<banner>`, `<details>`, `<step>`, `<grid><cell>`, `<blockquote>`, `<li>`, `<th>`, `<td>` must wrap inline text in block children (`<p>`, `<ul>`, `<codeblock>`, etc.), e.g. `<alert type="note"><p>摘要内容</p></alert>` and `<th><p>列头</p></th>`.
3. **`<chart>` uses `series[].key` (NOT `field`)**:
   - Always validate: `version: 1`, `type`, `x`, `series: [{ key, label? }]` (<= 6 series), `data` rows containing `x` and each `series[].key` with bare numeric/null values (units in `format.unit`), and `highlight` equal to a `series.key` (never a row category value).
4. **Escape literal text**:
   - In prose, code, Mermaid, and JSON bodies, write literal `&`, `<`, and `>` as `&amp;`, `&lt;`, and `&gt;`. Escape an XML attribute’s surrounding quote character when it occurs in its value.
   - Put each file in a `<file name="..." lang="...">` child of `<code-snippet>`. Escape any example LiteXML markup inside the file as literal code.
5. **Preserve IDs, human edits, and close comment threads**:
   - Omit `id="..."` when authoring brand-new blocks (the server/editor assigns stable IDs); **preserve** existing `id="..."` when patching (`artifact_patch_doc`) so comments and `<ref block="..."/>` links stay attached.
   - Publish the focused edit and `replyToComments: [{commentId, reply}]` together. Record choices applied in the edit with `noteAsks: [{blockId, askId}]`. For a reply without a document edit, use `artifact_resolve_comments`.
