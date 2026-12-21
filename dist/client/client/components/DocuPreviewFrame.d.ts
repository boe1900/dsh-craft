import React from 'react';
import type { Artifact, DocumentPayload } from '../../shared/schema.js';
interface DocuPreviewFrameProps {
    artifact: Artifact;
    payload: DocumentPayload;
    frameRef: {
        current: HTMLIFrameElement | null;
    };
}
export declare const DocuPreviewFrame: React.FC<DocuPreviewFrameProps>;
export {};
