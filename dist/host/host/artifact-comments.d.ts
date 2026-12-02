import { type CommentAnchor, type CommentPin } from '../shared/schema.js';
type NativeKind = 'document' | 'whiteboard' | 'html' | 'slides';
export type ArtifactCommentState = Record<string, Pick<CommentPin, 'waitingOn' | 'unreadByAgent' | 'orphan'> & {
    target?: Extract<CommentAnchor, {
        kind: 'block';
    }>['target'];
    anchor?: CommentAnchor;
}>;
export declare function readArtifactComments(kind: NativeKind, raw: string | undefined, state?: ArtifactCommentState): CommentPin[];
export declare function writeArtifactComments(kind: NativeKind, pins: CommentPin[], previous: string | undefined, deletedCommentId?: string): {
    comments: unknown[];
    state: ArtifactCommentState;
};
export {};
