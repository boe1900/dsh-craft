import { type ReportRuntimeDiagnosticsRequest, type SubmitFeedbackRequest, type UserEditOperation } from '../../shared/protocol.js';
import type { Artifact, CommentAnchor, DiagnosticItem } from '../../shared/schema.js';
export interface RpcCaller {
    call(channel: string, endpoint: string, payload?: unknown, signal?: AbortSignal): Promise<{
        ok: boolean;
        value?: unknown;
        error?: {
            message: string;
        };
    }>;
}
export interface CraftClientApi {
    readonly sessionId: string;
    getArtifact(artifactId: string): Promise<Artifact>;
    listArtifacts(opts?: {
        all?: boolean;
    }): Promise<Artifact[]>;
    exportPptMaster(artifactId: string, snapshot: string): Promise<string>;
    applyEdit(req: Omit<UserEditOperation, 'sessionId'>): Promise<Artifact>;
    addComment(input: {
        artifactId: string;
        expectedRev: number;
        anchor: CommentAnchor;
        body: string;
    }): Promise<Artifact>;
    replyComment(input: {
        artifactId: string;
        expectedRev: number;
        commentId: string;
        body: string;
    }): Promise<Artifact>;
    deleteComment(input: {
        artifactId: string;
        expectedRev: number;
        commentId: string;
    }): Promise<Artifact>;
    submitFeedback(req: Omit<SubmitFeedbackRequest, 'sessionId'>): Promise<{
        artifact: Artifact;
        wake: {
            delivered: boolean;
            mode?: string;
        };
    }>;
    reportDiagnostics(req: Omit<ReportRuntimeDiagnosticsRequest, 'sessionId'>): Promise<Artifact>;
}
export declare class ClientConflictError extends Error {
    readonly latestArtifact: Artifact;
    constructor(message: string, latestArtifact: Artifact);
}
export declare function createCraftClient(rpc: RpcCaller, sessionId: string): CraftClientApi;
export declare function useArtifactSync(client: CraftClientApi | null, artifactId: string | null, pollIntervalMs?: number): {
    artifact: {
        id: string;
        updatedAt: string;
        title: string;
        sessionId: string;
        rev: number;
        lastEditedBy: "user" | "agent";
        humanEditSeq: number;
        agentAckedSeq: number;
        pendingHumanChanges: {
            seq: number;
            targetType: "slide_block" | "slide" | "slide_order" | "doc_block" | "whiteboard_scene" | "artboard_tweak" | "html_tweak";
            targetId: string;
            field: string;
            editedAt: string;
            previousValue?: unknown;
            currentValue?: unknown;
        }[];
        diagnostics: {
            staticIssues: {
                code: string;
                message: string;
                severity: "error" | "warning";
                source: "static" | "browser";
                location?: string | undefined;
            }[];
            runtimeIssues: {
                code: string;
                message: string;
                severity: "error" | "warning";
                source: "static" | "browser";
                location?: string | undefined;
            }[];
            browserCheckedRev: number;
        };
        payload: {
            slides: {
                slideId: string;
                layout: "code" | "quote" | "image" | "cover" | "section" | "statement" | "two_column" | "fact" | "metrics_grid" | "end" | "blank";
                free: boolean;
                hidden: boolean;
                notes: string;
                blocks: {
                    type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
                    blockId: string;
                    content: string;
                    slot: "left" | "right" | "header" | "main" | "footer";
                    step?: number | "with" | undefined;
                    items?: string[] | undefined;
                    codeLang?: string | undefined;
                    codeHighlightLines?: string | undefined;
                    codeDiff?: boolean | undefined;
                    magicSteps?: string[] | undefined;
                    embedTarget?: {
                        artifactId: string;
                        kind?: string | undefined;
                        frame?: string | undefined;
                        subId?: string | undefined;
                    } | undefined;
                    steps?: boolean | undefined;
                    morphKey?: string | undefined;
                    style?: {
                        fill?: string | undefined;
                        w?: number | "fill" | undefined;
                        h?: number | undefined;
                        x?: number | undefined;
                        y?: number | undefined;
                        fit?: "clip" | "shrink" | undefined;
                        size?: number | undefined;
                        weight?: number | undefined;
                        font?: string | undefined;
                        leading?: number | undefined;
                        tracking?: number | undefined;
                        align?: "left" | "center" | "right" | "justify" | undefined;
                        color?: string | undefined;
                        pad?: number | undefined;
                        opacity?: number | undefined;
                        radius?: number | undefined;
                        border?: "solid" | "dashed" | "dotted" | undefined;
                        shadow?: string | undefined;
                    } | undefined;
                }[];
                title?: string | undefined;
                sourceFile?: string | undefined;
                groupId?: string | undefined;
                zoom?: number | undefined;
                transition?: "view" | "fade" | "slide-left" | "slide-up" | "none" | undefined;
            }[];
            kind: "slides";
            aspectRatio: "16:9" | "4:3";
            themePreset: "paper" | "mono";
            theme: "auto" | "light" | "dark";
            accentColor: string;
            defaultTransition: "view" | "fade" | "slide-left" | "slide-up" | "none";
            groups: {
                id: string;
                title: string;
            }[];
            pptMaster?: {
                projectDir: string;
                assetBase: string;
                snapshot: string;
                exportReady: boolean;
                nativeChartsAndTables: boolean;
                templateId?: "clean-white" | "business-blue" | "dark-tech" | undefined;
            } | undefined;
            xml?: string | undefined;
        } | {
            kind: "artboard";
            groups: {
                id: string;
                title: string;
                mode: "verify" | "organize" | "choose";
                variantIds: string[];
                from?: string | undefined;
                recommendedVariantId?: string | undefined;
                selectedVariantId?: string | undefined;
                verdict?: "pending" | "pass" | "reject" | undefined;
                capturedAt?: string | undefined;
            }[];
            prompt: string;
            roundStatus: "draft" | "submitted";
            variants: {
                html: string;
                id: string;
                w: number;
                h: number;
                title: string;
                recommended: boolean;
                deviceFrame: "desktop" | "phone" | "tablet" | "component";
                x?: number | undefined;
                y?: number | undefined;
                summary?: string | undefined;
                page?: string | undefined;
                props?: Record<string, unknown> | undefined;
            }[];
            edges: {
                id: string;
                from: string;
                to: string;
                label?: string | undefined;
            }[];
            conditions: {
                id: string;
                text: string;
                x?: number | undefined;
                y?: number | undefined;
            }[];
            inspectorTweaks: {
                variantId: string;
                selector: string;
                property: string;
                fromValue: string;
                toValue: string;
            }[];
            removedElements: {
                variantId: string;
                selector: string;
                text?: string | undefined;
            }[];
            notes?: {
                kind: "title" | "sticky" | "condition";
                id: string;
                text: string;
                x?: number | undefined;
                y?: number | undefined;
                color?: string | undefined;
                page?: string | undefined;
                description?: string | undefined;
                beside?: string | undefined;
            }[] | undefined;
            selectedVariantId?: string | undefined;
            sharedTokensCss?: string | undefined;
            activePage?: string | undefined;
            pages?: {
                id: string;
                name: string;
            }[] | undefined;
        } | {
            html: string;
            kind: "html";
            controlState: Record<string, string | number | boolean>;
            tweakValues: Record<string, string | number | boolean>;
            tweakSchema?: Record<string, {
                type: "color";
                default: string;
                options?: string[] | undefined;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                type: "range";
                min: number;
                max: number;
                step: number;
                default: number;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                type: "number";
                default: number;
                min?: number | undefined;
                max?: number | undefined;
                step?: number | undefined;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                type: "boolean";
                default: boolean;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                options: (string | {
                    value: string;
                    label: string;
                })[];
                type: "enum";
                default: string;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                type: "text";
                default: string;
                label?: string | undefined;
                section?: string | undefined;
            }> | undefined;
        } | {
            kind: "document";
            blocks: {
                type: "code" | "quote" | "mermaid" | "callout" | "math" | "image" | "steps" | "heading" | "paragraph" | "list" | "checklist" | "chart" | "details" | "table" | "hr" | "footnote_section";
                blockId: string;
                markdown: string;
                codeLang?: string | undefined;
                steps?: {
                    id: string;
                    title: string;
                    bodyXml: string;
                }[] | undefined;
                summary?: string | undefined;
                level?: number | undefined;
                rawXml?: string | undefined;
                rawOuterXml?: string | undefined;
                detailsOpen?: boolean | undefined;
                alertType?: "warning" | "note" | "tip" | "important" | "caution" | undefined;
                ordered?: boolean | undefined;
                listStart?: number | undefined;
                listItems?: {
                    contentXml: string;
                    checked?: boolean | undefined;
                }[] | undefined;
                chartSpec?: Record<string, unknown> | undefined;
                tableRows?: {
                    isHeader: boolean;
                    contentXml: string;
                }[][] | undefined;
                footnotes?: {
                    contentXml: string;
                    ref: string;
                }[] | undefined;
                imageSrc?: string | undefined;
                imageAlt?: string | undefined;
                imageWidth?: string | number | undefined;
                imageHeight?: string | number | undefined;
                imageCaption?: string | undefined;
                asks?: {
                    prompt: string;
                    submitted: boolean;
                    askId: string;
                    options?: {
                        value: string;
                        label: string;
                    }[] | undefined;
                    recommend?: string | undefined;
                    chosenValue?: string | undefined;
                }[] | undefined;
                refs?: {
                    artifactId: string;
                    targetKind: string;
                    to?: string | undefined;
                    block?: string | undefined;
                    label?: string | undefined;
                    frame?: string | undefined;
                    subId?: string | undefined;
                    group?: string | undefined;
                    shot?: string | undefined;
                    embed?: boolean | undefined;
                }[] | undefined;
            }[];
            xml: string;
            embeddedWhiteboards?: Record<string, unknown> | undefined;
        } | {
            kind: "whiteboard";
            pages: {
                id: string;
                name: string;
                scene: Record<string, unknown>;
            }[];
            scene?: Record<string, unknown> | undefined;
            activePageId?: string | undefined;
        } | {
            kind: "verify";
            linkedArtifactIds: string[];
            claims: {
                status: "verified" | "failed" | "unverified";
                id: string;
                judge: "agent" | "human";
                claim: string;
                copiedScalars: string[];
                userVerdict: "pending" | "pass" | "reject" | "waive";
                humanLockedRejected: boolean;
                from?: string | undefined;
                capturedAt?: string | undefined;
                resultSummary?: string | undefined;
                command?: string | undefined;
                rawOutput?: string | undefined;
                outputSrc?: string | undefined;
                detailXml?: string | undefined;
                askText?: string | undefined;
            }[];
            gaps: {
                id: string;
                title: string;
                why: string;
                needs: string;
                waived: boolean;
            }[];
            overallVerdict: "pending" | "pass" | "reject";
            xml?: string | undefined;
            refs?: {
                artifactId: string;
                targetKind: string;
                to?: string | undefined;
                block?: string | undefined;
                label?: string | undefined;
                frame?: string | undefined;
                subId?: string | undefined;
                group?: string | undefined;
                shot?: string | undefined;
                embed?: boolean | undefined;
            }[] | undefined;
            summaryXml?: string | undefined;
            approvedVariantHtml?: string | undefined;
            builtUrlOrHtml?: string | undefined;
        };
        comments: {
            status: "open" | "resolved";
            id: string;
            author: "user" | "agent";
            body: string;
            createdAt: string;
            anchor: {
                kind: "slide_block";
                slideId: string;
                blockIds: string[];
                quote?: string | undefined;
                xRatio?: number | undefined;
                yRatio?: number | undefined;
            } | {
                kind: "element";
                xRatio: number;
                yRatio: number;
                variantId: string;
                selector: string;
                html?: {
                    route: string;
                    viewport: {
                        w: number;
                        h: number;
                    };
                    rect?: {
                        w: number;
                        h: number;
                        x: number;
                        y: number;
                    } | undefined;
                    tag?: string | undefined;
                } | undefined;
                quote?: string | undefined;
                reactComponent?: string | undefined;
                sourceLocation?: {
                    file: string;
                    line?: number | undefined;
                } | undefined;
            } | {
                kind: "html_page";
                route: string;
                viewport: {
                    w: number;
                    h: number;
                };
            } | {
                blockId: string;
                kind: "block";
                quote?: string | undefined;
                textOffset?: number | undefined;
                textRanges?: {
                    blockId: string;
                    quote: string;
                    start: number;
                }[] | undefined;
                diagram?: {
                    kind: "node";
                    id: string;
                } | {
                    kind: "edge";
                    from: string;
                    to: string;
                    index: number;
                } | undefined;
                target?: {
                    kind: "mermaid";
                    elementId: string;
                } | {
                    kind: "whiteboard";
                    elementId: string;
                    artifactId: string;
                    frameId?: string | undefined;
                } | undefined;
            } | {
                kind: "whiteboard_node";
                pageId: string;
                quote?: string | undefined;
                x?: number | undefined;
                y?: number | undefined;
                elementId?: string | undefined;
                elements?: string[] | undefined;
                revs?: Record<string, number> | undefined;
            } | {
                kind: "verify_item";
                itemId: string;
            };
            waitingOn: "agent" | "human";
            unreadByAgent: boolean;
            orphan: boolean;
            updatedAt: string;
            replies: {
                id: string;
                author: "user" | "agent";
                body: string;
                createdAt: string;
            }[];
        }[];
    } | null;
    loading: boolean;
    error: string | null;
    conflictNotice: string | null;
    refresh: () => Promise<void>;
    commitEdit: (mutation: UserEditOperation["mutation"], expectedRev?: number) => Promise<{
        id: string;
        updatedAt: string;
        title: string;
        sessionId: string;
        rev: number;
        lastEditedBy: "user" | "agent";
        humanEditSeq: number;
        agentAckedSeq: number;
        pendingHumanChanges: {
            seq: number;
            targetType: "slide_block" | "slide" | "slide_order" | "doc_block" | "whiteboard_scene" | "artboard_tweak" | "html_tweak";
            targetId: string;
            field: string;
            editedAt: string;
            previousValue?: unknown;
            currentValue?: unknown;
        }[];
        diagnostics: {
            staticIssues: {
                code: string;
                message: string;
                severity: "error" | "warning";
                source: "static" | "browser";
                location?: string | undefined;
            }[];
            runtimeIssues: {
                code: string;
                message: string;
                severity: "error" | "warning";
                source: "static" | "browser";
                location?: string | undefined;
            }[];
            browserCheckedRev: number;
        };
        payload: {
            slides: {
                slideId: string;
                layout: "code" | "quote" | "image" | "cover" | "section" | "statement" | "two_column" | "fact" | "metrics_grid" | "end" | "blank";
                free: boolean;
                hidden: boolean;
                notes: string;
                blocks: {
                    type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
                    blockId: string;
                    content: string;
                    slot: "left" | "right" | "header" | "main" | "footer";
                    step?: number | "with" | undefined;
                    items?: string[] | undefined;
                    codeLang?: string | undefined;
                    codeHighlightLines?: string | undefined;
                    codeDiff?: boolean | undefined;
                    magicSteps?: string[] | undefined;
                    embedTarget?: {
                        artifactId: string;
                        kind?: string | undefined;
                        frame?: string | undefined;
                        subId?: string | undefined;
                    } | undefined;
                    steps?: boolean | undefined;
                    morphKey?: string | undefined;
                    style?: {
                        fill?: string | undefined;
                        w?: number | "fill" | undefined;
                        h?: number | undefined;
                        x?: number | undefined;
                        y?: number | undefined;
                        fit?: "clip" | "shrink" | undefined;
                        size?: number | undefined;
                        weight?: number | undefined;
                        font?: string | undefined;
                        leading?: number | undefined;
                        tracking?: number | undefined;
                        align?: "left" | "center" | "right" | "justify" | undefined;
                        color?: string | undefined;
                        pad?: number | undefined;
                        opacity?: number | undefined;
                        radius?: number | undefined;
                        border?: "solid" | "dashed" | "dotted" | undefined;
                        shadow?: string | undefined;
                    } | undefined;
                }[];
                title?: string | undefined;
                sourceFile?: string | undefined;
                groupId?: string | undefined;
                zoom?: number | undefined;
                transition?: "view" | "fade" | "slide-left" | "slide-up" | "none" | undefined;
            }[];
            kind: "slides";
            aspectRatio: "16:9" | "4:3";
            themePreset: "paper" | "mono";
            theme: "auto" | "light" | "dark";
            accentColor: string;
            defaultTransition: "view" | "fade" | "slide-left" | "slide-up" | "none";
            groups: {
                id: string;
                title: string;
            }[];
            pptMaster?: {
                projectDir: string;
                assetBase: string;
                snapshot: string;
                exportReady: boolean;
                nativeChartsAndTables: boolean;
                templateId?: "clean-white" | "business-blue" | "dark-tech" | undefined;
            } | undefined;
            xml?: string | undefined;
        } | {
            kind: "artboard";
            groups: {
                id: string;
                title: string;
                mode: "verify" | "organize" | "choose";
                variantIds: string[];
                from?: string | undefined;
                recommendedVariantId?: string | undefined;
                selectedVariantId?: string | undefined;
                verdict?: "pending" | "pass" | "reject" | undefined;
                capturedAt?: string | undefined;
            }[];
            prompt: string;
            roundStatus: "draft" | "submitted";
            variants: {
                html: string;
                id: string;
                w: number;
                h: number;
                title: string;
                recommended: boolean;
                deviceFrame: "desktop" | "phone" | "tablet" | "component";
                x?: number | undefined;
                y?: number | undefined;
                summary?: string | undefined;
                page?: string | undefined;
                props?: Record<string, unknown> | undefined;
            }[];
            edges: {
                id: string;
                from: string;
                to: string;
                label?: string | undefined;
            }[];
            conditions: {
                id: string;
                text: string;
                x?: number | undefined;
                y?: number | undefined;
            }[];
            inspectorTweaks: {
                variantId: string;
                selector: string;
                property: string;
                fromValue: string;
                toValue: string;
            }[];
            removedElements: {
                variantId: string;
                selector: string;
                text?: string | undefined;
            }[];
            notes?: {
                kind: "title" | "sticky" | "condition";
                id: string;
                text: string;
                x?: number | undefined;
                y?: number | undefined;
                color?: string | undefined;
                page?: string | undefined;
                description?: string | undefined;
                beside?: string | undefined;
            }[] | undefined;
            selectedVariantId?: string | undefined;
            sharedTokensCss?: string | undefined;
            activePage?: string | undefined;
            pages?: {
                id: string;
                name: string;
            }[] | undefined;
        } | {
            html: string;
            kind: "html";
            controlState: Record<string, string | number | boolean>;
            tweakValues: Record<string, string | number | boolean>;
            tweakSchema?: Record<string, {
                type: "color";
                default: string;
                options?: string[] | undefined;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                type: "range";
                min: number;
                max: number;
                step: number;
                default: number;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                type: "number";
                default: number;
                min?: number | undefined;
                max?: number | undefined;
                step?: number | undefined;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                type: "boolean";
                default: boolean;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                options: (string | {
                    value: string;
                    label: string;
                })[];
                type: "enum";
                default: string;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                type: "text";
                default: string;
                label?: string | undefined;
                section?: string | undefined;
            }> | undefined;
        } | {
            kind: "document";
            blocks: {
                type: "code" | "quote" | "mermaid" | "callout" | "math" | "image" | "steps" | "heading" | "paragraph" | "list" | "checklist" | "chart" | "details" | "table" | "hr" | "footnote_section";
                blockId: string;
                markdown: string;
                codeLang?: string | undefined;
                steps?: {
                    id: string;
                    title: string;
                    bodyXml: string;
                }[] | undefined;
                summary?: string | undefined;
                level?: number | undefined;
                rawXml?: string | undefined;
                rawOuterXml?: string | undefined;
                detailsOpen?: boolean | undefined;
                alertType?: "warning" | "note" | "tip" | "important" | "caution" | undefined;
                ordered?: boolean | undefined;
                listStart?: number | undefined;
                listItems?: {
                    contentXml: string;
                    checked?: boolean | undefined;
                }[] | undefined;
                chartSpec?: Record<string, unknown> | undefined;
                tableRows?: {
                    isHeader: boolean;
                    contentXml: string;
                }[][] | undefined;
                footnotes?: {
                    contentXml: string;
                    ref: string;
                }[] | undefined;
                imageSrc?: string | undefined;
                imageAlt?: string | undefined;
                imageWidth?: string | number | undefined;
                imageHeight?: string | number | undefined;
                imageCaption?: string | undefined;
                asks?: {
                    prompt: string;
                    submitted: boolean;
                    askId: string;
                    options?: {
                        value: string;
                        label: string;
                    }[] | undefined;
                    recommend?: string | undefined;
                    chosenValue?: string | undefined;
                }[] | undefined;
                refs?: {
                    artifactId: string;
                    targetKind: string;
                    to?: string | undefined;
                    block?: string | undefined;
                    label?: string | undefined;
                    frame?: string | undefined;
                    subId?: string | undefined;
                    group?: string | undefined;
                    shot?: string | undefined;
                    embed?: boolean | undefined;
                }[] | undefined;
            }[];
            xml: string;
            embeddedWhiteboards?: Record<string, unknown> | undefined;
        } | {
            kind: "whiteboard";
            pages: {
                id: string;
                name: string;
                scene: Record<string, unknown>;
            }[];
            scene?: Record<string, unknown> | undefined;
            activePageId?: string | undefined;
        } | {
            kind: "verify";
            linkedArtifactIds: string[];
            claims: {
                status: "verified" | "failed" | "unverified";
                id: string;
                judge: "agent" | "human";
                claim: string;
                copiedScalars: string[];
                userVerdict: "pending" | "pass" | "reject" | "waive";
                humanLockedRejected: boolean;
                from?: string | undefined;
                capturedAt?: string | undefined;
                resultSummary?: string | undefined;
                command?: string | undefined;
                rawOutput?: string | undefined;
                outputSrc?: string | undefined;
                detailXml?: string | undefined;
                askText?: string | undefined;
            }[];
            gaps: {
                id: string;
                title: string;
                why: string;
                needs: string;
                waived: boolean;
            }[];
            overallVerdict: "pending" | "pass" | "reject";
            xml?: string | undefined;
            refs?: {
                artifactId: string;
                targetKind: string;
                to?: string | undefined;
                block?: string | undefined;
                label?: string | undefined;
                frame?: string | undefined;
                subId?: string | undefined;
                group?: string | undefined;
                shot?: string | undefined;
                embed?: boolean | undefined;
            }[] | undefined;
            summaryXml?: string | undefined;
            approvedVariantHtml?: string | undefined;
            builtUrlOrHtml?: string | undefined;
        };
        comments: {
            status: "open" | "resolved";
            id: string;
            author: "user" | "agent";
            body: string;
            createdAt: string;
            anchor: {
                kind: "slide_block";
                slideId: string;
                blockIds: string[];
                quote?: string | undefined;
                xRatio?: number | undefined;
                yRatio?: number | undefined;
            } | {
                kind: "element";
                xRatio: number;
                yRatio: number;
                variantId: string;
                selector: string;
                html?: {
                    route: string;
                    viewport: {
                        w: number;
                        h: number;
                    };
                    rect?: {
                        w: number;
                        h: number;
                        x: number;
                        y: number;
                    } | undefined;
                    tag?: string | undefined;
                } | undefined;
                quote?: string | undefined;
                reactComponent?: string | undefined;
                sourceLocation?: {
                    file: string;
                    line?: number | undefined;
                } | undefined;
            } | {
                kind: "html_page";
                route: string;
                viewport: {
                    w: number;
                    h: number;
                };
            } | {
                blockId: string;
                kind: "block";
                quote?: string | undefined;
                textOffset?: number | undefined;
                textRanges?: {
                    blockId: string;
                    quote: string;
                    start: number;
                }[] | undefined;
                diagram?: {
                    kind: "node";
                    id: string;
                } | {
                    kind: "edge";
                    from: string;
                    to: string;
                    index: number;
                } | undefined;
                target?: {
                    kind: "mermaid";
                    elementId: string;
                } | {
                    kind: "whiteboard";
                    elementId: string;
                    artifactId: string;
                    frameId?: string | undefined;
                } | undefined;
            } | {
                kind: "whiteboard_node";
                pageId: string;
                quote?: string | undefined;
                x?: number | undefined;
                y?: number | undefined;
                elementId?: string | undefined;
                elements?: string[] | undefined;
                revs?: Record<string, number> | undefined;
            } | {
                kind: "verify_item";
                itemId: string;
            };
            waitingOn: "agent" | "human";
            unreadByAgent: boolean;
            orphan: boolean;
            updatedAt: string;
            replies: {
                id: string;
                author: "user" | "agent";
                body: string;
                createdAt: string;
            }[];
        }[];
    } | null>;
    addComment: (anchor: CommentAnchor, body: string) => Promise<{
        id: string;
        updatedAt: string;
        title: string;
        sessionId: string;
        rev: number;
        lastEditedBy: "user" | "agent";
        humanEditSeq: number;
        agentAckedSeq: number;
        pendingHumanChanges: {
            seq: number;
            targetType: "slide_block" | "slide" | "slide_order" | "doc_block" | "whiteboard_scene" | "artboard_tweak" | "html_tweak";
            targetId: string;
            field: string;
            editedAt: string;
            previousValue?: unknown;
            currentValue?: unknown;
        }[];
        diagnostics: {
            staticIssues: {
                code: string;
                message: string;
                severity: "error" | "warning";
                source: "static" | "browser";
                location?: string | undefined;
            }[];
            runtimeIssues: {
                code: string;
                message: string;
                severity: "error" | "warning";
                source: "static" | "browser";
                location?: string | undefined;
            }[];
            browserCheckedRev: number;
        };
        payload: {
            slides: {
                slideId: string;
                layout: "code" | "quote" | "image" | "cover" | "section" | "statement" | "two_column" | "fact" | "metrics_grid" | "end" | "blank";
                free: boolean;
                hidden: boolean;
                notes: string;
                blocks: {
                    type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
                    blockId: string;
                    content: string;
                    slot: "left" | "right" | "header" | "main" | "footer";
                    step?: number | "with" | undefined;
                    items?: string[] | undefined;
                    codeLang?: string | undefined;
                    codeHighlightLines?: string | undefined;
                    codeDiff?: boolean | undefined;
                    magicSteps?: string[] | undefined;
                    embedTarget?: {
                        artifactId: string;
                        kind?: string | undefined;
                        frame?: string | undefined;
                        subId?: string | undefined;
                    } | undefined;
                    steps?: boolean | undefined;
                    morphKey?: string | undefined;
                    style?: {
                        fill?: string | undefined;
                        w?: number | "fill" | undefined;
                        h?: number | undefined;
                        x?: number | undefined;
                        y?: number | undefined;
                        fit?: "clip" | "shrink" | undefined;
                        size?: number | undefined;
                        weight?: number | undefined;
                        font?: string | undefined;
                        leading?: number | undefined;
                        tracking?: number | undefined;
                        align?: "left" | "center" | "right" | "justify" | undefined;
                        color?: string | undefined;
                        pad?: number | undefined;
                        opacity?: number | undefined;
                        radius?: number | undefined;
                        border?: "solid" | "dashed" | "dotted" | undefined;
                        shadow?: string | undefined;
                    } | undefined;
                }[];
                title?: string | undefined;
                sourceFile?: string | undefined;
                groupId?: string | undefined;
                zoom?: number | undefined;
                transition?: "view" | "fade" | "slide-left" | "slide-up" | "none" | undefined;
            }[];
            kind: "slides";
            aspectRatio: "16:9" | "4:3";
            themePreset: "paper" | "mono";
            theme: "auto" | "light" | "dark";
            accentColor: string;
            defaultTransition: "view" | "fade" | "slide-left" | "slide-up" | "none";
            groups: {
                id: string;
                title: string;
            }[];
            pptMaster?: {
                projectDir: string;
                assetBase: string;
                snapshot: string;
                exportReady: boolean;
                nativeChartsAndTables: boolean;
                templateId?: "clean-white" | "business-blue" | "dark-tech" | undefined;
            } | undefined;
            xml?: string | undefined;
        } | {
            kind: "artboard";
            groups: {
                id: string;
                title: string;
                mode: "verify" | "organize" | "choose";
                variantIds: string[];
                from?: string | undefined;
                recommendedVariantId?: string | undefined;
                selectedVariantId?: string | undefined;
                verdict?: "pending" | "pass" | "reject" | undefined;
                capturedAt?: string | undefined;
            }[];
            prompt: string;
            roundStatus: "draft" | "submitted";
            variants: {
                html: string;
                id: string;
                w: number;
                h: number;
                title: string;
                recommended: boolean;
                deviceFrame: "desktop" | "phone" | "tablet" | "component";
                x?: number | undefined;
                y?: number | undefined;
                summary?: string | undefined;
                page?: string | undefined;
                props?: Record<string, unknown> | undefined;
            }[];
            edges: {
                id: string;
                from: string;
                to: string;
                label?: string | undefined;
            }[];
            conditions: {
                id: string;
                text: string;
                x?: number | undefined;
                y?: number | undefined;
            }[];
            inspectorTweaks: {
                variantId: string;
                selector: string;
                property: string;
                fromValue: string;
                toValue: string;
            }[];
            removedElements: {
                variantId: string;
                selector: string;
                text?: string | undefined;
            }[];
            notes?: {
                kind: "title" | "sticky" | "condition";
                id: string;
                text: string;
                x?: number | undefined;
                y?: number | undefined;
                color?: string | undefined;
                page?: string | undefined;
                description?: string | undefined;
                beside?: string | undefined;
            }[] | undefined;
            selectedVariantId?: string | undefined;
            sharedTokensCss?: string | undefined;
            activePage?: string | undefined;
            pages?: {
                id: string;
                name: string;
            }[] | undefined;
        } | {
            html: string;
            kind: "html";
            controlState: Record<string, string | number | boolean>;
            tweakValues: Record<string, string | number | boolean>;
            tweakSchema?: Record<string, {
                type: "color";
                default: string;
                options?: string[] | undefined;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                type: "range";
                min: number;
                max: number;
                step: number;
                default: number;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                type: "number";
                default: number;
                min?: number | undefined;
                max?: number | undefined;
                step?: number | undefined;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                type: "boolean";
                default: boolean;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                options: (string | {
                    value: string;
                    label: string;
                })[];
                type: "enum";
                default: string;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                type: "text";
                default: string;
                label?: string | undefined;
                section?: string | undefined;
            }> | undefined;
        } | {
            kind: "document";
            blocks: {
                type: "code" | "quote" | "mermaid" | "callout" | "math" | "image" | "steps" | "heading" | "paragraph" | "list" | "checklist" | "chart" | "details" | "table" | "hr" | "footnote_section";
                blockId: string;
                markdown: string;
                codeLang?: string | undefined;
                steps?: {
                    id: string;
                    title: string;
                    bodyXml: string;
                }[] | undefined;
                summary?: string | undefined;
                level?: number | undefined;
                rawXml?: string | undefined;
                rawOuterXml?: string | undefined;
                detailsOpen?: boolean | undefined;
                alertType?: "warning" | "note" | "tip" | "important" | "caution" | undefined;
                ordered?: boolean | undefined;
                listStart?: number | undefined;
                listItems?: {
                    contentXml: string;
                    checked?: boolean | undefined;
                }[] | undefined;
                chartSpec?: Record<string, unknown> | undefined;
                tableRows?: {
                    isHeader: boolean;
                    contentXml: string;
                }[][] | undefined;
                footnotes?: {
                    contentXml: string;
                    ref: string;
                }[] | undefined;
                imageSrc?: string | undefined;
                imageAlt?: string | undefined;
                imageWidth?: string | number | undefined;
                imageHeight?: string | number | undefined;
                imageCaption?: string | undefined;
                asks?: {
                    prompt: string;
                    submitted: boolean;
                    askId: string;
                    options?: {
                        value: string;
                        label: string;
                    }[] | undefined;
                    recommend?: string | undefined;
                    chosenValue?: string | undefined;
                }[] | undefined;
                refs?: {
                    artifactId: string;
                    targetKind: string;
                    to?: string | undefined;
                    block?: string | undefined;
                    label?: string | undefined;
                    frame?: string | undefined;
                    subId?: string | undefined;
                    group?: string | undefined;
                    shot?: string | undefined;
                    embed?: boolean | undefined;
                }[] | undefined;
            }[];
            xml: string;
            embeddedWhiteboards?: Record<string, unknown> | undefined;
        } | {
            kind: "whiteboard";
            pages: {
                id: string;
                name: string;
                scene: Record<string, unknown>;
            }[];
            scene?: Record<string, unknown> | undefined;
            activePageId?: string | undefined;
        } | {
            kind: "verify";
            linkedArtifactIds: string[];
            claims: {
                status: "verified" | "failed" | "unverified";
                id: string;
                judge: "agent" | "human";
                claim: string;
                copiedScalars: string[];
                userVerdict: "pending" | "pass" | "reject" | "waive";
                humanLockedRejected: boolean;
                from?: string | undefined;
                capturedAt?: string | undefined;
                resultSummary?: string | undefined;
                command?: string | undefined;
                rawOutput?: string | undefined;
                outputSrc?: string | undefined;
                detailXml?: string | undefined;
                askText?: string | undefined;
            }[];
            gaps: {
                id: string;
                title: string;
                why: string;
                needs: string;
                waived: boolean;
            }[];
            overallVerdict: "pending" | "pass" | "reject";
            xml?: string | undefined;
            refs?: {
                artifactId: string;
                targetKind: string;
                to?: string | undefined;
                block?: string | undefined;
                label?: string | undefined;
                frame?: string | undefined;
                subId?: string | undefined;
                group?: string | undefined;
                shot?: string | undefined;
                embed?: boolean | undefined;
            }[] | undefined;
            summaryXml?: string | undefined;
            approvedVariantHtml?: string | undefined;
            builtUrlOrHtml?: string | undefined;
        };
        comments: {
            status: "open" | "resolved";
            id: string;
            author: "user" | "agent";
            body: string;
            createdAt: string;
            anchor: {
                kind: "slide_block";
                slideId: string;
                blockIds: string[];
                quote?: string | undefined;
                xRatio?: number | undefined;
                yRatio?: number | undefined;
            } | {
                kind: "element";
                xRatio: number;
                yRatio: number;
                variantId: string;
                selector: string;
                html?: {
                    route: string;
                    viewport: {
                        w: number;
                        h: number;
                    };
                    rect?: {
                        w: number;
                        h: number;
                        x: number;
                        y: number;
                    } | undefined;
                    tag?: string | undefined;
                } | undefined;
                quote?: string | undefined;
                reactComponent?: string | undefined;
                sourceLocation?: {
                    file: string;
                    line?: number | undefined;
                } | undefined;
            } | {
                kind: "html_page";
                route: string;
                viewport: {
                    w: number;
                    h: number;
                };
            } | {
                blockId: string;
                kind: "block";
                quote?: string | undefined;
                textOffset?: number | undefined;
                textRanges?: {
                    blockId: string;
                    quote: string;
                    start: number;
                }[] | undefined;
                diagram?: {
                    kind: "node";
                    id: string;
                } | {
                    kind: "edge";
                    from: string;
                    to: string;
                    index: number;
                } | undefined;
                target?: {
                    kind: "mermaid";
                    elementId: string;
                } | {
                    kind: "whiteboard";
                    elementId: string;
                    artifactId: string;
                    frameId?: string | undefined;
                } | undefined;
            } | {
                kind: "whiteboard_node";
                pageId: string;
                quote?: string | undefined;
                x?: number | undefined;
                y?: number | undefined;
                elementId?: string | undefined;
                elements?: string[] | undefined;
                revs?: Record<string, number> | undefined;
            } | {
                kind: "verify_item";
                itemId: string;
            };
            waitingOn: "agent" | "human";
            unreadByAgent: boolean;
            orphan: boolean;
            updatedAt: string;
            replies: {
                id: string;
                author: "user" | "agent";
                body: string;
                createdAt: string;
            }[];
        }[];
    } | null>;
    replyComment: (commentId: string, body: string) => Promise<{
        id: string;
        updatedAt: string;
        title: string;
        sessionId: string;
        rev: number;
        lastEditedBy: "user" | "agent";
        humanEditSeq: number;
        agentAckedSeq: number;
        pendingHumanChanges: {
            seq: number;
            targetType: "slide_block" | "slide" | "slide_order" | "doc_block" | "whiteboard_scene" | "artboard_tweak" | "html_tweak";
            targetId: string;
            field: string;
            editedAt: string;
            previousValue?: unknown;
            currentValue?: unknown;
        }[];
        diagnostics: {
            staticIssues: {
                code: string;
                message: string;
                severity: "error" | "warning";
                source: "static" | "browser";
                location?: string | undefined;
            }[];
            runtimeIssues: {
                code: string;
                message: string;
                severity: "error" | "warning";
                source: "static" | "browser";
                location?: string | undefined;
            }[];
            browserCheckedRev: number;
        };
        payload: {
            slides: {
                slideId: string;
                layout: "code" | "quote" | "image" | "cover" | "section" | "statement" | "two_column" | "fact" | "metrics_grid" | "end" | "blank";
                free: boolean;
                hidden: boolean;
                notes: string;
                blocks: {
                    type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
                    blockId: string;
                    content: string;
                    slot: "left" | "right" | "header" | "main" | "footer";
                    step?: number | "with" | undefined;
                    items?: string[] | undefined;
                    codeLang?: string | undefined;
                    codeHighlightLines?: string | undefined;
                    codeDiff?: boolean | undefined;
                    magicSteps?: string[] | undefined;
                    embedTarget?: {
                        artifactId: string;
                        kind?: string | undefined;
                        frame?: string | undefined;
                        subId?: string | undefined;
                    } | undefined;
                    steps?: boolean | undefined;
                    morphKey?: string | undefined;
                    style?: {
                        fill?: string | undefined;
                        w?: number | "fill" | undefined;
                        h?: number | undefined;
                        x?: number | undefined;
                        y?: number | undefined;
                        fit?: "clip" | "shrink" | undefined;
                        size?: number | undefined;
                        weight?: number | undefined;
                        font?: string | undefined;
                        leading?: number | undefined;
                        tracking?: number | undefined;
                        align?: "left" | "center" | "right" | "justify" | undefined;
                        color?: string | undefined;
                        pad?: number | undefined;
                        opacity?: number | undefined;
                        radius?: number | undefined;
                        border?: "solid" | "dashed" | "dotted" | undefined;
                        shadow?: string | undefined;
                    } | undefined;
                }[];
                title?: string | undefined;
                sourceFile?: string | undefined;
                groupId?: string | undefined;
                zoom?: number | undefined;
                transition?: "view" | "fade" | "slide-left" | "slide-up" | "none" | undefined;
            }[];
            kind: "slides";
            aspectRatio: "16:9" | "4:3";
            themePreset: "paper" | "mono";
            theme: "auto" | "light" | "dark";
            accentColor: string;
            defaultTransition: "view" | "fade" | "slide-left" | "slide-up" | "none";
            groups: {
                id: string;
                title: string;
            }[];
            pptMaster?: {
                projectDir: string;
                assetBase: string;
                snapshot: string;
                exportReady: boolean;
                nativeChartsAndTables: boolean;
                templateId?: "clean-white" | "business-blue" | "dark-tech" | undefined;
            } | undefined;
            xml?: string | undefined;
        } | {
            kind: "artboard";
            groups: {
                id: string;
                title: string;
                mode: "verify" | "organize" | "choose";
                variantIds: string[];
                from?: string | undefined;
                recommendedVariantId?: string | undefined;
                selectedVariantId?: string | undefined;
                verdict?: "pending" | "pass" | "reject" | undefined;
                capturedAt?: string | undefined;
            }[];
            prompt: string;
            roundStatus: "draft" | "submitted";
            variants: {
                html: string;
                id: string;
                w: number;
                h: number;
                title: string;
                recommended: boolean;
                deviceFrame: "desktop" | "phone" | "tablet" | "component";
                x?: number | undefined;
                y?: number | undefined;
                summary?: string | undefined;
                page?: string | undefined;
                props?: Record<string, unknown> | undefined;
            }[];
            edges: {
                id: string;
                from: string;
                to: string;
                label?: string | undefined;
            }[];
            conditions: {
                id: string;
                text: string;
                x?: number | undefined;
                y?: number | undefined;
            }[];
            inspectorTweaks: {
                variantId: string;
                selector: string;
                property: string;
                fromValue: string;
                toValue: string;
            }[];
            removedElements: {
                variantId: string;
                selector: string;
                text?: string | undefined;
            }[];
            notes?: {
                kind: "title" | "sticky" | "condition";
                id: string;
                text: string;
                x?: number | undefined;
                y?: number | undefined;
                color?: string | undefined;
                page?: string | undefined;
                description?: string | undefined;
                beside?: string | undefined;
            }[] | undefined;
            selectedVariantId?: string | undefined;
            sharedTokensCss?: string | undefined;
            activePage?: string | undefined;
            pages?: {
                id: string;
                name: string;
            }[] | undefined;
        } | {
            html: string;
            kind: "html";
            controlState: Record<string, string | number | boolean>;
            tweakValues: Record<string, string | number | boolean>;
            tweakSchema?: Record<string, {
                type: "color";
                default: string;
                options?: string[] | undefined;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                type: "range";
                min: number;
                max: number;
                step: number;
                default: number;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                type: "number";
                default: number;
                min?: number | undefined;
                max?: number | undefined;
                step?: number | undefined;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                type: "boolean";
                default: boolean;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                options: (string | {
                    value: string;
                    label: string;
                })[];
                type: "enum";
                default: string;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                type: "text";
                default: string;
                label?: string | undefined;
                section?: string | undefined;
            }> | undefined;
        } | {
            kind: "document";
            blocks: {
                type: "code" | "quote" | "mermaid" | "callout" | "math" | "image" | "steps" | "heading" | "paragraph" | "list" | "checklist" | "chart" | "details" | "table" | "hr" | "footnote_section";
                blockId: string;
                markdown: string;
                codeLang?: string | undefined;
                steps?: {
                    id: string;
                    title: string;
                    bodyXml: string;
                }[] | undefined;
                summary?: string | undefined;
                level?: number | undefined;
                rawXml?: string | undefined;
                rawOuterXml?: string | undefined;
                detailsOpen?: boolean | undefined;
                alertType?: "warning" | "note" | "tip" | "important" | "caution" | undefined;
                ordered?: boolean | undefined;
                listStart?: number | undefined;
                listItems?: {
                    contentXml: string;
                    checked?: boolean | undefined;
                }[] | undefined;
                chartSpec?: Record<string, unknown> | undefined;
                tableRows?: {
                    isHeader: boolean;
                    contentXml: string;
                }[][] | undefined;
                footnotes?: {
                    contentXml: string;
                    ref: string;
                }[] | undefined;
                imageSrc?: string | undefined;
                imageAlt?: string | undefined;
                imageWidth?: string | number | undefined;
                imageHeight?: string | number | undefined;
                imageCaption?: string | undefined;
                asks?: {
                    prompt: string;
                    submitted: boolean;
                    askId: string;
                    options?: {
                        value: string;
                        label: string;
                    }[] | undefined;
                    recommend?: string | undefined;
                    chosenValue?: string | undefined;
                }[] | undefined;
                refs?: {
                    artifactId: string;
                    targetKind: string;
                    to?: string | undefined;
                    block?: string | undefined;
                    label?: string | undefined;
                    frame?: string | undefined;
                    subId?: string | undefined;
                    group?: string | undefined;
                    shot?: string | undefined;
                    embed?: boolean | undefined;
                }[] | undefined;
            }[];
            xml: string;
            embeddedWhiteboards?: Record<string, unknown> | undefined;
        } | {
            kind: "whiteboard";
            pages: {
                id: string;
                name: string;
                scene: Record<string, unknown>;
            }[];
            scene?: Record<string, unknown> | undefined;
            activePageId?: string | undefined;
        } | {
            kind: "verify";
            linkedArtifactIds: string[];
            claims: {
                status: "verified" | "failed" | "unverified";
                id: string;
                judge: "agent" | "human";
                claim: string;
                copiedScalars: string[];
                userVerdict: "pending" | "pass" | "reject" | "waive";
                humanLockedRejected: boolean;
                from?: string | undefined;
                capturedAt?: string | undefined;
                resultSummary?: string | undefined;
                command?: string | undefined;
                rawOutput?: string | undefined;
                outputSrc?: string | undefined;
                detailXml?: string | undefined;
                askText?: string | undefined;
            }[];
            gaps: {
                id: string;
                title: string;
                why: string;
                needs: string;
                waived: boolean;
            }[];
            overallVerdict: "pending" | "pass" | "reject";
            xml?: string | undefined;
            refs?: {
                artifactId: string;
                targetKind: string;
                to?: string | undefined;
                block?: string | undefined;
                label?: string | undefined;
                frame?: string | undefined;
                subId?: string | undefined;
                group?: string | undefined;
                shot?: string | undefined;
                embed?: boolean | undefined;
            }[] | undefined;
            summaryXml?: string | undefined;
            approvedVariantHtml?: string | undefined;
            builtUrlOrHtml?: string | undefined;
        };
        comments: {
            status: "open" | "resolved";
            id: string;
            author: "user" | "agent";
            body: string;
            createdAt: string;
            anchor: {
                kind: "slide_block";
                slideId: string;
                blockIds: string[];
                quote?: string | undefined;
                xRatio?: number | undefined;
                yRatio?: number | undefined;
            } | {
                kind: "element";
                xRatio: number;
                yRatio: number;
                variantId: string;
                selector: string;
                html?: {
                    route: string;
                    viewport: {
                        w: number;
                        h: number;
                    };
                    rect?: {
                        w: number;
                        h: number;
                        x: number;
                        y: number;
                    } | undefined;
                    tag?: string | undefined;
                } | undefined;
                quote?: string | undefined;
                reactComponent?: string | undefined;
                sourceLocation?: {
                    file: string;
                    line?: number | undefined;
                } | undefined;
            } | {
                kind: "html_page";
                route: string;
                viewport: {
                    w: number;
                    h: number;
                };
            } | {
                blockId: string;
                kind: "block";
                quote?: string | undefined;
                textOffset?: number | undefined;
                textRanges?: {
                    blockId: string;
                    quote: string;
                    start: number;
                }[] | undefined;
                diagram?: {
                    kind: "node";
                    id: string;
                } | {
                    kind: "edge";
                    from: string;
                    to: string;
                    index: number;
                } | undefined;
                target?: {
                    kind: "mermaid";
                    elementId: string;
                } | {
                    kind: "whiteboard";
                    elementId: string;
                    artifactId: string;
                    frameId?: string | undefined;
                } | undefined;
            } | {
                kind: "whiteboard_node";
                pageId: string;
                quote?: string | undefined;
                x?: number | undefined;
                y?: number | undefined;
                elementId?: string | undefined;
                elements?: string[] | undefined;
                revs?: Record<string, number> | undefined;
            } | {
                kind: "verify_item";
                itemId: string;
            };
            waitingOn: "agent" | "human";
            unreadByAgent: boolean;
            orphan: boolean;
            updatedAt: string;
            replies: {
                id: string;
                author: "user" | "agent";
                body: string;
                createdAt: string;
            }[];
        }[];
    } | null>;
    deleteComment: (commentId: string) => Promise<{
        id: string;
        updatedAt: string;
        title: string;
        sessionId: string;
        rev: number;
        lastEditedBy: "user" | "agent";
        humanEditSeq: number;
        agentAckedSeq: number;
        pendingHumanChanges: {
            seq: number;
            targetType: "slide_block" | "slide" | "slide_order" | "doc_block" | "whiteboard_scene" | "artboard_tweak" | "html_tweak";
            targetId: string;
            field: string;
            editedAt: string;
            previousValue?: unknown;
            currentValue?: unknown;
        }[];
        diagnostics: {
            staticIssues: {
                code: string;
                message: string;
                severity: "error" | "warning";
                source: "static" | "browser";
                location?: string | undefined;
            }[];
            runtimeIssues: {
                code: string;
                message: string;
                severity: "error" | "warning";
                source: "static" | "browser";
                location?: string | undefined;
            }[];
            browserCheckedRev: number;
        };
        payload: {
            slides: {
                slideId: string;
                layout: "code" | "quote" | "image" | "cover" | "section" | "statement" | "two_column" | "fact" | "metrics_grid" | "end" | "blank";
                free: boolean;
                hidden: boolean;
                notes: string;
                blocks: {
                    type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
                    blockId: string;
                    content: string;
                    slot: "left" | "right" | "header" | "main" | "footer";
                    step?: number | "with" | undefined;
                    items?: string[] | undefined;
                    codeLang?: string | undefined;
                    codeHighlightLines?: string | undefined;
                    codeDiff?: boolean | undefined;
                    magicSteps?: string[] | undefined;
                    embedTarget?: {
                        artifactId: string;
                        kind?: string | undefined;
                        frame?: string | undefined;
                        subId?: string | undefined;
                    } | undefined;
                    steps?: boolean | undefined;
                    morphKey?: string | undefined;
                    style?: {
                        fill?: string | undefined;
                        w?: number | "fill" | undefined;
                        h?: number | undefined;
                        x?: number | undefined;
                        y?: number | undefined;
                        fit?: "clip" | "shrink" | undefined;
                        size?: number | undefined;
                        weight?: number | undefined;
                        font?: string | undefined;
                        leading?: number | undefined;
                        tracking?: number | undefined;
                        align?: "left" | "center" | "right" | "justify" | undefined;
                        color?: string | undefined;
                        pad?: number | undefined;
                        opacity?: number | undefined;
                        radius?: number | undefined;
                        border?: "solid" | "dashed" | "dotted" | undefined;
                        shadow?: string | undefined;
                    } | undefined;
                }[];
                title?: string | undefined;
                sourceFile?: string | undefined;
                groupId?: string | undefined;
                zoom?: number | undefined;
                transition?: "view" | "fade" | "slide-left" | "slide-up" | "none" | undefined;
            }[];
            kind: "slides";
            aspectRatio: "16:9" | "4:3";
            themePreset: "paper" | "mono";
            theme: "auto" | "light" | "dark";
            accentColor: string;
            defaultTransition: "view" | "fade" | "slide-left" | "slide-up" | "none";
            groups: {
                id: string;
                title: string;
            }[];
            pptMaster?: {
                projectDir: string;
                assetBase: string;
                snapshot: string;
                exportReady: boolean;
                nativeChartsAndTables: boolean;
                templateId?: "clean-white" | "business-blue" | "dark-tech" | undefined;
            } | undefined;
            xml?: string | undefined;
        } | {
            kind: "artboard";
            groups: {
                id: string;
                title: string;
                mode: "verify" | "organize" | "choose";
                variantIds: string[];
                from?: string | undefined;
                recommendedVariantId?: string | undefined;
                selectedVariantId?: string | undefined;
                verdict?: "pending" | "pass" | "reject" | undefined;
                capturedAt?: string | undefined;
            }[];
            prompt: string;
            roundStatus: "draft" | "submitted";
            variants: {
                html: string;
                id: string;
                w: number;
                h: number;
                title: string;
                recommended: boolean;
                deviceFrame: "desktop" | "phone" | "tablet" | "component";
                x?: number | undefined;
                y?: number | undefined;
                summary?: string | undefined;
                page?: string | undefined;
                props?: Record<string, unknown> | undefined;
            }[];
            edges: {
                id: string;
                from: string;
                to: string;
                label?: string | undefined;
            }[];
            conditions: {
                id: string;
                text: string;
                x?: number | undefined;
                y?: number | undefined;
            }[];
            inspectorTweaks: {
                variantId: string;
                selector: string;
                property: string;
                fromValue: string;
                toValue: string;
            }[];
            removedElements: {
                variantId: string;
                selector: string;
                text?: string | undefined;
            }[];
            notes?: {
                kind: "title" | "sticky" | "condition";
                id: string;
                text: string;
                x?: number | undefined;
                y?: number | undefined;
                color?: string | undefined;
                page?: string | undefined;
                description?: string | undefined;
                beside?: string | undefined;
            }[] | undefined;
            selectedVariantId?: string | undefined;
            sharedTokensCss?: string | undefined;
            activePage?: string | undefined;
            pages?: {
                id: string;
                name: string;
            }[] | undefined;
        } | {
            html: string;
            kind: "html";
            controlState: Record<string, string | number | boolean>;
            tweakValues: Record<string, string | number | boolean>;
            tweakSchema?: Record<string, {
                type: "color";
                default: string;
                options?: string[] | undefined;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                type: "range";
                min: number;
                max: number;
                step: number;
                default: number;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                type: "number";
                default: number;
                min?: number | undefined;
                max?: number | undefined;
                step?: number | undefined;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                type: "boolean";
                default: boolean;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                options: (string | {
                    value: string;
                    label: string;
                })[];
                type: "enum";
                default: string;
                label?: string | undefined;
                section?: string | undefined;
            } | {
                type: "text";
                default: string;
                label?: string | undefined;
                section?: string | undefined;
            }> | undefined;
        } | {
            kind: "document";
            blocks: {
                type: "code" | "quote" | "mermaid" | "callout" | "math" | "image" | "steps" | "heading" | "paragraph" | "list" | "checklist" | "chart" | "details" | "table" | "hr" | "footnote_section";
                blockId: string;
                markdown: string;
                codeLang?: string | undefined;
                steps?: {
                    id: string;
                    title: string;
                    bodyXml: string;
                }[] | undefined;
                summary?: string | undefined;
                level?: number | undefined;
                rawXml?: string | undefined;
                rawOuterXml?: string | undefined;
                detailsOpen?: boolean | undefined;
                alertType?: "warning" | "note" | "tip" | "important" | "caution" | undefined;
                ordered?: boolean | undefined;
                listStart?: number | undefined;
                listItems?: {
                    contentXml: string;
                    checked?: boolean | undefined;
                }[] | undefined;
                chartSpec?: Record<string, unknown> | undefined;
                tableRows?: {
                    isHeader: boolean;
                    contentXml: string;
                }[][] | undefined;
                footnotes?: {
                    contentXml: string;
                    ref: string;
                }[] | undefined;
                imageSrc?: string | undefined;
                imageAlt?: string | undefined;
                imageWidth?: string | number | undefined;
                imageHeight?: string | number | undefined;
                imageCaption?: string | undefined;
                asks?: {
                    prompt: string;
                    submitted: boolean;
                    askId: string;
                    options?: {
                        value: string;
                        label: string;
                    }[] | undefined;
                    recommend?: string | undefined;
                    chosenValue?: string | undefined;
                }[] | undefined;
                refs?: {
                    artifactId: string;
                    targetKind: string;
                    to?: string | undefined;
                    block?: string | undefined;
                    label?: string | undefined;
                    frame?: string | undefined;
                    subId?: string | undefined;
                    group?: string | undefined;
                    shot?: string | undefined;
                    embed?: boolean | undefined;
                }[] | undefined;
            }[];
            xml: string;
            embeddedWhiteboards?: Record<string, unknown> | undefined;
        } | {
            kind: "whiteboard";
            pages: {
                id: string;
                name: string;
                scene: Record<string, unknown>;
            }[];
            scene?: Record<string, unknown> | undefined;
            activePageId?: string | undefined;
        } | {
            kind: "verify";
            linkedArtifactIds: string[];
            claims: {
                status: "verified" | "failed" | "unverified";
                id: string;
                judge: "agent" | "human";
                claim: string;
                copiedScalars: string[];
                userVerdict: "pending" | "pass" | "reject" | "waive";
                humanLockedRejected: boolean;
                from?: string | undefined;
                capturedAt?: string | undefined;
                resultSummary?: string | undefined;
                command?: string | undefined;
                rawOutput?: string | undefined;
                outputSrc?: string | undefined;
                detailXml?: string | undefined;
                askText?: string | undefined;
            }[];
            gaps: {
                id: string;
                title: string;
                why: string;
                needs: string;
                waived: boolean;
            }[];
            overallVerdict: "pending" | "pass" | "reject";
            xml?: string | undefined;
            refs?: {
                artifactId: string;
                targetKind: string;
                to?: string | undefined;
                block?: string | undefined;
                label?: string | undefined;
                frame?: string | undefined;
                subId?: string | undefined;
                group?: string | undefined;
                shot?: string | undefined;
                embed?: boolean | undefined;
            }[] | undefined;
            summaryXml?: string | undefined;
            approvedVariantHtml?: string | undefined;
            builtUrlOrHtml?: string | undefined;
        };
        comments: {
            status: "open" | "resolved";
            id: string;
            author: "user" | "agent";
            body: string;
            createdAt: string;
            anchor: {
                kind: "slide_block";
                slideId: string;
                blockIds: string[];
                quote?: string | undefined;
                xRatio?: number | undefined;
                yRatio?: number | undefined;
            } | {
                kind: "element";
                xRatio: number;
                yRatio: number;
                variantId: string;
                selector: string;
                html?: {
                    route: string;
                    viewport: {
                        w: number;
                        h: number;
                    };
                    rect?: {
                        w: number;
                        h: number;
                        x: number;
                        y: number;
                    } | undefined;
                    tag?: string | undefined;
                } | undefined;
                quote?: string | undefined;
                reactComponent?: string | undefined;
                sourceLocation?: {
                    file: string;
                    line?: number | undefined;
                } | undefined;
            } | {
                kind: "html_page";
                route: string;
                viewport: {
                    w: number;
                    h: number;
                };
            } | {
                blockId: string;
                kind: "block";
                quote?: string | undefined;
                textOffset?: number | undefined;
                textRanges?: {
                    blockId: string;
                    quote: string;
                    start: number;
                }[] | undefined;
                diagram?: {
                    kind: "node";
                    id: string;
                } | {
                    kind: "edge";
                    from: string;
                    to: string;
                    index: number;
                } | undefined;
                target?: {
                    kind: "mermaid";
                    elementId: string;
                } | {
                    kind: "whiteboard";
                    elementId: string;
                    artifactId: string;
                    frameId?: string | undefined;
                } | undefined;
            } | {
                kind: "whiteboard_node";
                pageId: string;
                quote?: string | undefined;
                x?: number | undefined;
                y?: number | undefined;
                elementId?: string | undefined;
                elements?: string[] | undefined;
                revs?: Record<string, number> | undefined;
            } | {
                kind: "verify_item";
                itemId: string;
            };
            waitingOn: "agent" | "human";
            unreadByAgent: boolean;
            orphan: boolean;
            updatedAt: string;
            replies: {
                id: string;
                author: "user" | "agent";
                body: string;
                createdAt: string;
            }[];
        }[];
    } | null>;
    submitFeedback: (opts?: Omit<SubmitFeedbackRequest, "sessionId" | "artifactId" | "expectedRev">, expectedRev?: number) => Promise<{
        artifact: Artifact;
        wake: {
            delivered: boolean;
            mode?: string;
        };
    } | null>;
    reportDiagnostics: (issues: DiagnosticItem[]) => Promise<void>;
};
