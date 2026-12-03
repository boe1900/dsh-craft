# dsh-craft

Pure TypeScript [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness) native plugin for interactive **Slides (PPT)**, **HTML Bench**, **Document**, and **Whiteboard** artifacts.

## Install from GitHub

Pre-built `dist/` artifacts are committed to `main`, so you can install `dsh-craft` directly from GitHub on any machine without running a build step:

```bash
dsh plugin --profile web add github:boe1900/dsh-craft
```

For DSH Desktop:

```bash
dsh plugin --profile desktop add github:boe1900/dsh-craft
```

Then restart your DSH profile.

## Features

* **Pure TypeScript & Native Cordis Plugin**: Runs directly inside DeepSeek Harness (`./host`, `./preset`, `./client`) with zero external binaries or background daemons.
* **Slides (PPT)**: 11 structured layouts, 1280×720 stage scaling with browser overflow diagnostics (`W_SLIDE_OVERFLOW`), drag-to-position `free` mode, 11 Look style tweaks, grouped Grid view, dual-screen Presenter Mode (`BroadcastChannel` slide/step/laser/ink sync), `.pptx` (`pptxgenjs`) & PDF, step-by-step PDF, and PNG export.
* **HTML Bench**: Sandboxed iframe with form control persistence (`controlState`) and declarative parameter controls (`data-craft-tweaks`).
* **Document**: Block-ID (`blockId`) incremental patching, Haklex rich-text editing, inline `<ask>` decisions, and cross-artifact `<ref>` chips.
* **Whiteboard**: Haklex editor with multi-page Excalidraw scenes, anchored comments, and SVG or Excalidraw export.
* **Human-Edit Protection & Unread Guard**: `pendingHumanChanges` ledger (`E_UNCONSUMED_HUMAN_EDITS` / `W_HUMAN_EDIT_OVERWRITTEN`) and comment snapshot guard (`E_REJECT_OPEN`).

## Author with native files

For HTML, whiteboards, and slides, call `artifact_create` with top-level `kind` and `title` fields to open a draft card and get the format guide. Write to the returned `draftPath` with the host's file tools. Publish with the corresponding update tool using `sourceFile` and `snapshotRev`. An existing `index.html`, `scene.excalidraw`, or `deck.xml` can be passed as `sourceFile` when creating the artifact.

## Development

```bash
npm install
npm run check   # typecheck + rslib build + client ModuleLoader wrap + rstest
```

See [dsh_craft_design.md](./dsh_craft_design.md) for the full architecture and protocol specification.
