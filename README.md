# dsh-artideck

Pure TypeScript [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness) native plugin for interactive **Slides (PPT)**, **Artboard**, **HTML Bench**, **Document**, and **Verify** artifacts.

## Features

* **Pure TypeScript & Native Cordis Plugin**: Runs directly inside DeepSeek Harness (`./host`, `./preset`, `./client`) with zero external binaries or background daemons.
* **Slides (PPT)**: 11 structured layouts, 1280×720 stage scaling with browser overflow diagnostics (`W_SLIDE_OVERFLOW`), drag-to-position `free` mode, 11 Look style tweaks, grouped Grid view, dual-screen Presenter Mode (`BroadcastChannel` slide/step/laser/ink sync), `.pptx` (`pptxgenjs`) & PDF export.
* **Artboard**: Side-by-side HTML variants (`sharedTokensCss` + `props`), Flow edges, DOM Inspector tweaks/removal tracking, and draft/submit/withdraw round lifecycle.
* **HTML Bench**: Sandboxed iframe with form control persistence (`controlState`) and declarative parameter controls (`data-artideck-tweaks`).
* **Document**: Block-ID (`blockId`) incremental patching, Tiptap inline editing, inline `<ask>` decisions, and cross-artifact `<ref>` chips.
* **Verify**: Approved vs Built comparison, Copier scalar-anchoring validation (`E_VERIFY_UNANCHORED`), missing-environment `gaps`, and human Reject lock protection.
* **Human-Edit Protection & Unread Guard**: `pendingHumanChanges` ledger (`E_UNCONSUMED_HUMAN_EDITS` / `W_HUMAN_EDIT_OVERWRITTEN`) and comment snapshot guard (`E_REJECT_OPEN`).

## Development

```bash
npm install
npm run check   # typecheck + rslib build + client ModuleLoader wrap + rstest
```

See [dsh_artideck_design.md](./dsh_artideck_design.md) for the full architecture and protocol specification.
