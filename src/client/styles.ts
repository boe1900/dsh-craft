const STYLE_TAG_ID = 'dsh-craft-styles';

const CSS = `
.adk-card {
  border: 1px solid var(--dsw-alias-border-l2-darkmode-thin, rgba(128,128,128,0.25));
  background: var(--dsw-alias-bg-elevated, rgba(255,255,255,0.04));
  border-radius: 12px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-width: 680px;
  font-size: 13px;
  color: var(--dsw-alias-label-primary, #e5e7eb);
}
.adk-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.adk-card-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.adk-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  background: rgba(49, 134, 255, 0.16);
  color: #60a5fa;
  flex: none;
}
.adk-badge-warn {
  background: rgba(245, 158, 11, 0.18);
  color: #fbbf24;
}
.adk-badge-ok {
  background: rgba(16, 185, 129, 0.18);
  color: #34d399;
}
.adk-badge-err {
  background: rgba(239, 68, 68, 0.18);
  color: #f87171;
}
.adk-title {
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.adk-card-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.adk-btn {
  border: 1px solid var(--dsw-alias-border-l2-darkmode-thin, rgba(128,128,128,0.3));
  background: transparent;
  color: inherit;
  border-radius: 8px;
  padding: 5px 11px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.adk-btn:hover {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128,128,128,0.14));
}
.adk-btn-primary {
  background: #3186ff;
  border-color: #3186ff;
  color: #fff;
}
.adk-btn-primary:hover {
  background: #2563eb;
}
.adk-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* Workspace Modal */
.adk-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9999;
  padding: 16px;
  background: rgba(0, 0, 0, 0.55);
  backdrop-filter: blur(4px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.adk-modal {
  position: relative;
  width: 100%;
  flex: 1;
  min-height: 0;
  border-radius: 14px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.28));
  background: var(--dsw-alias-bg-layer-1, #111318);
  color: var(--dsw-alias-label-primary, #f3f4f6);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.38);
}
.adk-modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 16px;
  border-bottom: 1px solid rgba(128,128,128,0.2);
  background: rgba(128,128,128,0.05);
  flex: none;
}
.adk-modal-body {
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: hidden;
}
.adk-modal-main {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.adk-modal-sidebar {
  width: 340px;
  flex: none;
  border-left: 1px solid rgba(128,128,128,0.2);
  display: flex;
  flex-direction: column;
  min-height: 0;
  background: rgba(128,128,128,0.03);
}
.adk-modal-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 16px;
  border-top: 1px solid rgba(128,128,128,0.2);
  background: rgba(128,128,128,0.05);
  flex: none;
}

/* Slides Editor & Stage */
.adk-slides-shell {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.adk-slides-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 14px;
  border-bottom: 1px solid rgba(128,128,128,0.16);
  flex-wrap: wrap;
}
.adk-slides-workspace {
  flex: 1;
  min-height: 0;
  display: flex;
}
.adk-slides-rail {
  width: 196px;
  flex: none;
  border-right: 1px solid rgba(128,128,128,0.16);
  overflow-y: auto;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.adk-slide-thumb {
  border: 2px solid transparent;
  border-radius: 8px;
  padding: 6px;
  background: rgba(128,128,128,0.08);
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 4px;
  position: relative;
}
.adk-slide-thumb[data-active="true"] {
  border-color: #3186ff;
}
.adk-slide-thumb[data-hidden="true"] {
  opacity: 0.52;
  border-style: dashed;
  border-color: rgba(128,128,128,0.45);
}
.adk-stage-wrap {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: rgba(0,0,0,0.22);
}
.adk-stage-viewport {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 18px;
  overflow: hidden;
  position: relative;
}
.adk-slide-canvas {
  width: 1280px;
  height: 720px;
  transform-origin: center center;
  border-radius: 10px;
  box-shadow: 0 20px 50px rgba(0,0,0,0.45);
  position: relative;
  overflow: hidden;
  box-sizing: border-box;
  padding: 56px 72px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.adk-slide-canvas[data-theme="light"] {
  background: #faf8f5;
  color: #18181b;
}
.adk-slide-canvas[data-theme="dark"] {
  background: #14171f;
  color: #f4f4f5;
}
.adk-slide-notes {
  border-top: 1px solid rgba(128,128,128,0.18);
  padding: 8px 14px;
  background: rgba(128,128,128,0.06);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.adk-notes-textarea {
  width: 100%;
  min-height: 54px;
  resize: vertical;
  border-radius: 6px;
  border: 1px solid rgba(128,128,128,0.25);
  background: rgba(0,0,0,0.18);
  color: inherit;
  padding: 6px 8px;
  font: inherit;
  font-size: 12px;
}

/* Artboard & Document & Verify */
.adk-scroll-area {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 16px;
}
.adk-artboard-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(380px, 1fr));
  gap: 16px;
}
.adk-variant-card {
  border: 2px solid rgba(128,128,128,0.22);
  border-radius: 12px;
  overflow: hidden;
  background: rgba(128,128,128,0.05);
  display: flex;
  flex-direction: column;
}
.adk-variant-card[data-selected="true"] {
  border-color: #3186ff;
}
.adk-doc-container {
  max-width: 820px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.adk-doc-block {
  position: relative;
  border: 1px solid transparent;
  border-radius: 8px;
  padding: 8px 12px;
  transition: border-color 120ms;
}
.adk-doc-block:hover {
  border-color: rgba(128,128,128,0.26);
}
.adk-verify-claim {
  border: 1px solid rgba(128,128,128,0.24);
  border-radius: 10px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  background: rgba(128,128,128,0.04);
}

@media print {
  body * {
    visibility: hidden !important;
  }
  #adk-print-root,
  #adk-print-root * {
    visibility: visible !important;
  }
  #adk-print-root {
    position: absolute;
    left: 0;
    top: 0;
    width: 1280px;
  }
  .adk-print-slide {
    page-break-after: always;
    break-after: page;
    width: 1280px;
    height: 720px;
    overflow: hidden;
  }
}
@page {
  size: 1280px 720px;
  margin: 0;
}

/* Global Studio Panel & Composer Entry */
.adk-studio {
  height: 100%;
  width: 100%;
  overflow-y: auto;
  padding: 28px 32px 48px;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
.adk-studio-inner {
  max-width: 1120px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 28px;
}
.adk-studio-header {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  padding-bottom: 18px;
  border-bottom: 1px solid rgba(128,128,128,0.2);
}
.adk-studio-brand {
  display: flex;
  align-items: center;
  gap: 10px;
}
.adk-studio-title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
}
.adk-studio-subtitle {
  margin: 8px 0 0;
  font-size: 13px;
  opacity: 0.78;
  max-width: 720px;
  line-height: 1.5;
}
.adk-studio-header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}
.adk-studio-toast {
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(49, 134, 255, 0.14);
  color: #3186ff;
}
.adk-studio-section {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.adk-studio-section-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-end;
  gap: 12px;
}
.adk-studio-section-head h2,
.adk-studio-section-head h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}
.adk-studio-section-head p {
  margin: 4px 0 0;
  font-size: 12px;
  opacity: 0.72;
}
.adk-studio-topic-input {
  min-width: 280px;
  flex: 0 1 380px;
  padding: 7px 12px;
  border-radius: 8px;
  border: 1px solid rgba(128,128,128,0.28);
  background: rgba(128,128,128,0.06);
  color: inherit;
  font: inherit;
  font-size: 12px;
}
.adk-studio-recipes {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 14px;
}
.adk-studio-recipes-compact {
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
}
.adk-studio-recipe-card,
.adk-studio-art-card {
  border: 1px solid rgba(128,128,128,0.22);
  border-radius: 12px;
  padding: 14px 16px;
  background: rgba(128,128,128,0.05);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.adk-studio-recipe-title,
.adk-studio-art-title {
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.adk-studio-recipe-sub {
  font-size: 12px;
  opacity: 0.78;
  line-height: 1.45;
}
.adk-studio-highlights {
  margin: 2px 0 4px;
  padding-left: 16px;
  font-size: 11px;
  opacity: 0.72;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.adk-studio-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.adk-studio-artifacts {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 12px;
}
.adk-studio-art-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.adk-studio-meta {
  font-size: 11px;
  opacity: 0.68;
}
.adk-studio-art-actions {
  margin-top: auto;
  padding-top: 6px;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.adk-studio-empty {
  border: 1px dashed rgba(128,128,128,0.28);
  border-radius: 12px;
  padding: 24px 18px;
  text-align: center;
  font-size: 13px;
  opacity: 0.72;
}
.adk-studio-error {
  color: #f87171;
  opacity: 1;
}
.adk-composer-trigger {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid rgba(128,128,128,0.26);
  background: rgba(128,128,128,0.08);
  color: inherit;
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}
.adk-composer-trigger:hover {
  border-color: rgba(49, 134, 255, 0.55);
  background: rgba(49, 134, 255, 0.12);
}
.adk-composer-spark {
  color: #3186ff;
  font-size: 12px;
}
.adk-composer-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 16px;
  height: 16px;
  padding: 0 5px;
  border-radius: 999px;
  background: #3186ff;
  color: #ffffff;
  font-size: 10px;
  font-weight: 600;
}
.adk-modal.adk-launcher-modal {
  flex: none;
  width: min(94vw, 1020px);
  height: min(88vh, 800px);
  max-height: calc(100vh - 32px);
}
.adk-modal-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 14px;
  font-weight: 600;
}
.adk-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.adk-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  background: rgba(49, 134, 255, 0.14);
  color: #3186ff;
}
.adk-launcher-body {
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding: 18px 20px;
}
.adk-workspace-embedded {
  flex: 1;
  min-height: 0;
  height: 100%;
  width: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--dsw-alias-bg-layer-1, transparent);
  color: var(--dsw-alias-label-primary, inherit);
}
.adk-modal-body-compact {
  flex-direction: column;
}
.adk-modal-sidebar-compact {
  width: 100%;
  height: 250px;
  border-left: none;
  border-top: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.2));
}
.adk-rightbar-shell {
  display: flex;
  flex-direction: column;
  height: 100%;
  width: 100%;
  min-height: 0;
  overflow: hidden;
}
.adk-rightbar-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.2));
  background: rgba(128,128,128,0.04);
  flex: none;
}
.adk-rightbar-chips {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  overflow-x: auto;
}
.adk-rightbar-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 210px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--dsw-alias-border-l2, rgba(128,128,128,0.26));
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 11px;
  cursor: pointer;
  flex: none;
}
.adk-rightbar-chip-active {
  border-color: #3186ff;
  background: rgba(49, 134, 255, 0.14);
  color: #3186ff;
  font-weight: 600;
}
.adk-rightbar-chip-title {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.adk-rightbar-workspace {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
`;

export function ensureCraftStyles(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById(STYLE_TAG_ID)) return;
  const tag = document.createElement('style');
  tag.id = STYLE_TAG_ID;
  tag.dataset.plugin = 'dsh-craft';
  tag.textContent = CSS;
  document.head.appendChild(tag);
}
