import React from 'react';
import type { Artifact, DocumentPayload } from '../../shared/schema.js';
interface DocumentViewProps {
    artifact: Artifact;
    payload: DocumentPayload;
    frameRef: {
        current: HTMLIFrameElement | null;
    };
}
export declare const DocumentView: React.FC<DocumentViewProps>;
export {};
