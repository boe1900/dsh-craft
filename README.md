# dsh-craft

Pure TypeScript [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness) native plugin for interactive **Slides (PPT)**, **HTML Bench**, **Document**, and **Whiteboard** artifacts.

## Install from npm

```bash
dsh plugin --profile desktop add @cola1900/dsh-craft@0.9.6
```

Use `--profile web` for DSH Web. Restart the profile after installation. If you installed the older unscoped `dsh-craft`, remove it from the same profile with `dsh plugin --profile desktop remove dsh-craft` before installing the scoped package. Craft reads the existing `.dsh-artifacts` directory in each workspace.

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

## Install from a local package

Run `npm run build` and `npm pack` on the build machine to create the `.tgz`. Packaging verifies the bundled upstream archives and downloads the pinned copies if needed. Copy the package to the target machine and install it with `dsh plugin --profile desktop add ./cola1900-dsh-craft-0.9.6.tgz`, using the path to your package.

## Features

* **Native Cordis Plugin**: Runs directly inside DeepSeek Harness (`./host`, `./preset`, `./client`).
* **Slides (PPT)**: 11 structured layouts, 1280×720 stage scaling with browser overflow diagnostics (`W_SLIDE_OVERFLOW`), drag-to-position `free` mode, 11 Look style tweaks, grouped Grid view, dual-screen Presenter Mode (`BroadcastChannel` slide/step/laser/ink sync), `.pptx` (`pptxgenjs`) & PDF, step-by-step PDF, and PNG export.
* **HTML Bench**: Sandboxed iframe with form control persistence (`controlState`) and declarative parameter controls (`data-craft-tweaks`).
* **Document**: Block-ID (`blockId`) incremental patching, Haklex rich-text editing, inline `<ask>` decisions, cross-artifact `<ref>` chips, and PDF export.
* **Whiteboard**: Haklex editor with multi-page Excalidraw scenes, anchored comments, and SVG or Excalidraw export.
* **Human-Edit Protection & Unread Guard**: `pendingHumanChanges` ledger (`E_UNCONSUMED_HUMAN_EDITS` / `W_HUMAN_EDIT_OVERWRITTEN`) and comment snapshot guard (`E_REJECT_OPEN`).

## Author with native files

For an editable whiteboard flowchart, call `artifact_create` with `kind: "whiteboard"`, `title`, and `flowchart: { nodes, edges }`. Each node has `id`, `text`, and an optional `shape` (`rectangle`, `diamond`, or `ellipse`). Each edge has `from`, `to`, and an optional `label`. Craft lays out and publishes the Excalidraw scene in one call.

For HTML, custom whiteboard layouts, and slides, call `artifact_create` with top-level `kind` and `title` fields to open a draft card and get the format guide. Write to the returned `draftPath` with the host's file tools. Publish with the corresponding update tool using `sourceFile` and `snapshotRev`. An existing `index.html`, `scene.excalidraw`, or `deck.xml` can be passed as `sourceFile` when creating the artifact.

### Optional ppt-master engine

Ask Craft to use **ppt-master** for a new deck. `artifact_ppt_master({title: "Deck title"})` initializes a workspace project using the bundled official release. Craft verifies and unpacks the archive into its local cache on first use. The response includes the Python executable, a cover SVG draft and the arguments to publish the cover. Craft finds the bundled Python through `DSH_PRIMARY_RUNTIME` or the runtime under `DSH_HOME` before falling back to the system Python. A path in `CRAFT_PPT_MASTER_PYTHON` takes precedence. The interpreter needs Python 3.10–3.14 with `python-pptx`, `lxml`, `Pillow` and `numpy`. [ppt-master v6.10.1](https://github.com/hugohe3/ppt-master/releases/tag/v6.10.1)

The PPT picker defaults to **Free Design**, which follows the user's brief. Choose **Clean White**, **Business Blue** or **Dark Tech** for a shared background, or pass `templateId: "clean-white"`, `"business-blue"` or `"dark-tech"` when initializing from chat. The built-in templates use 16:9. Craft applies the template on publish and passes the same source snapshot to the PowerPoint exporter. The background and accent live on the Slide Master, with a blank layout for page content. Craft uses the bundled PyYAML source when the interpreter needs it.

Write the cover to `coverPath` and use `coverPublishArgs` to preview it. Request the upstream `chart`, `native-data` or `flow` references when those pages need them. After each page, save its SVG to `svg_output/`, map its filename to a stable slide ID in `craft-slides.json` and use the latest `previewArgs` to update the same deck. Use `notes/<svg-stem>.md` for speaker notes. Once all pages are ready, use the latest `publishArgs` to validate and publish the full deck. Choose **Export → PowerPoint (.pptx)** in Craft to build the file for the published version. For immediate delivery, pass `exportPptx: true` during publish and deliver the returned `pptxPath`. To export supported charts and tables as native PowerPoint objects, set `nativeChartsAndTables: true` and follow the upstream native-data format. For comments, read `artifact_get` with `view: "feedback"`, edit the listed source pages and include replies when publishing.

## Development

```bash
npm ci
npm ci --prefix embed
npm run check   # typecheck + rslib build + client ModuleLoader wrap + rstest
```

See [dsh_craft_design.md](./dsh_craft_design.md) for the full architecture and protocol specification.

## Publish to npm

CI builds, tests and uploads the installable npm tarball. For a manual release, verify the tarball, submit it with `npm stage publish <tarball> --access public` using npm 11.15 or later and approve it in npm's Staged Packages tab.

In the npm package settings, add a GitHub Actions trusted publisher for `boe1900/dsh-craft` and `publish.yml`, leave the environment empty and allow direct publishing. For subsequent versions, commit the version bump and publish a GitHub Release with a matching tag such as `v0.9.2`. The release workflow builds, tests and publishes the verified tarball with npm provenance. The workflow can also be run manually against a matching tag.
