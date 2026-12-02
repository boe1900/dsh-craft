import React, { useMemo, useRef, useState } from 'react';
import { parseDocXml } from '../../shared/doc-xml.js';
import type { UserEditOperation } from '../../shared/protocol.js';
import type {
  Artifact,
  CommentAnchor,
  DocRef,
  DocumentPayload,
} from '../../shared/schema.js';
import { IconClose } from './CraftIcons.js';
import { ExcalidrawRenderer } from './doc/ExcalidrawRenderer.js';
import { HaklexEmbedFrame } from './HaklexEmbedFrame.js';

interface DocumentViewProps {
  artifact: Artifact;
  payload: DocumentPayload;
  autoWhiteboards?: Record<string, unknown>;
  onCommitEdit: (mutation: UserEditOperation['mutation']) => Promise<Artifact | null>;
  onRequestComment: (anchor: CommentAnchor) => void;
  onOpenReferencedArtifact?: (
    ids: string[],
    kind: Artifact['payload']['kind'],
  ) => Promise<boolean>;
}

export const DocumentView: React.FC<DocumentViewProps> = ({
  artifact,
  payload,
  autoWhiteboards,
  onCommitEdit,
  onRequestComment,
  onOpenReferencedArtifact,
}) => {
  const mergedWhiteboards = useMemo(
    () =>
      ({
        ...(autoWhiteboards ?? {}),
        ...(payload.embeddedWhiteboards ?? {}),
      }) as Record<string, Record<string, unknown>>,
    [autoWhiteboards, payload.embeddedWhiteboards],
  );

  const blocks = useMemo(() => {
    if (payload.blocks && payload.blocks.length > 0) return payload.blocks;
    return parseDocXml(payload.xml).blocks;
  }, [payload.blocks, payload.xml]);

  const [linkedWhiteboard, setLinkedWhiteboard] = useState<{
    ref: DocRef;
    scene: Record<string, unknown>;
  } | null>(null);
  const whiteboardDialogRef = useRef<HTMLDialogElement | null>(null);

  const colorScheme: 'light' | 'dark' =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-color-scheme: dark)')?.matches
      ? 'dark'
      : 'light';

  const embedState = useMemo(
    () => ({
      mode: 'document' as const,
      artifactId: artifact.id,
      title: artifact.title,
      rev: artifact.rev,
      xml: payload.xml,
      comments: artifact.comments,
      autoWhiteboards: mergedWhiteboards,
      theme: colorScheme,
    }),
    [
      artifact.id,
      artifact.title,
      artifact.rev,
      payload.xml,
      artifact.comments,
      mergedWhiteboards,
      colorScheme,
    ],
  );

  const handleOpenRef = async (artifactId: string, rawKind?: string) => {
    const matchedRef = blocks
      .flatMap((b) => b.refs ?? [])
      .find((r) => r.artifactId === artifactId);
    const candidateKind = matchedRef?.targetKind ?? rawKind;
    const validKind =
      candidateKind === 'slides' ||
      candidateKind === 'artboard' ||
      candidateKind === 'html' ||
      candidateKind === 'document' ||
      candidateKind === 'whiteboard' ||
      candidateKind === 'verify'
        ? candidateKind
        : undefined;
    const wbScene = mergedWhiteboards[artifactId];

    if (onOpenReferencedArtifact && validKind) {
      const opened = await onOpenReferencedArtifact([artifactId], validKind);
      if (opened) return;
    }

    if (wbScene) {
      setLinkedWhiteboard({
        ref: matchedRef ?? { targetKind: validKind ?? 'whiteboard', artifactId },
        scene: wbScene,
      });
      requestAnimationFrame(() => whiteboardDialogRef.current?.showModal());
    }
  };

  const handleEmbedMessage = (msg: Record<string, unknown>) => {
    switch (msg.type) {
      case 'DOC_EDIT':
        if (typeof msg.xml === 'string') {
          void onCommitEdit({ kind: 'doc_xml_replace', xml: msg.xml });
        }
        break;
      case 'ASK_SELECT':
        if (
          typeof msg.blockId === 'string' &&
          typeof msg.askId === 'string' &&
          typeof msg.chosenValue === 'string'
        ) {
          void onCommitEdit({
            kind: 'doc_ask_select',
            blockId: msg.blockId,
            askId: msg.askId,
            chosenValue: msg.chosenValue,
          });
        }
        break;
      case 'REQUEST_COMMENT':
        if (msg.anchor && typeof msg.anchor === 'object') {
          onRequestComment(msg.anchor as CommentAnchor);
        }
        break;
      case 'OPEN_REF':
        if (typeof msg.artifactId === 'string') {
          void handleOpenRef(
            msg.artifactId,
            typeof msg.targetKind === 'string' ? msg.targetKind : undefined,
          );
        }
        break;
      case 'ATTACH_WHITEBOARD':
        if (
          typeof msg.whiteboardId === 'string' &&
          msg.scene &&
          typeof msg.scene === 'object'
        ) {
          void onCommitEdit({
            kind: 'doc_attach_whiteboard',
            whiteboardId: msg.whiteboardId,
            scene: msg.scene as Record<string, unknown>,
          });
        }
        break;
    }
  };

  return (
    <div className="adk-doc-shell">
      <HaklexEmbedFrame
        mode="document"
        artifactId={artifact.id}
        title={artifact.title || '文档编辑器'}
        state={embedState}
        onEmbedMessage={handleEmbedMessage}
      />

      {linkedWhiteboard && (
        <dialog
          className="adk-doc-whiteboard-dialog adk-doc-card"
          ref={whiteboardDialogRef}
          aria-label={linkedWhiteboard.ref.label ?? '引用白板'}
          onClose={() => setLinkedWhiteboard(null)}
        >
          <div className="adk-doc-whiteboard-dialog-header">
            <button
              type="button"
              className="adk-tool-btn"
              aria-label="关闭白板"
              onClick={() => whiteboardDialogRef.current?.close()}
            >
              <IconClose size={16} />
            </button>
          </div>
          <ExcalidrawRenderer
            scene={linkedWhiteboard.scene}
            frameId={linkedWhiteboard.ref.frame}
            title={linkedWhiteboard.ref.label ?? linkedWhiteboard.ref.artifactId}
          />
        </dialog>
      )}
    </div>
  );
};
