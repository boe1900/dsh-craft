export const CRAFT_STYLES_ID = 'dsh-craft-styles';

export const CRAFT_CSS = `
/* ═══════════════════════════════════════════════════════════════════════
   DSH Craft — Artideck Swiss Editorial Studio Design System
   Warm neutral studio canvas (#f4f4f3 / #141518) + Terracotta accent (#c9643b)
   + Crisp monochrome controls + Tabular figures
   ═══════════════════════════════════════════════════════════════════════ */

:root,
[data-craft-theme='light'] {
  --adk-canvas: #f4f4f3;
  --adk-surface: #ffffff;
  --adk-surface-2: #fafaf9;
  --adk-surface-subtle: rgba(24, 24, 27, 0.045);
  --adk-surface-hover: rgba(24, 24, 27, 0.075);
  --adk-border: rgba(24, 24, 27, 0.09);
  --adk-border-strong: rgba(24, 24, 27, 0.17);
  --adk-ink: #18181b;
  --adk-ink-2: #52525b;
  --adk-muted: #71717a;
  --adk-accent: #c9643b;
  --adk-accent-soft: rgba(201, 100, 59, 0.11);
  --adk-cta-bg: #18181b;
  --adk-cta-ink: #ffffff;
  --adk-ok: #15803d;
  --adk-ok-soft: rgba(22, 163, 74, 0.11);
  --adk-warn: #b45309;
  --adk-warn-soft: rgba(245, 158, 11, 0.16);
  --adk-err: #b91c1c;
  --adk-err-soft: rgba(220, 38, 38, 0.11);
  --adk-note-bg: #faf2d6;
  --adk-note-border: rgba(180, 83, 9, 0.22);
  --adk-dot: rgba(24, 24, 27, 0.11);
  --adk-code-bg: #f1f1ef;
  --adk-shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.04), 0 0 0 1px rgba(24, 24, 27, 0.04);
  --adk-shadow-stage: 0 20px 48px -16px rgba(0, 0, 0, 0.13), 0 4px 12px -4px rgba(0, 0, 0, 0.06), 0 0 0 1px rgba(24, 24, 27, 0.06);
  --adk-shadow-dock: 0 12px 32px -6px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(24, 24, 27, 0.08);
  --adk-glass: rgba(255, 255, 255, 0.86);
}

[data-craft-theme='dark'],
[data-theme='dark'],
html.dark {
  --adk-canvas: #131417;
  --adk-surface: #1b1d22;
  --adk-surface-2: #16181c;
  --adk-surface-subtle: rgba(255, 255, 255, 0.05);
  --adk-surface-hover: rgba(255, 255, 255, 0.085);
  --adk-border: rgba(255, 255, 255, 0.09);
  --adk-border-strong: rgba(255, 255, 255, 0.17);
  --adk-ink: #f4f4f5;
  --adk-ink-2: #a1a1aa;
  --adk-muted: #71717a;
  --adk-accent: #e0784e;
  --adk-accent-soft: rgba(224, 120, 78, 0.17);
  --adk-cta-bg: #f4f4f5;
  --adk-cta-ink: #111215;
  --adk-ok: #4ade80;
  --adk-ok-soft: rgba(34, 197, 94, 0.16);
  --adk-warn: #fbbf24;
  --adk-warn-soft: rgba(245, 158, 11, 0.18);
  --adk-err: #f87171;
  --adk-err-soft: rgba(239, 68, 68, 0.17);
  --adk-note-bg: rgba(245, 158, 11, 0.12);
  --adk-note-border: rgba(245, 158, 11, 0.28);
  --adk-dot: rgba(255, 255, 255, 0.085);
  --adk-code-bg: #0e1014;
  --adk-shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.3);
  --adk-shadow-stage: 0 26px 60px -16px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.08);
  --adk-shadow-dock: 0 14px 36px -6px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.10);
  --adk-glass: rgba(24, 26, 31, 0.88);
}

@media (prefers-color-scheme: dark) {
  :root:not([data-craft-theme='light']) {
    --adk-canvas: #131417;
    --adk-surface: #1b1d22;
    --adk-surface-2: #16181c;
    --adk-surface-subtle: rgba(255, 255, 255, 0.05);
    --adk-surface-hover: rgba(255, 255, 255, 0.085);
    --adk-border: rgba(255, 255, 255, 0.09);
    --adk-border-strong: rgba(255, 255, 255, 0.17);
    --adk-ink: #f4f4f5;
    --adk-ink-2: #a1a1aa;
    --adk-muted: #71717a;
    --adk-accent: #e0784e;
    --adk-accent-soft: rgba(224, 120, 78, 0.17);
    --adk-cta-bg: #f4f4f5;
    --adk-cta-ink: #111215;
    --adk-ok: #4ade80;
    --adk-ok-soft: rgba(34, 197, 94, 0.16);
    --adk-warn: #fbbf24;
    --adk-warn-soft: rgba(245, 158, 11, 0.18);
    --adk-err: #f87171;
    --adk-err-soft: rgba(239, 68, 68, 0.17);
    --adk-note-bg: rgba(245, 158, 11, 0.12);
    --adk-note-border: rgba(245, 158, 11, 0.28);
    --adk-dot: rgba(255, 255, 255, 0.085);
    --adk-code-bg: #0e1014;
    --adk-shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.3);
    --adk-shadow-stage: 0 26px 60px -16px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.08);
    --adk-shadow-dock: 0 14px 36px -6px rgba(0, 0, 0, 0.6), 0 0 0 1px rgba(255, 255, 255, 0.10);
    --adk-glass: rgba(24, 26, 31, 0.88);
  }
}

.adk-root,
.adk-modal-window,
.adk-workspace-embedded,
.adk-studio-root,
.adk-rightbar-root {
  font-family: -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', sans-serif;
  color: var(--adk-ink);
  box-sizing: border-box;
  -webkit-font-smoothing: antialiased;
}

.adk-root *,
.adk-modal-window *,
.adk-workspace-embedded *,
.adk-studio-root *,
.adk-rightbar-root * {
  box-sizing: border-box;
}

.adk-tabular {
  font-variant-numeric: tabular-nums;
}

/* ── Shared Buttons, Badges & Segmented Pills ──────────────────────────── */
.adk-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border-radius: 7px;
  border: 1px solid var(--adk-border);
  background: var(--adk-surface);
  color: var(--adk-ink);
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease, transform 0.1s ease;
}

.adk-btn:hover:not(:disabled) {
  background: var(--adk-surface-hover);
  border-color: var(--adk-border-strong);
}

.adk-btn:active:not(:disabled) {
  transform: scale(0.98);
}

.adk-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.adk-btn-primary {
  background: var(--adk-cta-bg);
  color: var(--adk-cta-ink);
  border-color: transparent;
}

.adk-btn-primary:hover:not(:disabled) {
  background: var(--adk-cta-bg);
  border-color: transparent;
  opacity: 0.9;
}

.adk-btn-accent {
  background: var(--adk-accent-soft);
  color: var(--adk-accent);
  border-color: rgba(201, 100, 59, 0.34);
}

.adk-btn-accent:hover:not(:disabled) {
  background: rgba(201, 100, 59, 0.18);
  border-color: var(--adk-accent);
}

.adk-btn-ghost {
  background: transparent;
  border-color: transparent;
  color: var(--adk-ink-2);
}

.adk-btn-ghost:hover:not(:disabled) {
  background: var(--adk-surface-subtle);
  border-color: transparent;
  color: var(--adk-ink);
}

.adk-btn-icon {
  width: 28px;
  padding: 0;
}

.adk-btn-sm {
  height: 24px;
  padding: 0 8px;
  font-size: 11px;
  border-radius: 6px;
}

.adk-seg {
  display: inline-flex;
  align-items: center;
  padding: 2px;
  border-radius: 8px;
  background: var(--adk-surface-subtle);
  border: 1px solid var(--adk-border);
  gap: 2px;
}

.adk-seg-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 23px;
  padding: 0 9px;
  border-radius: 6px;
  border: 0;
  background: transparent;
  color: var(--adk-muted);
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.14s ease, color 0.14s ease, box-shadow 0.14s ease;
}

.adk-seg-btn:hover {
  color: var(--adk-ink);
}

.adk-seg-btn[data-active='true'] {
  background: var(--adk-surface);
  color: var(--adk-ink);
  box-shadow: var(--adk-shadow-sm);
}

.adk-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.35;
  border: 1px solid var(--adk-border);
  background: var(--adk-surface-subtle);
  color: var(--adk-ink-2);
  font-variant-numeric: tabular-nums;
}

.adk-badge-ok {
  border-color: rgba(22, 163, 74, 0.25);
  background: var(--adk-ok-soft);
  color: var(--adk-ok);
}

.adk-badge-warn {
  border-color: rgba(245, 158, 11, 0.30);
  background: var(--adk-warn-soft);
  color: var(--adk-warn);
}

.adk-badge-dark {
  border-color: transparent;
  background: #18181b;
  color: #ffffff;
  font-weight: 600;
  border-radius: 6px;
  padding: 2px 8px;
}

@media (prefers-color-scheme: dark) {
  .adk-badge-dark {
    background: #f4f4f5;
    color: #18181b;
  }
}

.adk-badge-err {
  border-color: rgba(220, 38, 38, 0.28);
  background: var(--adk-err-soft);
  color: var(--adk-err);
}

.adk-badge-accent {
  border-color: rgba(201, 100, 59, 0.32);
  background: var(--adk-accent-soft);
  color: var(--adk-accent);
}

/* ── Chat Tool Card ────────────────────────────────────────────────────── */
.adk-chat-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid var(--adk-border);
  background: var(--adk-surface);
  color: var(--adk-ink);
  box-shadow: var(--adk-shadow-sm);
  margin: 4px 0;
  max-width: 540px;
}

.adk-chat-card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.adk-chat-kind-icon {
  width: 28px;
  height: 28px;
  border-radius: 7px;
  border: 1px solid var(--adk-border);
  background: var(--adk-surface-2);
  color: var(--adk-accent);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.adk-chat-card-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--adk-ink);
  line-height: 1.3;
  word-break: break-word;
}

.adk-chat-card-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  font-size: 11.5px;
  color: var(--adk-muted);
}

.adk-chat-card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

/* ── Workspace Shell & Fullscreen Modal ────────────────────────────────── */
.adk-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(12, 13, 16, 0.42);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 14px;
}

.adk-modal-window {
  width: min(1440px, 96vw);
  height: min(920px, 93vh);
  border-radius: 14px;
  border: 1px solid var(--adk-border-strong);
  background: var(--adk-canvas);
  color: var(--adk-ink);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 28px 80px -12px rgba(0, 0, 0, 0.35);
}

.adk-workspace-embedded {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  height: 100%;
  background: var(--adk-canvas);
  color: var(--adk-ink);
  overflow: hidden;
}

.adk-workspace-full {
  width: 100%;
  height: 100%;
}

.adk-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 14px;
  border-bottom: 1px solid var(--adk-border);
  background: var(--adk-surface);
  min-height: 44px;
  flex-shrink: 0;
}

.adk-modal-header-compact {
  padding: 7px 10px;
  min-height: 38px;
}

.adk-modal-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--adk-ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.adk-modal-body {
  flex: 1;
  display: flex;
  min-height: 0;
  position: relative;
  overflow: hidden;
}

.adk-modal-main {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
}

.adk-linked-whiteboard {
  padding: 0;
  width: calc(100% - clamp(24px, 5vw, 72px));
  height: calc(100% - clamp(24px, 7vh, 72px));
}

.adk-linked-whiteboard::backdrop {
  background: rgba(12, 13, 16, 0.42);
}

.adk-modal-sidebar {
  width: 310px;
  flex-shrink: 0;
  border-left: 1px solid var(--adk-border);
  background: var(--adk-surface);
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.adk-modal-sidebar-compact {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(300px, 88%);
  z-index: 25;
  box-shadow: -8px 0 28px rgba(0, 0, 0, 0.12);
}

.adk-modal-sidebar[hidden] { display: none; }

.adk-workspace-embedded[data-document] > .adk-modal-body > .adk-modal-sidebar {
  position: static;
  width: min(340px, 48%);
  box-shadow: none;
}

.adk-doc-comment-connector {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  visibility: hidden;
  z-index: 26;
  color: var(--adk-accent);
}

.adk-pin-actions { display: flex; justify-content: flex-end; gap: 4px; }
.adk-btn.adk-pin-delete:hover { color: var(--adk-err); }

.adk-pin-locate {
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}

.adk-modal-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 14px;
  border-top: 1px solid var(--adk-border);
  background: var(--adk-surface);
  font-size: 12px;
  flex-shrink: 0;
}

.adk-scroll-area {
  flex: 1;
  overflow: auto;
  padding: 18px 20px;
  min-height: 0;
}

/* ── Slides Studio & Filmstrip ─────────────────────────────────────────── */
.adk-slides-shell {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  background: var(--adk-canvas);
}

.adk-slides-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: 44px;
  padding: 0 14px;
  border-bottom: 1px solid var(--adk-border);
  background: var(--adk-surface);
  flex-wrap: nowrap;
  position: relative;
  z-index: 30;
  flex-shrink: 0;
}

.adk-slide-toolbar-title {
  max-width: min(245px, 20vw);
  margin-right: 5px;
  padding-right: 12px;
  border-right: 1px solid var(--adk-border);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 13px;
  font-weight: 600;
}

.adk-slides-actions {
  display: flex;
  gap: 6px;
  align-items: center;
  flex-shrink: 0;
  position: relative;
}

@container (max-width: 720px) {
  .adk-slide-toolbar-title { display: none; }
  .adk-slides-toolbar {
    height: auto;
    min-height: 41px;
    padding-block: 4px;
    flex-wrap: wrap;
  }
  .adk-slides-actions {
    max-width: 100%;
    flex-wrap: wrap;
  }
}

.adk-film-group-divider {
  display: block;
  width: 100%;
  height: 14px;
  padding: 0 2px;
  font-size: 10.5px;
  color: var(--adk-muted);
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.adk-film-overflow { width: 6px; height: 6px; border-radius: 50%; background: var(--adk-warn); }
.adk-film-frame > .adk-slide-canvas { pointer-events: none; }

.adk-slides-workspace {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.adk-stage-wrap {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  position: relative;
}

.adk-stage-viewport > .adk-slide-canvas { box-shadow: 0 0 0 1px var(--adk-border); }

.adk-stage-viewport {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  padding: 16px 20px;
  position: relative;
  min-height: 0;
  background: var(--adk-canvas);
}

#adk-print-root {
  position: fixed;
  top: 0;
  left: -10000px;
  pointer-events: none;
}

@media print {
  body:has(> #adk-print-root) { margin: 0 !important; }
  body:has(> #adk-print-root) > :not(#adk-print-root) { display: none !important; }
  #adk-print-root { position: static; }
  .adk-print-slide { break-inside: avoid; break-after: page; }
  .adk-print-slide:last-child { break-after: auto; }
}

.adk-audience-stage {
  position: fixed;
  inset: 0;
  z-index: 10000;
  background: #000;
  color: #f4f4f5;
  overflow: hidden;
}

.adk-audience-stage > .adk-present-stage { position: absolute; inset: 0; background: #000; }
.adk-audience-controls {
  position: absolute;
  bottom: 18px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 8px;
  border-radius: 12px;
  background: rgba(25, 26, 29, .94);
  color: #f4f4f5;
  font-size: 12px;
  white-space: nowrap;
}
.adk-audience-controls .adk-btn { color: inherit; }
.adk-audience-controls .adk-btn:hover,
.adk-audience-controls .adk-btn[aria-pressed='true'] { background: rgba(255, 255, 255, .14); }
.adk-present-message {
  position: absolute;
  inset: 0;
  display: grid;
  place-content: center;
  justify-items: center;
  gap: 10px;
  text-align: center;
}
.adk-presenter {
  container-type: inline-size;
  display: flex;
  flex: 1;
  min-height: 0;
  flex-direction: column;
  background: var(--adk-canvas);
  color: var(--adk-ink);
}
.adk-presenter-overlay { position: fixed; inset: 0; z-index: 10000; }
.adk-presenter .adk-slides-toolbar { justify-content: flex-start; }
.adk-presenter-page { color: var(--adk-muted); font-size: 12px; white-space: nowrap; }
.adk-presenter-tools { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
.adk-presenter-actions { margin-left: auto; }
.adk-presenter-connection { color: var(--adk-muted); font-size: 12px; white-space: nowrap; }
.adk-presenter-connection::before {
  content: '';
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  margin-right: 5px;
  background: currentColor;
}
.adk-presenter-connection[data-connected='true']::before { color: var(--adk-ok); }
.adk-rightbar-create { padding: 16px; }
.adk-create-artifact {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
  max-width: 560px;
}
.adk-create-artifact h2 { margin: 0; color: var(--adk-ink); font-size: 16px; font-weight: 650; }
.adk-create-types, .adk-ppt-templates { min-width: 0; margin: 0; padding: 0; border: 0; }
.adk-create-types legend, .adk-ppt-templates legend { padding: 0; margin-bottom: 8px; font-size: 12px; font-weight: 600; }
.adk-create-type-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.adk-create-type {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 4px;
  padding: 10px;
  border: 1px solid var(--adk-border);
  border-radius: 10px;
  background: var(--adk-surface);
  cursor: pointer;
}
.adk-create-type:hover { border-color: var(--adk-border-strong); }
.adk-create-type:has(input:checked) { border-color: var(--adk-accent); background: var(--adk-accent-soft); }
.adk-create-type:focus-within { outline: 2px solid var(--adk-accent); outline-offset: 2px; }
.adk-create-type-top { display: flex; justify-content: space-between; align-items: center; color: var(--adk-accent); }
.adk-create-type-top input { margin: 0; accent-color: var(--adk-accent); }
.adk-create-type strong { font-size: 12.5px; font-weight: 650; line-height: 1.4; }
.adk-create-type-description { color: var(--adk-muted); font-size: 11.5px; line-height: 1.45; }
.adk-create-panel { min-width: 0; padding: 12px; border: 1px solid var(--adk-border); border-radius: 10px; background: var(--adk-surface); }
.adk-create-composer { display: flex; flex-direction: column; gap: 8px; }
.adk-create-composer label { color: var(--adk-ink); font-size: 12px; font-weight: 600; }
.adk-create-composer label span, .adk-create-footer > span { color: var(--adk-muted); font-size: 11.5px; font-weight: 400; }
.adk-create-composer textarea {
  width: 100%;
  resize: vertical;
  padding: 6px 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--adk-ink);
  font: inherit;
  font-size: 13px;
  line-height: 1.5;
}
.adk-create-composer textarea:focus-visible { outline: 1px solid var(--adk-accent); outline-offset: 2px; }
.adk-create-footer { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; padding-top: 8px; border-top: 1px solid var(--adk-border); }
.adk-create-notice { color: var(--adk-ink-2); font-size: 12px; }

.adk-ppt-template-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
@container (max-width: 270px) { .adk-ppt-template-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.adk-ppt-template-option {
  display: grid;
  gap: 5px;
  border: 1px solid var(--adk-border);
  border-radius: 8px;
  padding: 5px;
  background: var(--adk-surface);
  color: var(--adk-ink);
  font: inherit;
  font-size: 11px;
  text-align: left;
  cursor: pointer;
}
.adk-ppt-template-option[aria-pressed="true"] { border-color: var(--adk-accent); background: var(--adk-accent-soft); }
.adk-ppt-template-option:focus-visible { outline: 2px solid var(--adk-accent); outline-offset: 2px; }
.adk-ppt-template-thumb {
  position: relative;
  display: block;
  aspect-ratio: 16 / 9;
  overflow: hidden;
  border-radius: 4px;
  background: var(--adk-border);
  color: var(--adk-muted);
  box-shadow: inset 0 0 0 1px rgb(100 116 139 / 20%);
}
.adk-ppt-template-thumb i {
  position: absolute;
  top: 45%;
  left: 8%;
  width: 55%;
  height: 8%;
  border-radius: 2px;
  background: currentColor;
}
.adk-ppt-template-thumb i::after {
  content: "";
  position: absolute;
  top: 175%;
  left: 0;
  width: 68%;
  height: 55%;
  border-radius: 2px;
  background: currentColor;
  opacity: .45;
}
.adk-ppt-template-thumb::before { content: ""; position: absolute; background: var(--ppt-template-accent); }
.adk-ppt-template-thumb[data-template="clean-white"]::before { top: 9%; left: 6.25%; width: 4.4%; height: 1%; }
.adk-ppt-template-thumb[data-template="business-blue"]::before { inset: 0 auto 0 0; width: 1.56%; }
.adk-ppt-template-thumb[data-template="dark-tech"]::before { inset: auto 0 0; height: 1.1%; }

.adk-presenter-body { display: grid; grid-template-columns: minmax(0, 1fr) minmax(246px, 29%); flex: 1; min-height: 0; }
.adk-present-stage {
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
}
.adk-present-stage[data-tool='pen'], .adk-present-stage[data-tool='laser'] { cursor: crosshair; touch-action: none; }
.adk-presenter-rail { border-left: 1px solid var(--adk-border); background: var(--adk-surface); overflow-y: auto; }
.adk-presenter-rail > section { padding: 12px 16px; border-bottom: 1px solid var(--adk-border); }
.adk-presenter-rail h3 { color: var(--adk-muted); font-size: 12px; margin: 0 0 8px; }
.adk-presenter-rail p { margin: 0; font-size: 14px; line-height: 1.6; white-space: pre-wrap; }
.adk-presenter-next {
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  border: 1px solid var(--adk-border);
}
@container (max-width: 660px) {
  .adk-presenter-body { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr) minmax(84px, 34%); }
  .adk-presenter-rail { border-left: 0; border-top: 1px solid var(--adk-border); }
}

.adk-slide-ink {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.adk-slide-canvas {
  box-sizing: border-box;
  width: 1280px;
  flex: none;
  transform-origin: center center;
  overflow: hidden;
  position: relative;
  background: var(--slide-bg);
  color: var(--slide-fg);
  font: 22px/1.5 -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', 'PingFang SC', sans-serif;
  print-color-adjust: exact;
  -webkit-print-color-adjust: exact;
  --slide-bg: #fbfbfa;
  --slide-fg: #191918;
  --slide-surface: rgba(0, 0, 0, 0.045);
  --slide-muted: #595959;
  --slide-faint: #767676;
  --slide-accent: #0f766e;
  --slide-info: #2563eb;
}

.adk-slide-canvas *, .adk-slide-canvas *::after, .adk-slide-canvas *::before { box-sizing: border-box; }

.adk-slide-content {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 22px;
  padding: 58px 92px;
}

.adk-slide-canvas[data-theme='dark'] {
  --slide-bg: #17191e;
  --slide-fg: #f4f4f5;
  --slide-muted: #b0b0b3;
  --slide-faint: #95959c;
  --slide-surface: rgba(255, 255, 255, 0.07);
  --slide-accent: #5eead4;
  --slide-info: #93c5fd;
}

.adk-slide-block { min-width: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.adk-slide-block :is(h1, p, pre, blockquote) { margin: 0; font: inherit; }
.adk-slide-block[data-block-kind='title'] { font-size: 48px; font-weight: 750; line-height: 1.12; }
.adk-slide-canvas[data-layout='cover'] .adk-slide-content { gap: 34px; padding-inline: 94px; }
.adk-slide-canvas[data-layout='cover'] [data-block-kind='label'] { font-size: 24px; font-weight: 500; }
.adk-slide-canvas[data-layout='cover'] [data-block-kind='title'] { font-size: 91px; }
.adk-slide-canvas[data-layout='cover'] [data-block-kind='subtitle'] { font-size: 32px; }
.adk-slide-canvas[data-layout='statement'] [data-block-kind='title'] { font-size: 64px; }
.adk-slide-block[data-block-kind='subtitle'] { font-size: 29px; color: var(--slide-muted); }
.adk-slide-block[data-block-kind='label'] { font-size: 22px; font-weight: 600; color: var(--slide-muted); }
.adk-slide-block[data-block-kind='label']::before {
  content: '';
  display: inline-block;
  width: .85em;
  height: .85em;
  border-radius: 4px;
  margin-right: .55em;
  vertical-align: -.05em;
  background: var(--slide-accent);
}
.adk-slide-block[data-block-kind='metric'] { font-size: 38px; padding: 18px 20px; background: var(--slide-surface); border-radius: 10px; }
.adk-slide-block[data-block-kind='metric'] strong { display: block; color: var(--slide-accent); }
.adk-slide-block[data-block-kind='metric'] small { display: block; font-size: 18px; color: var(--slide-muted); }
.adk-slide-canvas[data-layout='fact'] [data-metric-hero='true'] {
  display: flex;
  align-items: baseline;
  gap: 22px;
  font-size: 164px !important;
  letter-spacing: -0.06em;
  line-height: 1.04;
  background: transparent;
  padding: 0 0 18px;
}
.adk-slide-canvas[data-layout='fact'] [data-metric-hero='true'] small { font-size: 30px; letter-spacing: normal; }
.adk-slide-canvas[data-layout='fact'] [data-block-kind='metric'] strong { color: inherit; }
.adk-slide-canvas[data-layout='fact'] .adk-slide-fact-grid [data-block-kind='metric'] {
  border-top: 1px solid var(--slide-surface);
  border-radius: 0;
  background: transparent;
  padding: 12px 0;
}
.adk-slide-block ul { margin: 0; padding-inline-start: 1.25em; }
.adk-slide-block pre, .adk-slide-block[data-block-kind='callout'] { padding: 18px; border-radius: 10px; background: var(--slide-surface); }
.adk-slide-block pre { font: 18px/1.55 ui-monospace, SFMono-Regular, Menlo, monospace; white-space: pre-wrap; }
.adk-slide-block blockquote { font-size: 1.25em; border-left: 3px solid var(--slide-accent); padding-left: 18px; }
.adk-slide-block img { display: block; max-width: 100%; max-height: 460px; object-fit: contain; }
.adk-slide-page-number strong { color: var(--slide-accent); }
.adk-slide-editable:hover { outline: 1px dashed var(--adk-border-strong); outline-offset: 3px; }
.adk-slide-text-edit {
  display: block;
  width: 100%;
  min-height: 2em;
  color: inherit;
  font: inherit;
  background: var(--slide-bg);
  border: 0;
  border-radius: 4px;
  resize: vertical;
}
.adk-slide-page-comment {
  position: absolute;
  top: 16px;
  right: 16px;
  z-index: 5;
  border: 1px solid var(--adk-border);
  border-radius: 16px;
  background: var(--adk-surface);
}
.adk-slide-block-comments { position: absolute; top: -12px; right: -6px; }
.adk-slides-export-error { padding: 8px 14px; background: var(--adk-err-soft); color: var(--adk-err); font-size: 12px; }
.adk-slides-feedback-status { padding: 5px 14px; background: var(--adk-surface); color: var(--adk-muted); font-size: 12px; }

.adk-slide-canvas[data-theme='light'][data-theme-preset='paper'] {
  background: radial-gradient(ellipse at 65% 59%, #e4e8f46e, transparent 54%), #f8f8f8;
}
.adk-slide-canvas[data-theme='light'][data-theme-preset='paper'][data-layout='cover'] {
  background:
    radial-gradient(ellipse at 37% 80%, #ba83d487, transparent 56%),
    radial-gradient(ellipse at 72% 67%, #d5d95d66, transparent 60%),
    radial-gradient(ellipse at 99% 99%, #9edec276, transparent 47%),
    #f8f8f8;
}

.adk-slide-page-number {
  position: absolute;
  right: 54px;
  bottom: 42px;
  font-size: 18px;
  opacity: .8;
  pointer-events: none;
}

.adk-slide-two-col {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 38px;
  align-items: start;
}

.adk-slide-col {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.adk-slide-fact-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 20px;
}

.adk-slide-group-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--adk-ink-2);
  margin: 14px 0 8px;
}

.adk-flow-stage {
  position: relative;
  overflow: auto;
  border-radius: 12px;
  border: 1px solid var(--adk-border);
  background: var(--adk-surface-2);
  min-height: 460px;
}

.adk-filmstrip {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  padding: 12px 14px 10px;
  border-top: 1px solid var(--adk-border);
  background: var(--adk-surface);
  overflow-x: auto;
  overflow-y: hidden;
  flex-shrink: 0;
}

.adk-film-item {
  flex: 0 0 auto;
  width: 132px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 0;
  color: inherit;
  background: transparent;
  border: 0;
  font: inherit;
  cursor: pointer;
  position: relative;
}

.adk-film-frame {
  width: 128px;
  height: 72px;
  border-radius: 3px;
  overflow: hidden;
  border: 1.5px solid var(--adk-border);
  background: var(--adk-surface-2);
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: border-color 0.14s ease, transform 0.14s ease, box-shadow 0.14s ease;
}

.adk-film-item:hover .adk-film-frame {
  border-color: var(--adk-border-strong);
}

.adk-film-item[data-active='true'] .adk-film-frame {
  border-color: var(--adk-accent);
  box-shadow: 0 0 0 2px var(--adk-accent-soft);
}

.adk-film-item[data-hidden='true'] {
  opacity: 0.45;
}

.adk-film-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  font-size: 10.5px;
  color: var(--adk-muted);
  padding: 0 2px;
}

.adk-film-item[data-active='true'] .adk-film-label {
  color: var(--adk-accent);
  font-weight: 600;
}

.adk-slide-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(236px, 100%), 1fr));
  gap: 14px;
}

.adk-slide-grid-card {
  border-radius: 11px;
  border: 1.5px solid var(--adk-border);
  background: var(--adk-surface);
  padding: 10px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 8px;
  transition: border-color 0.14s ease, box-shadow 0.14s ease;
}

.adk-slide-grid-card:hover {
  border-color: var(--adk-border-strong);
}

.adk-slide-grid-card[data-active='true'] {
  border-color: var(--adk-accent);
  box-shadow: 0 0 0 3px var(--adk-accent-soft);
}

.adk-slide-grid-card[data-hidden='true'] {
  opacity: 0.5;
}

.adk-slide-notes {
  border-top: 1px solid var(--adk-border);
  padding: 8px 14px;
  background: var(--adk-surface-2);
  display: flex;
  flex-direction: column;
  gap: 5px;
  flex-shrink: 0;
}

.adk-notes-textarea {
  width: 100%;
  min-height: 44px;
  resize: vertical;
  border-radius: 7px;
  border: 1px solid var(--adk-border);
  background: var(--adk-surface);
  color: var(--adk-ink);
  padding: 6px 9px;
  font-size: 12px;
  font-family: inherit;
  outline: none;
}

.adk-notes-textarea:focus {
  border-color: var(--adk-accent);
}

/* ── Artboard Dotted Studio & Floating Dock ────────────────────────────── */
.adk-dot-canvas {
  background-color: var(--adk-canvas);
  background-image: radial-gradient(var(--adk-dot) 1px, transparent 1px);
  background-size: 16px 16px;
}

.adk-artboard-float-bar-wrap {
  position: sticky;
  top: 0;
  z-index: 15;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  pointer-events: none;
  margin-bottom: 4px;
}

.adk-artboard-float-bar {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 6px;
  border-radius: 12px;
  background: var(--adk-glass);
  backdrop-filter: blur(12px);
  border: 1px solid var(--adk-border);
  box-shadow: var(--adk-shadow-sm);
  max-width: 100%;
  flex-wrap: wrap;
}

.adk-artboard-workspace {
  display: flex;
  flex-direction: column;
  gap: 24px;
  background: var(--adk-canvas);
}

.adk-artboard-workspace[data-hand='true'] {
  cursor: grab;
  user-select: none;
}

.adk-artboard-workspace[data-hand='true'] iframe { pointer-events: none; }

.adk-artboard-workspace > :not(.adk-artboard-float-bar-wrap, .adk-floating-dock-wrap) {
  width: min(100%, 1080px);
  margin-inline: auto;
}

.adk-variant-title {
  display: flex;
  align-items: center;
  min-width: 0;
  gap: 6px;
}

.adk-variant-choice {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  border: 0;
  background: transparent;
  padding: 3px;
  cursor: pointer;
}

.adk-artboard-preview {
  container-type: inline-size;
  width: 100%;
  margin-inline: auto;
  overflow: hidden;
  background: #fff;
}

.adk-artboard-preview iframe {
  display: block;
  border: 0;
  max-width: none;
}

.adk-artboard-preview[data-device='phone'] {
  border-radius: 12px;
}

.adk-artboard-group {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.adk-artboard-group-head {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.adk-artboard-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(285px, 100%), 1fr));
  gap: 20px;
  align-items: start;
}

.adk-variant-outer {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.adk-variant-radio-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 2px;
}

.adk-variant-card {
  border-radius: 13px;
  border: 1.5px solid var(--adk-border);
  background: var(--adk-surface);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  box-shadow: var(--adk-shadow-sm);
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.adk-variant-card:hover {
  border-color: var(--adk-border-strong);
}

.adk-variant-card[data-selected='true'] {
  border-color: var(--adk-accent);
  box-shadow: 0 0 0 3px var(--adk-accent-soft), var(--adk-shadow-sm);
}

.adk-variant-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 12px;
  border-bottom: 1px solid var(--adk-border);
  background: var(--adk-surface);
}

.adk-radio-dot {
  width: 15px;
  height: 15px;
  border-radius: 50%;
  border: 1.5px solid var(--adk-border-strong);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: border-color 0.14s ease, background 0.14s ease;
}

.adk-radio-dot[data-checked='true'] {
  border-color: var(--adk-accent);
  background: var(--adk-accent);
}

.adk-radio-dot[data-checked='true']::after {
  content: '';
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #ffffff;
}

.adk-note-callout {
  padding: 10px 14px;
  border-radius: 10px;
  border: 1px solid var(--adk-note-border);
  background: var(--adk-note-bg);
  color: var(--adk-ink);
  font-size: 12.5px;
  line-height: 1.5;
}

.adk-floating-dock-wrap {
  position: sticky;
  bottom: 12px;
  display: flex;
  justify-content: center;
  pointer-events: none;
  margin-top: 8px;
  z-index: 10;
}

.adk-floating-dock {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 6px 8px 6px 14px;
  border-radius: 999px;
  background: var(--adk-glass);
  backdrop-filter: blur(12px);
  box-shadow: var(--adk-shadow-dock);
  font-size: 12px;
}

/* ── HTML Bench Workbench ──────────────────────────────────────────────── */
.adk-html-workbench {
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: hidden;
  background: var(--adk-surface);
}

.adk-html-stage-wrap {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.adk-html-feedback {
  position: absolute;
  z-index: 5;
  left: 50%;
  bottom: 16px;
  transform: translateX(-50%);
  width: min(640px, calc(100% - 32px));
  box-sizing: border-box;
  padding: 8px 10px;
  border: 1px solid var(--adk-border);
  border-radius: 17px;
  background: var(--adk-surface);
  box-shadow: 0 6px 30px #0002;
}
.adk-html-feedback[data-collapsed='true'] { width: auto; }
.adk-html-feedback textarea {
  display: block;
  width: 100%;
  box-sizing: border-box;
  background: transparent;
  color: var(--adk-ink);
  border: 0;
  resize: vertical;
  min-height: 32px;
  max-height: 140px;
  padding: 6px 3px;
  font: inherit;
}
.adk-html-feedback-actions,
.adk-html-feedback-send,
.adk-html-comment-target { display: flex; align-items: center; gap: 4px; }
.adk-html-comment-target { justify-content: space-between; color: var(--adk-muted); font-size: 12px; }
.adk-html-comment-target span { white-space: nowrap; text-overflow: ellipsis; overflow: hidden; }
.adk-html-feedback-send { margin-left: auto; }
.adk-html-feedback-send .adk-btn-icon { border-radius: 50%; }
.adk-html-feedback [role='alert'] { color: var(--adk-err); font-size: 12px; padding: 3px; }

.adk-html-frame {
  flex: 1;
  width: 100%;
  min-height: 0;
  border: 0;
  background: var(--adk-surface);
}

.adk-whiteboard {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  background-color: var(--adk-surface);
  background-size: 12px 12px;
  background-image: radial-gradient(var(--adk-dot) .65px, transparent .75px);
}

.adk-whiteboard-chrome {
  position: absolute;
  inset: 10px 12px auto;
  z-index: 15;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  pointer-events: none;
}

.adk-canvas-toolbar {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 4px 6px;
  max-width: 100%;
  background: var(--adk-surface);
  border: 1px solid var(--adk-border);
  border-radius: 12px;
  box-shadow: var(--adk-shadow-sm);
  pointer-events: auto;
  overflow-x: auto;
  scrollbar-width: thin;
}

.adk-canvas-toolbar > * { flex-shrink: 0; }
.adk-canvas-toolbar .adk-tool-btn { min-width: 31px; height: 31px; }

.adk-whiteboard-colors {
  position: absolute;
  bottom: 12px;
  right: 12px;
  z-index: 14;
  gap: 6px;
}

.adk-whiteboard-swatch {
  width: 17px;
  height: 17px;
  border: 1px solid var(--adk-border-strong);
  border-radius: 50%;
  cursor: pointer;
}
.adk-whiteboard-swatch[aria-pressed='true'] { border: 2px solid var(--adk-ink); }

.adk-verify-scroll {
  background: var(--adk-surface);
  padding: 40px clamp(16px, 8%, 100px);
}

.adk-verify-report {
  max-width: 1080px;
  width: 100%;
  margin-inline: auto;
  display: flex;
  flex-direction: column;
  gap: 32px;
}

.adk-verify-title { margin: 0 0 4px; font-size: 26px; letter-spacing: -.018em; }
.adk-verify-status {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 8px;
  font-size: 12.5px;
  color: var(--adk-ink-2);
}
.adk-verify-compare { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr)); gap: 16px; }
.adk-verify-source { display: flex; flex-wrap: wrap; gap: 8px; padding-block: 9px; font-size: 12.5px; font-weight: 600; }
.adk-verify-source time { font-weight: 400; color: var(--adk-muted); }
.adk-verify-evidence {
  display: grid;
  grid-template-columns: minmax(0, 1.65fr) minmax(0, .85fr) minmax(0, .5fr);
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 8px 0;
  color: var(--adk-ink);
  background: transparent;
  border: 0;
  border-top: 1px solid var(--adk-border);
  cursor: pointer;
  font: inherit;
  font-size: 13px;
  text-align: left;
  overflow-wrap: anywhere;
}
.adk-verify-evidence:hover { background: var(--adk-surface-subtle); }
.adk-verify-evidence-name { display: flex; align-items: center; gap: 12px; }
.adk-verify-evidence-file { text-align: right; color: var(--adk-muted); font: 11.5px ui-monospace, monospace; }
.adk-verify-note-action { align-self: flex-start; border: 0; padding: 0; color: var(--adk-muted); background: none; font: inherit; font-size: 12px; cursor: pointer; text-decoration: underline; }
@media (max-width: 600px) {
  .adk-verify-scroll { padding-block: 24px; }
  .adk-verify-evidence { grid-template-columns: minmax(0, 1fr) minmax(0, .65fr); }
  .adk-verify-evidence-file { grid-column: 2; text-align: left; }
}

/* ── Sliders & Tweak Inspector ─────────────────────────────────────────── */
.adk-slider {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 4px;
  border-radius: 999px;
  background: var(--adk-border-strong);
  outline: none;
  cursor: pointer;
}

.adk-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 13px;
  height: 13px;
  border-radius: 50%;
  background: var(--adk-cta-bg);
  border: 2px solid var(--adk-surface);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.25);
  cursor: pointer;
}

.adk-input {
  height: 28px;
  padding: 0 9px;
  border-radius: 7px;
  border: 1px solid var(--adk-border);
  background: var(--adk-surface);
  color: var(--adk-ink);
  font-size: 12px;
  font-family: inherit;
  outline: none;
  transition: border-color 0.14s ease;
}

.adk-input:focus {
  border-color: var(--adk-accent);
}

/* ── Document Editorial Canvas (Artideck 3-Column Layout) ───────────────── */
.adk-doc-shell {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  background: var(--adk-surface);
  position: relative;
}

.adk-doc-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 38px;
  padding: 0 12px;
  border-bottom: 1px solid var(--adk-border);
  background: var(--adk-surface);
  flex-shrink: 0;
  position: relative;
  z-index: 26;
}

.adk-doc-format {
  flex: 1;
  min-width: 0;
  overflow-x: auto;
  scrollbar-width: thin;
  padding: 4px 2px;
}

.adk-doc-format > * {
  flex-shrink: 0;
}

.adk-doc-actions {
  flex-shrink: 0;
  position: relative;
  margin-left: auto;
}

.adk-document-export {
  position: relative;
  z-index: 28;
}

.adk-doc-menu {
  position: absolute;
  top: calc(100% + 6px);
  right: 0;
  width: max-content;
  min-width: 164px;
  max-height: min(70vh, 400px);
  overflow: auto;
  padding: 5px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.adk-doc-menu .adk-btn {
  justify-content: flex-start;
  flex-shrink: 0;
}

.adk-doc-menu hr {
  width: 100%;
  border: 0;
  border-top: 1px solid var(--adk-border);
  margin: 3px 0;
}

.adk-doc-status {
  color: var(--adk-ink-2);
  font-size: 12px;
}

.adk-doc-status {
  padding: 6px 12px;
  border-bottom: 1px solid var(--adk-border);
}

.adk-doc-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  container-type: inline-size;
  container-name: adk-doc;
  background: var(--adk-surface);
}

.adk-doc-reader-wrap {
  max-width: 1368px;
  min-height: 100%;
  margin: 0 auto;
  padding: 76px 24px 80px;
  display: grid;
  grid-template-columns: minmax(0, 656px);
  justify-content: center;
  align-items: start;
}

.adk-doc-paper {
  min-width: 0;
}

.adk-doc-pie { margin: 0; padding: 14px; }
.adk-doc-pie-plot { width: min(240px, 100%); aspect-ratio: 1; border-radius: 50%; margin: 12px auto; }
.adk-doc-pie ul { display: flex; flex-wrap: wrap; gap: 8px 16px; list-style: none; padding: 0; font-size: 12px; }
.adk-doc-pie li i { display: inline-block; width: 8px; height: 8px; border-radius: 2px; margin-right: 5px; }

.adk-doc-chart-workbench {
  display: grid;
  gap: 8px;
  padding: 10px;
  border: 1px solid var(--adk-border);
  border-radius: 10px;
}

.adk-doc-chart-toolbar, .adk-doc-chart-form-actions {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
}

.adk-doc-chart-edit {
  display: grid;
  gap: 10px;
  padding: 10px;
  background: var(--adk-surface-2);
  border-radius: 8px;
}

.adk-doc-chart-edit > .adk-seg { justify-self: start; }

.adk-doc-chart-series {
  grid-column: 1 / -1;
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 8px;
}

.adk-doc-chart-form {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(145px, 100%), 1fr));
  gap: 8px;
}

.adk-doc-chart-form label { display: grid; gap: 4px; font-size: 12px; }
.adk-doc-chart-form .adk-input { width: 100%; }
.adk-doc-chart-form-actions { grid-column: 1 / -1; justify-content: flex-end; }
.adk-doc-chart-workbench pre { max-height: 320px; }

.adk-doc-block-controls {
  position: absolute;
  right: 100%;
  z-index: 12;
}

.adk-doc-block-handle {
  min-width: 23px;
  height: 24px;
  padding: 0;
  font-size: 15px;
  cursor: grab;
}

.adk-doc-block-menu {
  left: 0;
  right: auto;
}

.adk-mermaid-image { overflow: auto; }
.adk-mermaid-image > svg { display: block; margin: 0 auto; max-width: 100%; height: auto; max-height: 380px; }
.adk-mermaid-image[data-expanded='true'] > svg { max-height: 620px; }
.adk-mermaid-image .pele-marker:not([fill='none']) { fill: var(--adk-accent); }

.adk-diagram-target { cursor: crosshair; }
.adk-diagram-target:hover,
.adk-diagram-target:focus-visible,
.adk-diagram-commented { filter: drop-shadow(0 0 2px var(--adk-accent)); }

.adk-doc-drop-line {
  position: absolute;
  left: 0;
  right: 0;
  z-index: 13;
  height: 2px;
  background: var(--adk-accent);
  pointer-events: none;
}

.adk-doc-toc,
.adk-doc-margin-rail {
  display: none;
}

.adk-doc-toc-item {
  position: relative;
  display: flex;
  align-items: center;
  width: 34px;
  height: 25px;
  padding: 0;
  border: 0;
  color: var(--adk-ink);
  background: none;
  text-align: left;
  cursor: pointer;
}

.adk-doc-toc-item::before {
  content: '';
  width: 20px;
  height: 2px;
  background: var(--adk-border-strong);
  border-radius: 2px;
}

.adk-doc-toc-item[data-level='3']::before,
.adk-doc-toc-item[data-level='4']::before {
  width: 12px;
  margin-left: 4px;
}

.adk-doc-toc-item[aria-current]::before {
  background: var(--adk-accent);
}

.adk-doc-toc-item span {
  position: absolute;
  left: 28px;
  top: 0;
  width: max-content;
  max-width: min(30vw, 260px);
  padding: 4px 8px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  background: var(--adk-surface);
  border: 1px solid var(--adk-border);
  border-radius: 5px;
  box-shadow: var(--adk-shadow-sm);
  font-size: 12px;
  line-height: 1.4;
  opacity: 0;
  pointer-events: none;
}

.adk-doc-toc-item:hover span,
.adk-doc-toc-item:focus-visible span {
  opacity: 1;
}

@container adk-doc (min-width: 1116px) {
  .adk-doc-reader-wrap {
    grid-template-columns: 40px minmax(0, 656px) 40px;
    column-gap: 30px;
  }

  .adk-doc-toc {
    display: flex;
    flex-direction: column;
    position: sticky;
    top: 34px;
    z-index: 3;
    max-height: calc(100% - 34px);
  }

  .adk-doc-paper {
    grid-column: 2;
  }
}

@container adk-doc (min-width: 980px) {
  .adk-doc-reader-wrap[data-has-comments='true'] {
    grid-template-columns: 40px minmax(0, 656px) minmax(190px, min(28cqi, 320px));
    column-gap: clamp(24px, 4cqi, 56px);
  }

  .adk-doc-reader-wrap[data-has-comments='true'] .adk-doc-paper { grid-column: 2; }

  .adk-doc-reader-wrap[data-has-comments='true'] .adk-doc-margin-rail {
    display: block;
    position: relative;
    min-height: 1px;
  }

  .adk-doc-margin-comment {
    display: grid;
    gap: 6px;
    position: absolute;
    inset-inline: 0;
  }
}

@container adk-doc (min-width: 1484px) {
  .adk-doc-reader-wrap,
  .adk-doc-reader-wrap[data-has-comments='true'] {
    grid-template-columns: 220px minmax(0, 656px) minmax(190px, 320px);
    column-gap: 48px;
  }

  .adk-doc-toc-item {
    width: 100%;
    height: auto;
    min-height: 30px;
    padding: 5px 8px;
    color: var(--adk-muted);
    border-radius: 6px;
  }

  .adk-doc-toc-item[data-level='3'] { padding-left: 20px; }
  .adk-doc-toc-item[data-level='4'] { padding-left: 32px; }
  .adk-doc-toc-item::before { display: none; }

  .adk-doc-toc-item span {
    position: static;
    width: auto;
    max-width: 100%;
    padding: 0;
    border: 0;
    background: none;
    box-shadow: none;
    opacity: 1;
  }

  .adk-doc-toc-item[aria-current],
  .adk-doc-toc-item:hover,
  .adk-doc-toc-item:focus-visible {
    background: var(--adk-surface-subtle);
    color: var(--adk-ink);
  }
}

.adk-doc-margin-comment > .adk-doc-inline-thread {
  width: 100%;
  color: var(--adk-ink);
  margin: 0;
  text-align: left;
  font-family: inherit;
  cursor: pointer;
  overflow-wrap: anywhere;
}

.adk-doc-margin-comment > .adk-doc-resolved-pill {
  width: 100%;
  border-color: transparent;
  border-radius: 20px;
  padding: 8px 12px;
}

.adk-doc-resolved-pill > svg {
  flex-shrink: 0;
}

.adk-doc-resolved-pill > span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.adk-doc-resolved-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border-radius: 9px;
  border: 1px solid var(--adk-border);
  background: var(--adk-surface-2);
  color: var(--adk-muted);
  font-size: 11.5px;
  line-height: 1.35;
  cursor: pointer;
  max-width: 100%;
  text-align: left;
  transition: border-color 0.14s ease, color 0.14s ease;
}

.adk-doc-resolved-pill:hover {
  border-color: var(--adk-border-strong);
  color: var(--adk-ink-2);
}

.adk-ref-tag {
  font-size: 10.5px;
  padding: 0 5px;
  border-radius: 4px;
  background: var(--adk-surface-subtle);
  color: var(--adk-muted);
  font-weight: 500;
}

.adk-doc-gutter {
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--adk-muted);
  padding-top: 5px;
  user-select: none;
  text-align: right;
  opacity: 0.55;
}

.adk-doc-card {
  border-radius: 11px;
  border: 1px solid var(--adk-border);
  background: var(--adk-surface);
  box-shadow: var(--adk-shadow-sm);
}

.adk-doc-prose {
  font-size: 15px;
  line-height: 1.72;
  color: var(--adk-ink);
  word-break: break-word;
}

.adk-doc-prose[data-commented='true'] {
  background: var(--adk-warn-soft);
  border-radius: 6px;
  padding: 4px 8px;
  margin: -4px -8px;
}

.adk-inline-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.86em;
  padding: 1.5px 5px;
  border-radius: 5px;
  background: var(--adk-code-bg);
  border: 1px solid var(--adk-border);
  color: var(--adk-ink);
}

.adk-inline-mark {
  background: rgba(250, 204, 21, 0.34);
  color: inherit;
  padding: 1px 3px;
  border-radius: 4px;
}

.adk-math-inline {
  font-family: 'Times New Roman', Georgia, serif;
  font-style: italic;
  padding: 0 2px;
}

.adk-math-block {
  margin: 8px 0;
  padding: 12px 16px;
  border-radius: 9px;
  background: var(--adk-surface-2);
  border: 1px solid var(--adk-border);
  text-align: center;
  font-family: 'Times New Roman', Georgia, serif;
  font-size: 16px;
  overflow-x: auto;
}

.adk-footnote-sup {
  border: 0;
  background: transparent;
  color: var(--adk-accent);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  padding: 0 2px;
}

.adk-inline-ask {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  vertical-align: middle;
  margin: 2px 4px;
}

.adk-ask-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 27px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--adk-border-strong);
  background: var(--adk-surface);
  color: var(--adk-ink);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: border-color 0.14s ease, background 0.14s ease;
}

.adk-ask-pill:hover {
  border-color: var(--adk-accent);
}

.adk-ask-pill[data-chosen='true'] {
  border-color: var(--adk-accent);
  background: var(--adk-accent-soft);
}

.adk-ask-rec {
  font-size: 10.5px;
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--adk-surface-subtle);
  color: var(--adk-muted);
}

.adk-doc-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13.5px;
  line-height: 1.5;
}

.adk-doc-table th,
.adk-doc-table td {
  padding: 9px 12px;
  text-align: left;
  border-bottom: 1px solid var(--adk-border);
  vertical-align: top;
}

.adk-doc-table th {
  font-size: 12px;
  font-weight: 600;
  color: var(--adk-muted);
  background: var(--adk-surface-2);
}

.adk-doc-steps {
  display: flex;
  flex-direction: column;
  gap: 0;
  margin: 4px 0;
}

.adk-doc-step-item {
  position: relative;
  display: grid;
  grid-template-columns: 28px 1fr;
  gap: 12px;
  padding-bottom: 16px;
}

.adk-doc-step-item:not(:last-child)::before {
  content: '';
  position: absolute;
  left: 11.5px;
  top: 26px;
  bottom: 2px;
  width: 1px;
  background: var(--adk-border-strong);
}

.adk-doc-step-num {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: var(--adk-surface);
  border: 1.5px solid var(--adk-accent);
  color: var(--adk-accent);
  font-size: 11.5px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  font-variant-numeric: tabular-nums;
}

.adk-doc-inline-thread {
  margin-top: 6px;
  padding: 8px 11px;
  border-radius: 8px;
  border: 1px solid var(--adk-note-border);
  background: var(--adk-surface);
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12.5px;
}

.adk-doc-selection-pop {
  position: fixed;
  z-index: 10010;
  transform: translate(-50%, -100%);
  padding: 4px;
  border-radius: 999px;
  background: var(--adk-cta-bg);
  color: var(--adk-cta-ink);
  box-shadow: var(--adk-shadow-dock);
  display: flex;
  align-items: center;
  gap: 4px;
}

.adk-doc-edit-box .ProseMirror {
  outline: none;
  line-height: 1.65;
  color: var(--adk-ink);
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid var(--adk-border);
  background: var(--adk-surface);
}

.adk-doc-edit-box .ProseMirror:focus {
  border-color: var(--adk-accent);
}

.adk-doc-edit-box .ProseMirror p {
  margin: 0;
}

.adk-ref-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1.5px 8px;
  margin: 0 2px;
  border-radius: 6px;
  border: 1px solid var(--adk-border-strong);
  background: var(--adk-surface);
  color: var(--adk-ink);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  vertical-align: baseline;
  transition: border-color 0.14s ease, color 0.14s ease, background 0.14s ease;
}

.adk-ref-chip:hover {
  border-color: var(--adk-accent);
  color: var(--adk-accent);
  background: var(--adk-accent-soft);
}

/* ── Verify Compare & Claims ───────────────────────────────────────────── */
.adk-verify-claim {
  border: 1px solid var(--adk-border);
  border-radius: 11px;
  padding: 13px 15px;
  background: var(--adk-surface);
  display: flex;
  flex-direction: column;
  gap: 8px;
  box-shadow: var(--adk-shadow-sm);
}

/* ── Library / Studio Gallery ──────────────────────────────────────────── */
.adk-studio-root {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: var(--adk-canvas);
  color: var(--adk-ink);
}

.adk-studio-topbar {
  padding: 14px 20px;
  border-bottom: 1px solid var(--adk-border);
  background: var(--adk-surface);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.adk-studio-content {
  container: adk-studio-content / inline-size;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.adk-studio-content .adk-create-artifact { max-width: none; }

@container adk-studio-content (min-width: 800px) {
  .adk-studio-content .adk-create-artifact {
    display: grid;
    grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  }
  .adk-studio-content .adk-create-artifact > h2,
  .adk-studio-content .adk-create-types,
  .adk-studio-content .adk-create-composer {
    grid-column: 1 / -1;
  }
  .adk-studio-content .adk-create-type-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .adk-studio-content .adk-create-panel + .adk-create-composer { grid-column: 2; }
  .adk-studio-content .adk-create-composer textarea:not([readonly]) { flex: 1; }
}

.adk-lib-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 14px;
}

.adk-lib-card {
  border-radius: 12px;
  border: 1px solid var(--adk-border);
  background: var(--adk-surface);
  overflow: hidden;
  display: flex;
  flex-direction: column;
  cursor: pointer;
  box-shadow: var(--adk-shadow-sm);
  transition: border-color 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;
}

.adk-lib-card:hover {
  border-color: var(--adk-border-strong);
  transform: translateY(-1px);
  box-shadow: 0 8px 22px -8px rgba(0, 0, 0, 0.12);
}

.adk-lib-card[data-active='true'] {
  border-color: var(--adk-accent);
  box-shadow: 0 0 0 2px var(--adk-accent-soft);
}

.adk-lib-preview {
  aspect-ratio: 16 / 10;
  background: var(--adk-canvas);
  border-bottom: 1px solid var(--adk-border);
  padding: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
}

.adk-lib-card-body {
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.adk-composer-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid var(--adk-border-strong);
  background: var(--adk-surface);
  color: var(--adk-ink);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease;
}

.adk-composer-pill:hover {
  background: var(--adk-surface-hover);
  border-color: var(--adk-accent);
}

/* ── Artideck Unified Tiptap Toolbar & Live Editor ─────────────────────── */
.adk-doc-toolbar-group {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.adk-tool-sep {
  width: 1px;
  height: 16px;
  background: var(--adk-border);
  margin: 0 6px;
  flex-shrink: 0;
}

.adk-tool-select {
  height: 26px;
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--adk-ink);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  outline: none;
  font-family: inherit;
}

.adk-tool-select:hover,
.adk-tool-select:focus {
  background: var(--adk-surface-subtle);
  border-color: var(--adk-border);
}

.adk-tool-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 26px;
  height: 26px;
  padding: 0 6px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--adk-ink-2);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  gap: 4px;
  transition: background 0.12s ease, color 0.12s ease, border-color 0.12s ease;
}

.adk-tool-btn:hover:not(:disabled) {
  background: var(--adk-surface-subtle);
  color: var(--adk-ink);
}

.adk-tool-btn[data-active='true'] {
  background: var(--adk-accent-soft);
  color: var(--adk-accent);
  border-color: rgba(201, 100, 59, 0.25);
}

.adk-tool-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.adk-doc-prosemirror {
  position: relative;
}

.adk-doc-prosemirror .ProseMirror {
  outline: none;
  min-height: 400px;
  font-size: 14px;
  line-height: 1.75;
  color: var(--adk-ink);
  overflow-wrap: anywhere;
}

.adk-doc-prosemirror .ProseMirror > * {
  margin: 0 0 16px;
}

.adk-doc-prosemirror .ProseMirror p {
  margin: 0;
}

.adk-doc-prosemirror .ProseMirror > p {
  margin-bottom: 16px;
}

.adk-doc-prosemirror .ProseMirror > [data-block-id],
.adk-doc-prosemirror .ProseMirror > [data-node-view-wrapper] [data-block-id] {
  scroll-margin-top: 34px;
}

.adk-doc-prosemirror .ProseMirror h1,
.adk-doc-prosemirror .ProseMirror h2,
.adk-doc-prosemirror .ProseMirror h3,
.adk-doc-prosemirror .ProseMirror h4 {
  position: relative;
  font-weight: 600;
  line-height: 1.4;
  letter-spacing: -0.015em;
  color: var(--adk-ink);
  margin: 24px 0 6px;
}

.adk-doc-prosemirror .ProseMirror h1 {
  font-size: 24px;
  line-height: 1.35;
  font-weight: 700;
}

.adk-doc-prosemirror .ProseMirror > h1:first-child {
  margin: 0 0 60px;
}

.adk-doc-prosemirror .ProseMirror h2 { font-size: 20px; margin: 36px 0 10px; }
.adk-doc-prosemirror .ProseMirror h3 { font-size: 17px; }
.adk-doc-prosemirror .ProseMirror h4 { font-size: 15px; }

@container adk-doc (min-width: 720px) {
  .adk-doc-prosemirror .ProseMirror > :is(h1,h2,h3,h4)::before {
    position: absolute;
    left: -24px;
    top: 9px;
    font-size: 9px;
    line-height: 1;
    font-weight: 500;
    letter-spacing: 0;
    color: var(--adk-muted);
    user-select: none;
    pointer-events: none;
  }

  .adk-doc-prosemirror .ProseMirror h1::before { content: 'H1'; }
  .adk-doc-prosemirror .ProseMirror h2::before { content: 'H2'; }
  .adk-doc-prosemirror .ProseMirror h3::before { content: 'H3'; }
  .adk-doc-prosemirror .ProseMirror h4::before { content: 'H4'; }
}

.adk-doc-prosemirror .ProseMirror p > code {
  font: 0.9em ui-monospace, SFMono-Regular, Menlo, monospace;
  background: var(--adk-surface-subtle);
  border-radius: 4px;
  padding: 2px 4px;
}

@container adk-doc (max-width: 719px) {
  .adk-doc-reader-wrap {
    padding: 44px clamp(25px, 5cqi, 36px) 80px;
  }

  .adk-doc-prosemirror .ProseMirror > h1:first-child {
    margin-bottom: 28px;
  }
}

.adk-doc-prosemirror .ProseMirror ul,
.adk-doc-prosemirror .ProseMirror ol {
  padding-left: 22px;
  margin: 6px 0;
}

.adk-doc-prosemirror .ProseMirror li + li {
  margin-top: 4px;
}

.adk-doc-blockquote,
.adk-doc-prosemirror .ProseMirror blockquote {
  margin: 8px 0;
  padding: 6px 14px;
  border-left: 3px solid var(--adk-border-strong);
  color: var(--adk-ink-2);
  background: var(--adk-surface-2);
  border-radius: 0 8px 8px 0;
}

.adk-doc-codeblock,
.adk-doc-prosemirror .ProseMirror pre {
  margin: 8px 0;
  padding: 12px 14px;
  border-radius: 9px;
  border: 1px solid var(--adk-border);
  background: var(--adk-code-bg);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12.5px;
  line-height: 1.55;
  overflow-x: auto;
}

.adk-doc-prosemirror .ProseMirror hr {
  border: 0;
  border-top: 1px solid var(--adk-border-strong);
  width: 60px;
  margin: 48px auto;
}

.adk-doc-prosemirror .ProseMirror .adk-doc-commented {
  background: var(--adk-warn-soft);
  border-radius: 6px;
  box-shadow: -6px 0 0 var(--adk-warn-soft), 6px 0 0 var(--adk-warn-soft);
}

.adk-inline-link {
  color: var(--adk-accent);
  text-decoration: underline;
  text-underline-offset: 2px;
}

/* Editable DocAlert callout card */
.adk-doc-alert-node {
  border-left: 2px solid #326bfa;
  background: transparent;
  padding: 2px 0 2px 16px;
  margin: 28px 0;
}

.adk-doc-alert-node[data-type='tip'],
.adk-doc-alert-node[data-type='success'] {
  border-left-color: var(--adk-ok);
}

.adk-doc-alert-node[data-type='warning'] {
  border-left-color: var(--adk-warn);
}

.adk-doc-alert-node[data-type='danger'] {
  border-left-color: var(--adk-err);
}

.adk-doc-rich-hover {
  position: relative;
}

.adk-doc-rich-hover-btn {
  position: absolute;
  top: 10px;
  right: 12px;
  z-index: 4;
  opacity: 0;
  transition: opacity 0.14s ease;
}

.adk-doc-rich-hover:hover .adk-doc-rich-hover-btn {
  opacity: 1;
}

.adk-doc-alert-header {
  display: flex;
  align-items: center;
  margin-bottom: 4px;
}

.adk-doc-alert-badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  border: 0;
  background: transparent;
  padding: 1px 4px;
  margin-left: -4px;
  border-radius: 5px;
  font-size: 12.5px;
  font-weight: 600;
  color: #2563eb;
  cursor: pointer;
}

.adk-doc-alert-node[data-type='tip'] .adk-doc-alert-badge,
.adk-doc-alert-node[data-type='success'] .adk-doc-alert-badge { color: #16a34a; }
.adk-doc-alert-node[data-type='warning'] .adk-doc-alert-badge { color: #d97706; }
.adk-doc-alert-node[data-type='danger'] .adk-doc-alert-badge { color: #dc2626; }

.adk-doc-alert-body > * + * {
  margin-top: 6px;
}

/* Interactive Inline Ask Pill + Popover */
.adk-doc-ask-anchor {
  position: relative;
  display: inline-block;
  vertical-align: baseline;
  margin: 0 3px;
}

.adk-ask-inline-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 1px 8px;
  border-radius: 6px;
  border: 1px solid var(--adk-border-strong);
  background: var(--adk-surface-2);
  color: var(--adk-ink);
  font-size: 12.5px;
  line-height: 1.55;
  cursor: pointer;
  font-family: inherit;
  transition: border-color 0.14s ease, background 0.14s ease;
}

.adk-ask-inline-pill:hover,
.adk-ask-inline-pill.is-chosen {
  border-color: var(--adk-accent);
  background: var(--adk-accent-soft);
}

.adk-ask-inline-icon {
  font-size: 10.5px;
  opacity: 0.7;
  display: inline-flex;
  align-items: center;
}

.adk-ask-inline-id {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  color: var(--adk-muted);
}

.adk-ask-inline-status {
  font-size: 11.5px;
  color: var(--adk-muted);
}

.adk-doc-ask-popover {
  position: absolute;
  left: 0;
  top: calc(100% + 6px);
  z-index: 40;
  min-width: 280px;
  max-width: 360px;
  padding: 10px 12px;
  border-radius: 11px;
  border: 1px solid var(--adk-border-strong);
  background: var(--adk-surface);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.16);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.adk-doc-ask-popover-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  font-size: 12.5px;
  color: var(--adk-ink);
}

.adk-doc-ask-popover-sub {
  font-size: 11px;
  color: var(--adk-muted);
  flex-shrink: 0;
}

.adk-doc-ask-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.adk-doc-ask-group-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--adk-accent);
}

.adk-doc-ask-opt {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 6px 8px;
  border-radius: 7px;
  border: 1px solid transparent;
  background: var(--adk-surface-2);
  color: var(--adk-ink);
  font-size: 12.5px;
  cursor: pointer;
}

.adk-doc-ask-opt:hover {
  border-color: var(--adk-border-strong);
}

.adk-doc-ask-opt.is-chosen {
  border-color: var(--adk-accent);
  background: var(--adk-accent-soft);
}

/* Rich Custom Block Cards inside Tiptap */
.adk-doc-rich-card {
  border-radius: 11px;
  border: 1px solid var(--adk-border);
  background: var(--adk-surface);
  overflow: hidden;
  box-shadow: var(--adk-shadow-sm);
}

.adk-doc-rich-card.is-selected,
.adk-doc-embed-wb.is-selected,
.adk-doc-steps.is-selected,
.adk-doc-table-wrap.is-selected {
  outline: 2px solid var(--adk-accent-soft);
  border-color: var(--adk-accent);
}

.adk-doc-rich-card-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 5px 10px;
  background: var(--adk-surface-2);
  border-bottom: 1px solid var(--adk-border);
  font-size: 11.5px;
}

.adk-doc-rich-card-title {
  color: var(--adk-muted);
  font-weight: 600;
}

.adk-doc-rich-action {
  border: 1px solid var(--adk-border);
  background: var(--adk-surface);
  color: var(--adk-ink-2);
  border-radius: 6px;
  padding: 2px 8px;
  font-size: 11px;
  cursor: pointer;
}

.adk-doc-step {
  position: relative;
  display: grid;
  grid-template-columns: 26px 1fr;
  gap: 12px;
  padding-bottom: 14px;
}

.adk-doc-step:not(:last-child)::before {
  content: '';
  position: absolute;
  left: 11.5px;
  top: 26px;
  bottom: 2px;
  width: 1px;
  background: var(--adk-border-strong);
}

.adk-doc-step-title-input {
  border: 0;
  background: transparent;
  width: 100%;
  font-size: 14px;
  font-weight: 600;
  color: var(--adk-ink);
  padding: 1px 0 4px;
  outline: none;
  font-family: inherit;
}

.adk-doc-step-title-input:focus {
  border-bottom: 1px dashed var(--adk-accent);
}

.adk-doc-step-body {
  font-size: 13.5px;
  line-height: 1.6;
  color: var(--adk-ink-2);
}

.adk-doc-table-wrap {
  border: 1px solid var(--adk-border);
  border-radius: 10px;
  overflow: hidden;
  background: var(--adk-surface);
}

.adk-doc-details {
  border: 1px solid var(--adk-border);
  border-radius: 9px;
  padding: 8px 12px;
  background: var(--adk-surface-2);
}

.adk-doc-details > summary {
  cursor: pointer;
  font-size: 13.5px;
  font-weight: 600;
  color: var(--adk-ink);
}

.adk-doc-details-body {
  margin-top: 8px;
  font-size: 13.5px;
}

.adk-doc-math-block {
  margin: 8px 0;
  padding: 12px 16px;
  border-radius: 9px;
  background: var(--adk-surface-2);
  border: 1px solid var(--adk-border);
  text-align: center;
  cursor: pointer;
}

.adk-footnote-section {
  margin-top: 24px;
  padding-top: 14px;
  border-top: 1px solid var(--adk-border);
  font-size: 12.5px;
  color: var(--adk-muted);
}

.adk-tiptap-inline-node {
  position: relative;
  display: inline-block;
  vertical-align: baseline;
}

.adk-inline-math-popover {
  position: absolute;
  left: 0;
  top: calc(100% + 4px);
  z-index: 30;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px;
  border-radius: 8px;
  border: 1px solid var(--adk-border-strong);
  background: var(--adk-surface);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.14);
}

.adk-doc-selection-popover {
  position: fixed;
  z-index: 50;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid var(--adk-border-strong);
  background: var(--adk-ink);
  color: var(--adk-surface);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.22);
}

.adk-doc-bottom-pill {
  position: sticky;
  bottom: 16px;
  margin: -42px auto 10px;
  display: flex;
  width: fit-content;
  z-index: 5;
  align-items: center;
  gap: 10px;
  padding: 6px 8px 6px 14px;
  border-radius: 999px;
  border: 1px solid var(--adk-border-strong);
  background: var(--adk-surface);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.14);
  font-size: 12.5px;
}

.adk-doc-bottom-pill-btn {
  border: 0;
  border-radius: 999px;
  padding: 5px 12px;
  background: var(--adk-ink);
  color: var(--adk-surface);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
`;

export function ensureCraftStyles(): void {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById(CRAFT_STYLES_ID);
  if (existing) {
    if (existing.textContent !== CRAFT_CSS) {
      existing.textContent = CRAFT_CSS;
    }
    return;
  }
  const style = document.createElement('style');
  style.id = CRAFT_STYLES_ID;
  style.textContent = CRAFT_CSS;
  document.head.appendChild(style);
}
