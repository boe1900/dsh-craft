import React from 'react';
import type { Artifact, DocumentPayload } from '../../shared/schema.js';
import { DocuPreviewFrame } from './DocuPreviewFrame.js';

interface DocumentViewProps {
  artifact: Artifact;
  payload: DocumentPayload;
  frameRef: { current: HTMLIFrameElement | null };
}

export const DocumentView: React.FC<DocumentViewProps> = ({
  artifact,
  payload,
  frameRef,
}) => (
  <div className="adk-doc-shell">
    <DocuPreviewFrame
      artifact={artifact}
      payload={payload}
      frameRef={frameRef}
    />
  </div>
);
