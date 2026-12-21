---
name: document-authoring
description: Use when creating or updating a DSH Craft Markdown Document (`kind: "document"`) rendered by the docu.md Viewer.
user_invocable: true
---

# DSH Craft Markdown Authoring

Craft Documents use Markdown as their only persisted source. The workspace stores the file as `document.md`, and the UI renders it through the bundled docu.md Viewer. The Viewer is read-only in Craft.

## Create and update

1. Create a document with `artifact_create({ kind: "document", title, markdown })`.
2. For a saved Markdown file, pass `sourceFile` to `artifact_create`.
3. Read the latest document with `artifact_get({ artifactId, view: "feedback" })` before changing it.
4. Replace the complete source with `artifact_patch_doc({ artifactId, markdown, snapshotRev })`, or pass a saved `.md` file with `sourceFile`.
5. Keep the latest `snapshotRev` when publishing so a newer revision is not overwritten.

## Authoring guidance

- Use normal Markdown headings, paragraphs, lists, tables, blockquotes, code fences, links, images, and Mermaid fences supported by docu.md.
- Keep one clear H1 title and use headings in order.
- Prefer short sections, descriptive link text, and fenced code blocks with a language tag.
- Keep relative images and attachments beside `document.md` or under its artifact directory so the Viewer can resolve them safely.
- Use Markdown source as the durable handoff format. The Craft preview has no document editor, comments, inline questions, cross-artifact references, or export actions.
- Do not write LiteXML, `<ask>`, `<ref>`, or Excalidraw data into a Craft Document.

For advanced Markdown presentation features, read the bundled official `documd-visuals` Skill at [`../documd-visuals/SKILL.md`](../documd-visuals/SKILL.md) and its linked examples. Craft currently bundles the docu.md renderer for preview only.
