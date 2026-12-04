import { DialogStackProvider } from '@haklex/rich-editor-ui';
import React from 'react';
import { createRoot } from 'react-dom/client';
import '@haklex/rich-style-token/styles';
import '@haklex/rich-editor-ui/style.css';
import '@haklex/rich-editor/style.css';
import '@haklex/rich-ext-chart/style.css';
import '@haklex/rich-ext-code-snippet/style.css';
import '@haklex/rich-ext-steps/style.css';
import '@haklex/rich-ext-whiteboard/style.css';
import '@haklex/rich-plugin-block-handle/style.css';
import '@haklex/rich-plugin-floating-toolbar/style.css';
import '@haklex/rich-plugin-link-edit/style.css';
import '@haklex/rich-plugin-slash-menu/style.css';
import '@haklex/rich-plugin-toolbar/style.css';
import '@haklex/rich-renderer-alert/style.css';
import '@haklex/rich-renderer-banner/style.css';
import '@haklex/rich-renderer-codeblock/style.css';
import '@haklex/rich-renderer-image/style.css';
import '@haklex/rich-renderer-katex/style.css';
import '@haklex/rich-renderer-mermaid/style.css';
import 'katex/dist/katex.min.css';
import './embed.css';
import { App } from './App';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <DialogStackProvider>
      <App />
    </DialogStackProvider>
  </React.StrictMode>,
);
