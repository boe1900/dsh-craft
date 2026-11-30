import type React from 'react';
import { createPortal } from 'react-dom';

/** Render overlay modals at document.body to escape CSS container-type / transform ancestors. */
export function renderBodyPortal(node: React.ReactNode): React.ReactElement | null {
  if (typeof document !== 'undefined' && document.body) {
    return createPortal(node, document.body);
  }
  return node as React.ReactElement | null;
}
