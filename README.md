# dsh-craft

Pure TypeScript [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness) native plugin for interactive **Slides**, **HTML Bench**, and **Markdown Documents**.

## Install

```bash
dsh plugin --profile desktop add @cola1900/dsh-craft@0.9.9
```

Use `--profile web` for DSH Web. Craft reads the `.dsh-artifacts` directory in each workspace.

## Features

- **Native Cordis Plugin** that runs inside DeepSeek Harness.
- **Slides** with structured layouts, presenter mode, diagnostics, comments, and export options.
- **HTML Bench** with a sandboxed iframe, persistent controls, and parameter tweaks.
- **Markdown Documents** stored natively as `document.md` and rendered read-only through a thin docu.md Viewer iframe. The Viewer uses the bundled `@markdown-viewer/documd` renderer and supports docu.md's Markdown presentation features.

Markdown Documents currently do not expose editor actions, comments, inline questions, cross-artifact references, or export actions. Use `artifact_patch_doc` to replace the complete Markdown source with `markdown` or a saved `.md` `sourceFile` and pass the latest `snapshotRev`.

The Craft-specific authoring rules are in [`skills/document-authoring/SKILL.md`](./skills/document-authoring/SKILL.md). The Craft preset registers the bundled [`documd-visuals`](./skills/documd-visuals/) Skill with DSH. In sessions with the `skill` tool, load it with `skill({name:"documd-visuals"})`. Its resource directory includes the official guides and examples. Third-party licensing details are in [`skills/NOTICE.md`](./skills/NOTICE.md).

## Development

```bash
npm ci
npm run check
```

`npm run check` runs type checking, the library build, and tests.
