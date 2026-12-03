import { z } from 'zod';
/** Supported stable identifier pattern across artifacts, slides, blocks, and comments. */
export declare const StableIdSchema: z.ZodString;
export declare const ArtifactTypeSchema: z.ZodEnum<["slides", "artboard", "html", "document", "whiteboard", "verify"]>;
export type ArtifactType = z.infer<typeof ArtifactTypeSchema>;
export declare const DocumentTextRangeSchema: z.ZodObject<{
    blockId: z.ZodString;
    quote: z.ZodString;
    start: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    blockId: string;
    quote: string;
    start: number;
}, {
    blockId: string;
    quote: string;
    start: number;
}>;
export declare const DocumentDiagramAnchorSchema: z.ZodDiscriminatedUnion<"kind", [z.ZodObject<{
    kind: z.ZodLiteral<"node">;
    id: z.ZodString;
}, "strip", z.ZodTypeAny, {
    kind: "node";
    id: string;
}, {
    kind: "node";
    id: string;
}>, z.ZodObject<{
    kind: z.ZodLiteral<"edge">;
    from: z.ZodString;
    to: z.ZodString;
    index: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    kind: "edge";
    from: string;
    to: string;
    index: number;
}, {
    kind: "edge";
    from: string;
    to: string;
    index: number;
}>]>;
export type DocumentDiagramAnchor = z.infer<typeof DocumentDiagramAnchorSchema>;
export declare const CommentAnchorSchema: z.ZodDiscriminatedUnion<"kind", [z.ZodObject<{
    kind: z.ZodLiteral<"slide_block">;
    slideId: z.ZodString;
    blockIds: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    xRatio: z.ZodOptional<z.ZodNumber>;
    yRatio: z.ZodOptional<z.ZodNumber>;
    quote: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    kind: "slide_block";
    slideId: string;
    blockIds: string[];
    quote?: string | undefined;
    xRatio?: number | undefined;
    yRatio?: number | undefined;
}, {
    kind: "slide_block";
    slideId: string;
    quote?: string | undefined;
    blockIds?: string[] | undefined;
    xRatio?: number | undefined;
    yRatio?: number | undefined;
}>, z.ZodObject<{
    kind: z.ZodLiteral<"element">;
    variantId: z.ZodString;
    selector: z.ZodString;
    reactComponent: z.ZodOptional<z.ZodString>;
    sourceLocation: z.ZodOptional<z.ZodObject<{
        file: z.ZodString;
        line: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        file: string;
        line?: number | undefined;
    }, {
        file: string;
        line?: number | undefined;
    }>>;
    xRatio: z.ZodNumber;
    yRatio: z.ZodNumber;
    quote: z.ZodOptional<z.ZodString>;
    html: z.ZodOptional<z.ZodObject<{
        route: z.ZodString;
        viewport: z.ZodObject<{
            w: z.ZodNumber;
            h: z.ZodNumber;
        }, "strip", z.ZodTypeAny, {
            w: number;
            h: number;
        }, {
            w: number;
            h: number;
        }>;
        rect: z.ZodOptional<z.ZodObject<{
            x: z.ZodNumber;
            y: z.ZodNumber;
            w: z.ZodNumber;
            h: z.ZodNumber;
        }, "strip", z.ZodTypeAny, {
            w: number;
            h: number;
            x: number;
            y: number;
        }, {
            w: number;
            h: number;
            x: number;
            y: number;
        }>>;
        tag: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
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
    }>>;
}, "strip", z.ZodTypeAny, {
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
}, {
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
}>, z.ZodObject<{
    kind: z.ZodLiteral<"html_page">;
    route: z.ZodString;
    viewport: z.ZodObject<{
        w: z.ZodNumber;
        h: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        w: number;
        h: number;
    }, {
        w: number;
        h: number;
    }>;
}, "strip", z.ZodTypeAny, {
    kind: "html_page";
    route: string;
    viewport: {
        w: number;
        h: number;
    };
}, {
    kind: "html_page";
    route: string;
    viewport: {
        w: number;
        h: number;
    };
}>, z.ZodObject<{
    kind: z.ZodLiteral<"block">;
    blockId: z.ZodString;
    quote: z.ZodOptional<z.ZodString>;
    textOffset: z.ZodOptional<z.ZodNumber>;
    textRanges: z.ZodOptional<z.ZodArray<z.ZodObject<{
        blockId: z.ZodString;
        quote: z.ZodString;
        start: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        blockId: string;
        quote: string;
        start: number;
    }, {
        blockId: string;
        quote: string;
        start: number;
    }>, "many">>;
    diagram: z.ZodOptional<z.ZodDiscriminatedUnion<"kind", [z.ZodObject<{
        kind: z.ZodLiteral<"node">;
        id: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        kind: "node";
        id: string;
    }, {
        kind: "node";
        id: string;
    }>, z.ZodObject<{
        kind: z.ZodLiteral<"edge">;
        from: z.ZodString;
        to: z.ZodString;
        index: z.ZodNumber;
    }, "strip", z.ZodTypeAny, {
        kind: "edge";
        from: string;
        to: string;
        index: number;
    }, {
        kind: "edge";
        from: string;
        to: string;
        index: number;
    }>]>>;
    target: z.ZodOptional<z.ZodDiscriminatedUnion<"kind", [z.ZodObject<{
        kind: z.ZodLiteral<"mermaid">;
        elementId: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        kind: "mermaid";
        elementId: string;
    }, {
        kind: "mermaid";
        elementId: string;
    }>, z.ZodObject<{
        kind: z.ZodLiteral<"whiteboard">;
        artifactId: z.ZodString;
        frameId: z.ZodOptional<z.ZodString>;
        elementId: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        kind: "whiteboard";
        elementId: string;
        artifactId: string;
        frameId?: string | undefined;
    }, {
        kind: "whiteboard";
        elementId: string;
        artifactId: string;
        frameId?: string | undefined;
    }>]>>;
}, "strip", z.ZodTypeAny, {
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
}, {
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
}>, z.ZodObject<{
    kind: z.ZodLiteral<"whiteboard_node">;
    pageId: z.ZodString;
    elementId: z.ZodOptional<z.ZodString>;
    elements: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    revs: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodNumber>>;
    x: z.ZodOptional<z.ZodNumber>;
    y: z.ZodOptional<z.ZodNumber>;
    quote: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    kind: "whiteboard_node";
    pageId: string;
    quote?: string | undefined;
    x?: number | undefined;
    y?: number | undefined;
    elementId?: string | undefined;
    elements?: string[] | undefined;
    revs?: Record<string, number> | undefined;
}, {
    kind: "whiteboard_node";
    pageId: string;
    quote?: string | undefined;
    x?: number | undefined;
    y?: number | undefined;
    elementId?: string | undefined;
    elements?: string[] | undefined;
    revs?: Record<string, number> | undefined;
}>, z.ZodObject<{
    kind: z.ZodLiteral<"verify_item">;
    itemId: z.ZodString;
}, "strip", z.ZodTypeAny, {
    kind: "verify_item";
    itemId: string;
}, {
    kind: "verify_item";
    itemId: string;
}>]>;
export type CommentAnchor = z.infer<typeof CommentAnchorSchema>;
export declare const CommentMessageSchema: z.ZodObject<{
    id: z.ZodString;
    author: z.ZodEnum<["user", "agent"]>;
    body: z.ZodString;
    createdAt: z.ZodString;
}, "strip", z.ZodTypeAny, {
    id: string;
    author: "user" | "agent";
    body: string;
    createdAt: string;
}, {
    id: string;
    author: "user" | "agent";
    body: string;
    createdAt: string;
}>;
export type CommentMessage = z.infer<typeof CommentMessageSchema>;
export declare const CommentPinSchema: z.ZodObject<{
    id: z.ZodString;
    author: z.ZodEnum<["user", "agent"]>;
    anchor: z.ZodDiscriminatedUnion<"kind", [z.ZodObject<{
        kind: z.ZodLiteral<"slide_block">;
        slideId: z.ZodString;
        blockIds: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        xRatio: z.ZodOptional<z.ZodNumber>;
        yRatio: z.ZodOptional<z.ZodNumber>;
        quote: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        kind: "slide_block";
        slideId: string;
        blockIds: string[];
        quote?: string | undefined;
        xRatio?: number | undefined;
        yRatio?: number | undefined;
    }, {
        kind: "slide_block";
        slideId: string;
        quote?: string | undefined;
        blockIds?: string[] | undefined;
        xRatio?: number | undefined;
        yRatio?: number | undefined;
    }>, z.ZodObject<{
        kind: z.ZodLiteral<"element">;
        variantId: z.ZodString;
        selector: z.ZodString;
        reactComponent: z.ZodOptional<z.ZodString>;
        sourceLocation: z.ZodOptional<z.ZodObject<{
            file: z.ZodString;
            line: z.ZodOptional<z.ZodNumber>;
        }, "strip", z.ZodTypeAny, {
            file: string;
            line?: number | undefined;
        }, {
            file: string;
            line?: number | undefined;
        }>>;
        xRatio: z.ZodNumber;
        yRatio: z.ZodNumber;
        quote: z.ZodOptional<z.ZodString>;
        html: z.ZodOptional<z.ZodObject<{
            route: z.ZodString;
            viewport: z.ZodObject<{
                w: z.ZodNumber;
                h: z.ZodNumber;
            }, "strip", z.ZodTypeAny, {
                w: number;
                h: number;
            }, {
                w: number;
                h: number;
            }>;
            rect: z.ZodOptional<z.ZodObject<{
                x: z.ZodNumber;
                y: z.ZodNumber;
                w: z.ZodNumber;
                h: z.ZodNumber;
            }, "strip", z.ZodTypeAny, {
                w: number;
                h: number;
                x: number;
                y: number;
            }, {
                w: number;
                h: number;
                x: number;
                y: number;
            }>>;
            tag: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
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
        }, {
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
        }>>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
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
    }>, z.ZodObject<{
        kind: z.ZodLiteral<"html_page">;
        route: z.ZodString;
        viewport: z.ZodObject<{
            w: z.ZodNumber;
            h: z.ZodNumber;
        }, "strip", z.ZodTypeAny, {
            w: number;
            h: number;
        }, {
            w: number;
            h: number;
        }>;
    }, "strip", z.ZodTypeAny, {
        kind: "html_page";
        route: string;
        viewport: {
            w: number;
            h: number;
        };
    }, {
        kind: "html_page";
        route: string;
        viewport: {
            w: number;
            h: number;
        };
    }>, z.ZodObject<{
        kind: z.ZodLiteral<"block">;
        blockId: z.ZodString;
        quote: z.ZodOptional<z.ZodString>;
        textOffset: z.ZodOptional<z.ZodNumber>;
        textRanges: z.ZodOptional<z.ZodArray<z.ZodObject<{
            blockId: z.ZodString;
            quote: z.ZodString;
            start: z.ZodNumber;
        }, "strip", z.ZodTypeAny, {
            blockId: string;
            quote: string;
            start: number;
        }, {
            blockId: string;
            quote: string;
            start: number;
        }>, "many">>;
        diagram: z.ZodOptional<z.ZodDiscriminatedUnion<"kind", [z.ZodObject<{
            kind: z.ZodLiteral<"node">;
            id: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            kind: "node";
            id: string;
        }, {
            kind: "node";
            id: string;
        }>, z.ZodObject<{
            kind: z.ZodLiteral<"edge">;
            from: z.ZodString;
            to: z.ZodString;
            index: z.ZodNumber;
        }, "strip", z.ZodTypeAny, {
            kind: "edge";
            from: string;
            to: string;
            index: number;
        }, {
            kind: "edge";
            from: string;
            to: string;
            index: number;
        }>]>>;
        target: z.ZodOptional<z.ZodDiscriminatedUnion<"kind", [z.ZodObject<{
            kind: z.ZodLiteral<"mermaid">;
            elementId: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            kind: "mermaid";
            elementId: string;
        }, {
            kind: "mermaid";
            elementId: string;
        }>, z.ZodObject<{
            kind: z.ZodLiteral<"whiteboard">;
            artifactId: z.ZodString;
            frameId: z.ZodOptional<z.ZodString>;
            elementId: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            kind: "whiteboard";
            elementId: string;
            artifactId: string;
            frameId?: string | undefined;
        }, {
            kind: "whiteboard";
            elementId: string;
            artifactId: string;
            frameId?: string | undefined;
        }>]>>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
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
    }>, z.ZodObject<{
        kind: z.ZodLiteral<"whiteboard_node">;
        pageId: z.ZodString;
        elementId: z.ZodOptional<z.ZodString>;
        elements: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        revs: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodNumber>>;
        x: z.ZodOptional<z.ZodNumber>;
        y: z.ZodOptional<z.ZodNumber>;
        quote: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        kind: "whiteboard_node";
        pageId: string;
        quote?: string | undefined;
        x?: number | undefined;
        y?: number | undefined;
        elementId?: string | undefined;
        elements?: string[] | undefined;
        revs?: Record<string, number> | undefined;
    }, {
        kind: "whiteboard_node";
        pageId: string;
        quote?: string | undefined;
        x?: number | undefined;
        y?: number | undefined;
        elementId?: string | undefined;
        elements?: string[] | undefined;
        revs?: Record<string, number> | undefined;
    }>, z.ZodObject<{
        kind: z.ZodLiteral<"verify_item">;
        itemId: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        kind: "verify_item";
        itemId: string;
    }, {
        kind: "verify_item";
        itemId: string;
    }>]>;
    body: z.ZodString;
    status: z.ZodDefault<z.ZodEnum<["open", "resolved"]>>;
    waitingOn: z.ZodDefault<z.ZodEnum<["agent", "human"]>>;
    unreadByAgent: z.ZodDefault<z.ZodBoolean>;
    orphan: z.ZodDefault<z.ZodBoolean>;
    createdAt: z.ZodString;
    updatedAt: z.ZodString;
    replies: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        author: z.ZodEnum<["user", "agent"]>;
        body: z.ZodString;
        createdAt: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        id: string;
        author: "user" | "agent";
        body: string;
        createdAt: string;
    }, {
        id: string;
        author: "user" | "agent";
        body: string;
        createdAt: string;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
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
}, {
    id: string;
    author: "user" | "agent";
    body: string;
    createdAt: string;
    anchor: {
        kind: "slide_block";
        slideId: string;
        quote?: string | undefined;
        blockIds?: string[] | undefined;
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
    updatedAt: string;
    status?: "open" | "resolved" | undefined;
    waitingOn?: "agent" | "human" | undefined;
    unreadByAgent?: boolean | undefined;
    orphan?: boolean | undefined;
    replies?: {
        id: string;
        author: "user" | "agent";
        body: string;
        createdAt: string;
    }[] | undefined;
}>;
export type CommentPin = z.infer<typeof CommentPinSchema>;
export declare const HumanChangeEntrySchema: z.ZodObject<{
    seq: z.ZodNumber;
    targetType: z.ZodEnum<["slide", "slide_block", "slide_order", "doc_block", "whiteboard_scene", "artboard_tweak", "html_tweak"]>;
    targetId: z.ZodString;
    field: z.ZodString;
    previousValue: z.ZodOptional<z.ZodUnknown>;
    currentValue: z.ZodOptional<z.ZodUnknown>;
    editedAt: z.ZodString;
}, "strip", z.ZodTypeAny, {
    seq: number;
    targetType: "slide_block" | "slide" | "slide_order" | "doc_block" | "whiteboard_scene" | "artboard_tweak" | "html_tweak";
    targetId: string;
    field: string;
    editedAt: string;
    previousValue?: unknown;
    currentValue?: unknown;
}, {
    seq: number;
    targetType: "slide_block" | "slide" | "slide_order" | "doc_block" | "whiteboard_scene" | "artboard_tweak" | "html_tweak";
    targetId: string;
    field: string;
    editedAt: string;
    previousValue?: unknown;
    currentValue?: unknown;
}>;
export type HumanChangeEntry = z.infer<typeof HumanChangeEntrySchema>;
export declare const DiagnosticItemSchema: z.ZodObject<{
    code: z.ZodString;
    severity: z.ZodEnum<["error", "warning"]>;
    source: z.ZodEnum<["static", "browser"]>;
    location: z.ZodOptional<z.ZodString>;
    message: z.ZodString;
}, "strip", z.ZodTypeAny, {
    code: string;
    message: string;
    severity: "error" | "warning";
    source: "static" | "browser";
    location?: string | undefined;
}, {
    code: string;
    message: string;
    severity: "error" | "warning";
    source: "static" | "browser";
    location?: string | undefined;
}>;
export type DiagnosticItem = z.infer<typeof DiagnosticItemSchema>;
export declare const ArtifactDiagnosticsSchema: z.ZodObject<{
    staticIssues: z.ZodDefault<z.ZodArray<z.ZodObject<{
        code: z.ZodString;
        severity: z.ZodEnum<["error", "warning"]>;
        source: z.ZodEnum<["static", "browser"]>;
        location: z.ZodOptional<z.ZodString>;
        message: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        code: string;
        message: string;
        severity: "error" | "warning";
        source: "static" | "browser";
        location?: string | undefined;
    }, {
        code: string;
        message: string;
        severity: "error" | "warning";
        source: "static" | "browser";
        location?: string | undefined;
    }>, "many">>;
    runtimeIssues: z.ZodDefault<z.ZodArray<z.ZodObject<{
        code: z.ZodString;
        severity: z.ZodEnum<["error", "warning"]>;
        source: z.ZodEnum<["static", "browser"]>;
        location: z.ZodOptional<z.ZodString>;
        message: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        code: string;
        message: string;
        severity: "error" | "warning";
        source: "static" | "browser";
        location?: string | undefined;
    }, {
        code: string;
        message: string;
        severity: "error" | "warning";
        source: "static" | "browser";
        location?: string | undefined;
    }>, "many">>;
    browserCheckedRev: z.ZodDefault<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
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
}, {
    staticIssues?: {
        code: string;
        message: string;
        severity: "error" | "warning";
        source: "static" | "browser";
        location?: string | undefined;
    }[] | undefined;
    runtimeIssues?: {
        code: string;
        message: string;
        severity: "error" | "warning";
        source: "static" | "browser";
        location?: string | undefined;
    }[] | undefined;
    browserCheckedRev?: number | undefined;
}>;
export type ArtifactDiagnostics = z.infer<typeof ArtifactDiagnosticsSchema>;
export declare const ThemeColorRefSchema: z.ZodUnion<[z.ZodEnum<["paper", "surface", "ink", "muted", "faint", "accent", "info"]>, z.ZodString]>;
export declare const SlideBlockStyleSchema: z.ZodObject<{
    x: z.ZodOptional<z.ZodNumber>;
    y: z.ZodOptional<z.ZodNumber>;
    w: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodLiteral<"fill">]>>;
    h: z.ZodOptional<z.ZodNumber>;
    fit: z.ZodOptional<z.ZodEnum<["clip", "shrink"]>>;
    size: z.ZodOptional<z.ZodNumber>;
    weight: z.ZodOptional<z.ZodNumber>;
    font: z.ZodOptional<z.ZodString>;
    leading: z.ZodOptional<z.ZodNumber>;
    tracking: z.ZodOptional<z.ZodNumber>;
    align: z.ZodOptional<z.ZodEnum<["left", "center", "right", "justify"]>>;
    color: z.ZodOptional<z.ZodUnion<[z.ZodEnum<["paper", "surface", "ink", "muted", "faint", "accent", "info"]>, z.ZodString]>>;
    pad: z.ZodOptional<z.ZodNumber>;
    fill: z.ZodOptional<z.ZodUnion<[z.ZodEnum<["paper", "surface", "ink", "muted", "faint", "accent", "info"]>, z.ZodString]>>;
    opacity: z.ZodOptional<z.ZodNumber>;
    radius: z.ZodOptional<z.ZodNumber>;
    border: z.ZodOptional<z.ZodEnum<["solid", "dashed", "dotted"]>>;
    shadow: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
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
}, {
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
}>;
export type SlideBlockStyle = z.infer<typeof SlideBlockStyleSchema>;
export declare const SlideBlockSchema: z.ZodObject<{
    blockId: z.ZodString;
    type: z.ZodEnum<["title", "subtitle", "label", "bullets", "text", "code", "magic_move", "callout", "metric", "quote", "mermaid", "math", "image", "html_embed", "artifact_embed"]>;
    content: z.ZodString;
    items: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    codeLang: z.ZodOptional<z.ZodString>;
    codeHighlightLines: z.ZodOptional<z.ZodString>;
    codeDiff: z.ZodOptional<z.ZodBoolean>;
    magicSteps: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    embedTarget: z.ZodOptional<z.ZodObject<{
        kind: z.ZodOptional<z.ZodString>;
        artifactId: z.ZodString;
        frame: z.ZodOptional<z.ZodString>;
        subId: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        artifactId: string;
        kind?: string | undefined;
        frame?: string | undefined;
        subId?: string | undefined;
    }, {
        artifactId: string;
        kind?: string | undefined;
        frame?: string | undefined;
        subId?: string | undefined;
    }>>;
    step: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodLiteral<"with">]>>;
    steps: z.ZodOptional<z.ZodBoolean>;
    morphKey: z.ZodOptional<z.ZodString>;
    slot: z.ZodDefault<z.ZodEnum<["header", "main", "left", "right", "footer"]>>;
    style: z.ZodOptional<z.ZodObject<{
        x: z.ZodOptional<z.ZodNumber>;
        y: z.ZodOptional<z.ZodNumber>;
        w: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodLiteral<"fill">]>>;
        h: z.ZodOptional<z.ZodNumber>;
        fit: z.ZodOptional<z.ZodEnum<["clip", "shrink"]>>;
        size: z.ZodOptional<z.ZodNumber>;
        weight: z.ZodOptional<z.ZodNumber>;
        font: z.ZodOptional<z.ZodString>;
        leading: z.ZodOptional<z.ZodNumber>;
        tracking: z.ZodOptional<z.ZodNumber>;
        align: z.ZodOptional<z.ZodEnum<["left", "center", "right", "justify"]>>;
        color: z.ZodOptional<z.ZodUnion<[z.ZodEnum<["paper", "surface", "ink", "muted", "faint", "accent", "info"]>, z.ZodString]>>;
        pad: z.ZodOptional<z.ZodNumber>;
        fill: z.ZodOptional<z.ZodUnion<[z.ZodEnum<["paper", "surface", "ink", "muted", "faint", "accent", "info"]>, z.ZodString]>>;
        opacity: z.ZodOptional<z.ZodNumber>;
        radius: z.ZodOptional<z.ZodNumber>;
        border: z.ZodOptional<z.ZodEnum<["solid", "dashed", "dotted"]>>;
        shadow: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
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
    }>>;
}, "strip", z.ZodTypeAny, {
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
}, {
    type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
    blockId: string;
    content: string;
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
    slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
}>;
export type SlideBlock = z.infer<typeof SlideBlockSchema>;
export declare const SlideLayoutSchema: z.ZodEnum<["cover", "section", "statement", "two_column", "image", "quote", "fact", "code", "metrics_grid", "end", "blank"]>;
export declare const SlideTransitionSchema: z.ZodEnum<["view", "fade", "slide-left", "slide-up", "none"]>;
export declare const SlideSchema: z.ZodObject<{
    slideId: z.ZodString;
    sourceFile: z.ZodOptional<z.ZodString>;
    layout: z.ZodEnum<["cover", "section", "statement", "two_column", "image", "quote", "fact", "code", "metrics_grid", "end", "blank"]>;
    title: z.ZodOptional<z.ZodString>;
    groupId: z.ZodOptional<z.ZodString>;
    free: z.ZodDefault<z.ZodBoolean>;
    hidden: z.ZodDefault<z.ZodBoolean>;
    zoom: z.ZodOptional<z.ZodNumber>;
    transition: z.ZodOptional<z.ZodEnum<["view", "fade", "slide-left", "slide-up", "none"]>>;
    notes: z.ZodDefault<z.ZodString>;
    blocks: z.ZodArray<z.ZodObject<{
        blockId: z.ZodString;
        type: z.ZodEnum<["title", "subtitle", "label", "bullets", "text", "code", "magic_move", "callout", "metric", "quote", "mermaid", "math", "image", "html_embed", "artifact_embed"]>;
        content: z.ZodString;
        items: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        codeLang: z.ZodOptional<z.ZodString>;
        codeHighlightLines: z.ZodOptional<z.ZodString>;
        codeDiff: z.ZodOptional<z.ZodBoolean>;
        magicSteps: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        embedTarget: z.ZodOptional<z.ZodObject<{
            kind: z.ZodOptional<z.ZodString>;
            artifactId: z.ZodString;
            frame: z.ZodOptional<z.ZodString>;
            subId: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            artifactId: string;
            kind?: string | undefined;
            frame?: string | undefined;
            subId?: string | undefined;
        }, {
            artifactId: string;
            kind?: string | undefined;
            frame?: string | undefined;
            subId?: string | undefined;
        }>>;
        step: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodLiteral<"with">]>>;
        steps: z.ZodOptional<z.ZodBoolean>;
        morphKey: z.ZodOptional<z.ZodString>;
        slot: z.ZodDefault<z.ZodEnum<["header", "main", "left", "right", "footer"]>>;
        style: z.ZodOptional<z.ZodObject<{
            x: z.ZodOptional<z.ZodNumber>;
            y: z.ZodOptional<z.ZodNumber>;
            w: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodLiteral<"fill">]>>;
            h: z.ZodOptional<z.ZodNumber>;
            fit: z.ZodOptional<z.ZodEnum<["clip", "shrink"]>>;
            size: z.ZodOptional<z.ZodNumber>;
            weight: z.ZodOptional<z.ZodNumber>;
            font: z.ZodOptional<z.ZodString>;
            leading: z.ZodOptional<z.ZodNumber>;
            tracking: z.ZodOptional<z.ZodNumber>;
            align: z.ZodOptional<z.ZodEnum<["left", "center", "right", "justify"]>>;
            color: z.ZodOptional<z.ZodUnion<[z.ZodEnum<["paper", "surface", "ink", "muted", "faint", "accent", "info"]>, z.ZodString]>>;
            pad: z.ZodOptional<z.ZodNumber>;
            fill: z.ZodOptional<z.ZodUnion<[z.ZodEnum<["paper", "surface", "ink", "muted", "faint", "accent", "info"]>, z.ZodString]>>;
            opacity: z.ZodOptional<z.ZodNumber>;
            radius: z.ZodOptional<z.ZodNumber>;
            border: z.ZodOptional<z.ZodEnum<["solid", "dashed", "dotted"]>>;
            shadow: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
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
        }, {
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
        }>>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
        type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
        blockId: string;
        content: string;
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
        slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
    }>, "many">;
}, "strip", z.ZodTypeAny, {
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
}, {
    slideId: string;
    layout: "code" | "quote" | "image" | "cover" | "section" | "statement" | "two_column" | "fact" | "metrics_grid" | "end" | "blank";
    blocks: {
        type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
        blockId: string;
        content: string;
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
        slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
    free?: boolean | undefined;
    hidden?: boolean | undefined;
    zoom?: number | undefined;
    transition?: "view" | "fade" | "slide-left" | "slide-up" | "none" | undefined;
    notes?: string | undefined;
}>;
export type Slide = z.infer<typeof SlideSchema>;
export declare const SlideGroupSchema: z.ZodObject<{
    id: z.ZodString;
    title: z.ZodString;
}, "strip", z.ZodTypeAny, {
    id: string;
    title: string;
}, {
    id: string;
    title: string;
}>;
export type SlideGroup = z.infer<typeof SlideGroupSchema>;
export declare const SlidesPayloadSchema: z.ZodObject<{
    kind: z.ZodLiteral<"slides">;
    pptMaster: z.ZodOptional<z.ZodObject<{
        projectDir: z.ZodString;
        templateId: z.ZodOptional<z.ZodEnum<["clean-white", "business-blue", "dark-tech"]>>;
        assetBase: z.ZodString;
        snapshot: z.ZodString;
        exportReady: z.ZodBoolean;
        nativeChartsAndTables: z.ZodDefault<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
        projectDir: string;
        assetBase: string;
        snapshot: string;
        exportReady: boolean;
        nativeChartsAndTables: boolean;
        templateId?: "clean-white" | "business-blue" | "dark-tech" | undefined;
    }, {
        projectDir: string;
        assetBase: string;
        snapshot: string;
        exportReady: boolean;
        templateId?: "clean-white" | "business-blue" | "dark-tech" | undefined;
        nativeChartsAndTables?: boolean | undefined;
    }>>;
    xml: z.ZodOptional<z.ZodString>;
    aspectRatio: z.ZodDefault<z.ZodEnum<["16:9", "4:3"]>>;
    themePreset: z.ZodDefault<z.ZodEnum<["paper", "mono"]>>;
    theme: z.ZodDefault<z.ZodEnum<["auto", "light", "dark"]>>;
    accentColor: z.ZodDefault<z.ZodString>;
    defaultTransition: z.ZodDefault<z.ZodEnum<["view", "fade", "slide-left", "slide-up", "none"]>>;
    groups: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        title: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        id: string;
        title: string;
    }, {
        id: string;
        title: string;
    }>, "many">>;
    slides: z.ZodDefault<z.ZodArray<z.ZodObject<{
        slideId: z.ZodString;
        sourceFile: z.ZodOptional<z.ZodString>;
        layout: z.ZodEnum<["cover", "section", "statement", "two_column", "image", "quote", "fact", "code", "metrics_grid", "end", "blank"]>;
        title: z.ZodOptional<z.ZodString>;
        groupId: z.ZodOptional<z.ZodString>;
        free: z.ZodDefault<z.ZodBoolean>;
        hidden: z.ZodDefault<z.ZodBoolean>;
        zoom: z.ZodOptional<z.ZodNumber>;
        transition: z.ZodOptional<z.ZodEnum<["view", "fade", "slide-left", "slide-up", "none"]>>;
        notes: z.ZodDefault<z.ZodString>;
        blocks: z.ZodArray<z.ZodObject<{
            blockId: z.ZodString;
            type: z.ZodEnum<["title", "subtitle", "label", "bullets", "text", "code", "magic_move", "callout", "metric", "quote", "mermaid", "math", "image", "html_embed", "artifact_embed"]>;
            content: z.ZodString;
            items: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
            codeLang: z.ZodOptional<z.ZodString>;
            codeHighlightLines: z.ZodOptional<z.ZodString>;
            codeDiff: z.ZodOptional<z.ZodBoolean>;
            magicSteps: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
            embedTarget: z.ZodOptional<z.ZodObject<{
                kind: z.ZodOptional<z.ZodString>;
                artifactId: z.ZodString;
                frame: z.ZodOptional<z.ZodString>;
                subId: z.ZodOptional<z.ZodString>;
            }, "strip", z.ZodTypeAny, {
                artifactId: string;
                kind?: string | undefined;
                frame?: string | undefined;
                subId?: string | undefined;
            }, {
                artifactId: string;
                kind?: string | undefined;
                frame?: string | undefined;
                subId?: string | undefined;
            }>>;
            step: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodLiteral<"with">]>>;
            steps: z.ZodOptional<z.ZodBoolean>;
            morphKey: z.ZodOptional<z.ZodString>;
            slot: z.ZodDefault<z.ZodEnum<["header", "main", "left", "right", "footer"]>>;
            style: z.ZodOptional<z.ZodObject<{
                x: z.ZodOptional<z.ZodNumber>;
                y: z.ZodOptional<z.ZodNumber>;
                w: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodLiteral<"fill">]>>;
                h: z.ZodOptional<z.ZodNumber>;
                fit: z.ZodOptional<z.ZodEnum<["clip", "shrink"]>>;
                size: z.ZodOptional<z.ZodNumber>;
                weight: z.ZodOptional<z.ZodNumber>;
                font: z.ZodOptional<z.ZodString>;
                leading: z.ZodOptional<z.ZodNumber>;
                tracking: z.ZodOptional<z.ZodNumber>;
                align: z.ZodOptional<z.ZodEnum<["left", "center", "right", "justify"]>>;
                color: z.ZodOptional<z.ZodUnion<[z.ZodEnum<["paper", "surface", "ink", "muted", "faint", "accent", "info"]>, z.ZodString]>>;
                pad: z.ZodOptional<z.ZodNumber>;
                fill: z.ZodOptional<z.ZodUnion<[z.ZodEnum<["paper", "surface", "ink", "muted", "faint", "accent", "info"]>, z.ZodString]>>;
                opacity: z.ZodOptional<z.ZodNumber>;
                radius: z.ZodOptional<z.ZodNumber>;
                border: z.ZodOptional<z.ZodEnum<["solid", "dashed", "dotted"]>>;
                shadow: z.ZodOptional<z.ZodString>;
            }, "strip", z.ZodTypeAny, {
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
            }, {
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
            }>>;
        }, "strip", z.ZodTypeAny, {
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
        }, {
            type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
            blockId: string;
            content: string;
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
            slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
        }>, "many">;
    }, "strip", z.ZodTypeAny, {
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
    }, {
        slideId: string;
        layout: "code" | "quote" | "image" | "cover" | "section" | "statement" | "two_column" | "fact" | "metrics_grid" | "end" | "blank";
        blocks: {
            type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
            blockId: string;
            content: string;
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
            slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
        free?: boolean | undefined;
        hidden?: boolean | undefined;
        zoom?: number | undefined;
        transition?: "view" | "fade" | "slide-left" | "slide-up" | "none" | undefined;
        notes?: string | undefined;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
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
}, {
    kind: "slides";
    slides?: {
        slideId: string;
        layout: "code" | "quote" | "image" | "cover" | "section" | "statement" | "two_column" | "fact" | "metrics_grid" | "end" | "blank";
        blocks: {
            type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
            blockId: string;
            content: string;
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
            slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
        free?: boolean | undefined;
        hidden?: boolean | undefined;
        zoom?: number | undefined;
        transition?: "view" | "fade" | "slide-left" | "slide-up" | "none" | undefined;
        notes?: string | undefined;
    }[] | undefined;
    pptMaster?: {
        projectDir: string;
        assetBase: string;
        snapshot: string;
        exportReady: boolean;
        templateId?: "clean-white" | "business-blue" | "dark-tech" | undefined;
        nativeChartsAndTables?: boolean | undefined;
    } | undefined;
    xml?: string | undefined;
    aspectRatio?: "16:9" | "4:3" | undefined;
    themePreset?: "paper" | "mono" | undefined;
    theme?: "auto" | "light" | "dark" | undefined;
    accentColor?: string | undefined;
    defaultTransition?: "view" | "fade" | "slide-left" | "slide-up" | "none" | undefined;
    groups?: {
        id: string;
        title: string;
    }[] | undefined;
}>;
export type SlidesPayload = z.infer<typeof SlidesPayloadSchema>;
export declare const ArtboardVariantSchema: z.ZodObject<{
    id: z.ZodString;
    title: z.ZodString;
    summary: z.ZodOptional<z.ZodString>;
    page: z.ZodOptional<z.ZodString>;
    recommended: z.ZodDefault<z.ZodBoolean>;
    deviceFrame: z.ZodDefault<z.ZodEnum<["desktop", "phone", "tablet", "component"]>>;
    w: z.ZodDefault<z.ZodNumber>;
    h: z.ZodDefault<z.ZodNumber>;
    x: z.ZodOptional<z.ZodNumber>;
    y: z.ZodOptional<z.ZodNumber>;
    html: z.ZodString;
    props: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, "strip", z.ZodTypeAny, {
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
}, {
    html: string;
    id: string;
    title: string;
    w?: number | undefined;
    h?: number | undefined;
    x?: number | undefined;
    y?: number | undefined;
    summary?: string | undefined;
    page?: string | undefined;
    recommended?: boolean | undefined;
    deviceFrame?: "desktop" | "phone" | "tablet" | "component" | undefined;
    props?: Record<string, unknown> | undefined;
}>;
export type ArtboardVariant = z.infer<typeof ArtboardVariantSchema>;
export declare const ArtboardGroupSchema: z.ZodObject<{
    id: z.ZodString;
    title: z.ZodString;
    mode: z.ZodDefault<z.ZodEnum<["organize", "choose", "verify"]>>;
    variantIds: z.ZodArray<z.ZodString, "many">;
    recommendedVariantId: z.ZodOptional<z.ZodString>;
    selectedVariantId: z.ZodOptional<z.ZodString>;
    verdict: z.ZodOptional<z.ZodEnum<["pending", "pass", "reject"]>>;
    from: z.ZodOptional<z.ZodString>;
    capturedAt: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    id: string;
    title: string;
    mode: "verify" | "organize" | "choose";
    variantIds: string[];
    from?: string | undefined;
    recommendedVariantId?: string | undefined;
    selectedVariantId?: string | undefined;
    verdict?: "pending" | "pass" | "reject" | undefined;
    capturedAt?: string | undefined;
}, {
    id: string;
    title: string;
    variantIds: string[];
    from?: string | undefined;
    mode?: "verify" | "organize" | "choose" | undefined;
    recommendedVariantId?: string | undefined;
    selectedVariantId?: string | undefined;
    verdict?: "pending" | "pass" | "reject" | undefined;
    capturedAt?: string | undefined;
}>;
export type ArtboardGroup = z.infer<typeof ArtboardGroupSchema>;
export declare const ArtboardFlowEdgeSchema: z.ZodObject<{
    id: z.ZodString;
    from: z.ZodString;
    to: z.ZodString;
    label: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    id: string;
    from: string;
    to: string;
    label?: string | undefined;
}, {
    id: string;
    from: string;
    to: string;
    label?: string | undefined;
}>;
export declare const ArtboardFlowConditionSchema: z.ZodObject<{
    id: z.ZodString;
    text: z.ZodString;
    x: z.ZodOptional<z.ZodNumber>;
    y: z.ZodOptional<z.ZodNumber>;
}, "strip", z.ZodTypeAny, {
    id: string;
    text: string;
    x?: number | undefined;
    y?: number | undefined;
}, {
    id: string;
    text: string;
    x?: number | undefined;
    y?: number | undefined;
}>;
export declare const InspectorTweakSchema: z.ZodObject<{
    variantId: z.ZodString;
    selector: z.ZodString;
    property: z.ZodString;
    fromValue: z.ZodString;
    toValue: z.ZodString;
}, "strip", z.ZodTypeAny, {
    variantId: string;
    selector: string;
    property: string;
    fromValue: string;
    toValue: string;
}, {
    variantId: string;
    selector: string;
    property: string;
    fromValue: string;
    toValue: string;
}>;
export type InspectorTweak = z.infer<typeof InspectorTweakSchema>;
export declare const ArtboardPageSchema: z.ZodObject<{
    id: z.ZodString;
    name: z.ZodString;
}, "strip", z.ZodTypeAny, {
    id: string;
    name: string;
}, {
    id: string;
    name: string;
}>;
export declare const ArtboardNoteSchema: z.ZodObject<{
    id: z.ZodString;
    kind: z.ZodDefault<z.ZodEnum<["title", "sticky", "condition"]>>;
    page: z.ZodOptional<z.ZodString>;
    x: z.ZodOptional<z.ZodNumber>;
    y: z.ZodOptional<z.ZodNumber>;
    text: z.ZodString;
    description: z.ZodOptional<z.ZodString>;
    color: z.ZodOptional<z.ZodString>;
    beside: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    kind: "title" | "sticky" | "condition";
    id: string;
    text: string;
    x?: number | undefined;
    y?: number | undefined;
    color?: string | undefined;
    page?: string | undefined;
    description?: string | undefined;
    beside?: string | undefined;
}, {
    id: string;
    text: string;
    kind?: "title" | "sticky" | "condition" | undefined;
    x?: number | undefined;
    y?: number | undefined;
    color?: string | undefined;
    page?: string | undefined;
    description?: string | undefined;
    beside?: string | undefined;
}>;
export declare const ArtboardPayloadSchema: z.ZodObject<{
    kind: z.ZodLiteral<"artboard">;
    prompt: z.ZodDefault<z.ZodString>;
    roundStatus: z.ZodDefault<z.ZodEnum<["draft", "submitted"]>>;
    sharedTokensCss: z.ZodOptional<z.ZodString>;
    activePage: z.ZodOptional<z.ZodString>;
    pages: z.ZodOptional<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        id: string;
        name: string;
    }, {
        id: string;
        name: string;
    }>, "many">>;
    notes: z.ZodOptional<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodDefault<z.ZodEnum<["title", "sticky", "condition"]>>;
        page: z.ZodOptional<z.ZodString>;
        x: z.ZodOptional<z.ZodNumber>;
        y: z.ZodOptional<z.ZodNumber>;
        text: z.ZodString;
        description: z.ZodOptional<z.ZodString>;
        color: z.ZodOptional<z.ZodString>;
        beside: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        kind: "title" | "sticky" | "condition";
        id: string;
        text: string;
        x?: number | undefined;
        y?: number | undefined;
        color?: string | undefined;
        page?: string | undefined;
        description?: string | undefined;
        beside?: string | undefined;
    }, {
        id: string;
        text: string;
        kind?: "title" | "sticky" | "condition" | undefined;
        x?: number | undefined;
        y?: number | undefined;
        color?: string | undefined;
        page?: string | undefined;
        description?: string | undefined;
        beside?: string | undefined;
    }>, "many">>;
    selectedVariantId: z.ZodOptional<z.ZodString>;
    variants: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        title: z.ZodString;
        summary: z.ZodOptional<z.ZodString>;
        page: z.ZodOptional<z.ZodString>;
        recommended: z.ZodDefault<z.ZodBoolean>;
        deviceFrame: z.ZodDefault<z.ZodEnum<["desktop", "phone", "tablet", "component"]>>;
        w: z.ZodDefault<z.ZodNumber>;
        h: z.ZodDefault<z.ZodNumber>;
        x: z.ZodOptional<z.ZodNumber>;
        y: z.ZodOptional<z.ZodNumber>;
        html: z.ZodString;
        props: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
        html: string;
        id: string;
        title: string;
        w?: number | undefined;
        h?: number | undefined;
        x?: number | undefined;
        y?: number | undefined;
        summary?: string | undefined;
        page?: string | undefined;
        recommended?: boolean | undefined;
        deviceFrame?: "desktop" | "phone" | "tablet" | "component" | undefined;
        props?: Record<string, unknown> | undefined;
    }>, "many">;
    groups: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        title: z.ZodString;
        mode: z.ZodDefault<z.ZodEnum<["organize", "choose", "verify"]>>;
        variantIds: z.ZodArray<z.ZodString, "many">;
        recommendedVariantId: z.ZodOptional<z.ZodString>;
        selectedVariantId: z.ZodOptional<z.ZodString>;
        verdict: z.ZodOptional<z.ZodEnum<["pending", "pass", "reject"]>>;
        from: z.ZodOptional<z.ZodString>;
        capturedAt: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        id: string;
        title: string;
        mode: "verify" | "organize" | "choose";
        variantIds: string[];
        from?: string | undefined;
        recommendedVariantId?: string | undefined;
        selectedVariantId?: string | undefined;
        verdict?: "pending" | "pass" | "reject" | undefined;
        capturedAt?: string | undefined;
    }, {
        id: string;
        title: string;
        variantIds: string[];
        from?: string | undefined;
        mode?: "verify" | "organize" | "choose" | undefined;
        recommendedVariantId?: string | undefined;
        selectedVariantId?: string | undefined;
        verdict?: "pending" | "pass" | "reject" | undefined;
        capturedAt?: string | undefined;
    }>, "many">>;
    edges: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        from: z.ZodString;
        to: z.ZodString;
        label: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        id: string;
        from: string;
        to: string;
        label?: string | undefined;
    }, {
        id: string;
        from: string;
        to: string;
        label?: string | undefined;
    }>, "many">>;
    conditions: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        text: z.ZodString;
        x: z.ZodOptional<z.ZodNumber>;
        y: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        id: string;
        text: string;
        x?: number | undefined;
        y?: number | undefined;
    }, {
        id: string;
        text: string;
        x?: number | undefined;
        y?: number | undefined;
    }>, "many">>;
    inspectorTweaks: z.ZodDefault<z.ZodArray<z.ZodObject<{
        variantId: z.ZodString;
        selector: z.ZodString;
        property: z.ZodString;
        fromValue: z.ZodString;
        toValue: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        variantId: string;
        selector: string;
        property: string;
        fromValue: string;
        toValue: string;
    }, {
        variantId: string;
        selector: string;
        property: string;
        fromValue: string;
        toValue: string;
    }>, "many">>;
    removedElements: z.ZodDefault<z.ZodArray<z.ZodObject<{
        variantId: z.ZodString;
        selector: z.ZodString;
        text: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        variantId: string;
        selector: string;
        text?: string | undefined;
    }, {
        variantId: string;
        selector: string;
        text?: string | undefined;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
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
}, {
    kind: "artboard";
    variants: {
        html: string;
        id: string;
        title: string;
        w?: number | undefined;
        h?: number | undefined;
        x?: number | undefined;
        y?: number | undefined;
        summary?: string | undefined;
        page?: string | undefined;
        recommended?: boolean | undefined;
        deviceFrame?: "desktop" | "phone" | "tablet" | "component" | undefined;
        props?: Record<string, unknown> | undefined;
    }[];
    notes?: {
        id: string;
        text: string;
        kind?: "title" | "sticky" | "condition" | undefined;
        x?: number | undefined;
        y?: number | undefined;
        color?: string | undefined;
        page?: string | undefined;
        description?: string | undefined;
        beside?: string | undefined;
    }[] | undefined;
    groups?: {
        id: string;
        title: string;
        variantIds: string[];
        from?: string | undefined;
        mode?: "verify" | "organize" | "choose" | undefined;
        recommendedVariantId?: string | undefined;
        selectedVariantId?: string | undefined;
        verdict?: "pending" | "pass" | "reject" | undefined;
        capturedAt?: string | undefined;
    }[] | undefined;
    selectedVariantId?: string | undefined;
    prompt?: string | undefined;
    roundStatus?: "draft" | "submitted" | undefined;
    sharedTokensCss?: string | undefined;
    activePage?: string | undefined;
    pages?: {
        id: string;
        name: string;
    }[] | undefined;
    edges?: {
        id: string;
        from: string;
        to: string;
        label?: string | undefined;
    }[] | undefined;
    conditions?: {
        id: string;
        text: string;
        x?: number | undefined;
        y?: number | undefined;
    }[] | undefined;
    inspectorTweaks?: {
        variantId: string;
        selector: string;
        property: string;
        fromValue: string;
        toValue: string;
    }[] | undefined;
    removedElements?: {
        variantId: string;
        selector: string;
        text?: string | undefined;
    }[] | undefined;
}>;
export type ArtboardPayload = z.infer<typeof ArtboardPayloadSchema>;
export declare const TweakControlDefSchema: z.ZodDiscriminatedUnion<"type", [z.ZodObject<{
    type: z.ZodLiteral<"color">;
    default: z.ZodString;
    label: z.ZodOptional<z.ZodString>;
    section: z.ZodOptional<z.ZodString>;
    options: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
}, "strip", z.ZodTypeAny, {
    type: "color";
    default: string;
    options?: string[] | undefined;
    label?: string | undefined;
    section?: string | undefined;
}, {
    type: "color";
    default: string;
    options?: string[] | undefined;
    label?: string | undefined;
    section?: string | undefined;
}>, z.ZodObject<{
    type: z.ZodLiteral<"range">;
    default: z.ZodNumber;
    min: z.ZodNumber;
    max: z.ZodNumber;
    step: z.ZodDefault<z.ZodNumber>;
    label: z.ZodOptional<z.ZodString>;
    section: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    type: "range";
    min: number;
    max: number;
    step: number;
    default: number;
    label?: string | undefined;
    section?: string | undefined;
}, {
    type: "range";
    min: number;
    max: number;
    default: number;
    step?: number | undefined;
    label?: string | undefined;
    section?: string | undefined;
}>, z.ZodObject<{
    type: z.ZodLiteral<"number">;
    default: z.ZodNumber;
    min: z.ZodOptional<z.ZodNumber>;
    max: z.ZodOptional<z.ZodNumber>;
    step: z.ZodOptional<z.ZodNumber>;
    label: z.ZodOptional<z.ZodString>;
    section: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    type: "number";
    default: number;
    min?: number | undefined;
    max?: number | undefined;
    step?: number | undefined;
    label?: string | undefined;
    section?: string | undefined;
}, {
    type: "number";
    default: number;
    min?: number | undefined;
    max?: number | undefined;
    step?: number | undefined;
    label?: string | undefined;
    section?: string | undefined;
}>, z.ZodObject<{
    type: z.ZodLiteral<"boolean">;
    default: z.ZodBoolean;
    label: z.ZodOptional<z.ZodString>;
    section: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    type: "boolean";
    default: boolean;
    label?: string | undefined;
    section?: string | undefined;
}, {
    type: "boolean";
    default: boolean;
    label?: string | undefined;
    section?: string | undefined;
}>, z.ZodObject<{
    type: z.ZodLiteral<"enum">;
    default: z.ZodString;
    options: z.ZodArray<z.ZodUnion<[z.ZodString, z.ZodObject<{
        value: z.ZodString;
        label: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        value: string;
        label: string;
    }, {
        value: string;
        label: string;
    }>]>, "many">;
    label: z.ZodOptional<z.ZodString>;
    section: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    options: (string | {
        value: string;
        label: string;
    })[];
    type: "enum";
    default: string;
    label?: string | undefined;
    section?: string | undefined;
}, {
    options: (string | {
        value: string;
        label: string;
    })[];
    type: "enum";
    default: string;
    label?: string | undefined;
    section?: string | undefined;
}>, z.ZodObject<{
    type: z.ZodLiteral<"text">;
    default: z.ZodString;
    label: z.ZodOptional<z.ZodString>;
    section: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    type: "text";
    default: string;
    label?: string | undefined;
    section?: string | undefined;
}, {
    type: "text";
    default: string;
    label?: string | undefined;
    section?: string | undefined;
}>]>;
export type TweakControlDef = z.infer<typeof TweakControlDefSchema>;
export declare const HtmlBenchPayloadSchema: z.ZodObject<{
    kind: z.ZodLiteral<"html">;
    html: z.ZodString;
    controlState: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodUnion<[z.ZodString, z.ZodNumber, z.ZodBoolean]>>>;
    tweakSchema: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodDiscriminatedUnion<"type", [z.ZodObject<{
        type: z.ZodLiteral<"color">;
        default: z.ZodString;
        label: z.ZodOptional<z.ZodString>;
        section: z.ZodOptional<z.ZodString>;
        options: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    }, "strip", z.ZodTypeAny, {
        type: "color";
        default: string;
        options?: string[] | undefined;
        label?: string | undefined;
        section?: string | undefined;
    }, {
        type: "color";
        default: string;
        options?: string[] | undefined;
        label?: string | undefined;
        section?: string | undefined;
    }>, z.ZodObject<{
        type: z.ZodLiteral<"range">;
        default: z.ZodNumber;
        min: z.ZodNumber;
        max: z.ZodNumber;
        step: z.ZodDefault<z.ZodNumber>;
        label: z.ZodOptional<z.ZodString>;
        section: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        type: "range";
        min: number;
        max: number;
        step: number;
        default: number;
        label?: string | undefined;
        section?: string | undefined;
    }, {
        type: "range";
        min: number;
        max: number;
        default: number;
        step?: number | undefined;
        label?: string | undefined;
        section?: string | undefined;
    }>, z.ZodObject<{
        type: z.ZodLiteral<"number">;
        default: z.ZodNumber;
        min: z.ZodOptional<z.ZodNumber>;
        max: z.ZodOptional<z.ZodNumber>;
        step: z.ZodOptional<z.ZodNumber>;
        label: z.ZodOptional<z.ZodString>;
        section: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        type: "number";
        default: number;
        min?: number | undefined;
        max?: number | undefined;
        step?: number | undefined;
        label?: string | undefined;
        section?: string | undefined;
    }, {
        type: "number";
        default: number;
        min?: number | undefined;
        max?: number | undefined;
        step?: number | undefined;
        label?: string | undefined;
        section?: string | undefined;
    }>, z.ZodObject<{
        type: z.ZodLiteral<"boolean">;
        default: z.ZodBoolean;
        label: z.ZodOptional<z.ZodString>;
        section: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        type: "boolean";
        default: boolean;
        label?: string | undefined;
        section?: string | undefined;
    }, {
        type: "boolean";
        default: boolean;
        label?: string | undefined;
        section?: string | undefined;
    }>, z.ZodObject<{
        type: z.ZodLiteral<"enum">;
        default: z.ZodString;
        options: z.ZodArray<z.ZodUnion<[z.ZodString, z.ZodObject<{
            value: z.ZodString;
            label: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            value: string;
            label: string;
        }, {
            value: string;
            label: string;
        }>]>, "many">;
        label: z.ZodOptional<z.ZodString>;
        section: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        options: (string | {
            value: string;
            label: string;
        })[];
        type: "enum";
        default: string;
        label?: string | undefined;
        section?: string | undefined;
    }, {
        options: (string | {
            value: string;
            label: string;
        })[];
        type: "enum";
        default: string;
        label?: string | undefined;
        section?: string | undefined;
    }>, z.ZodObject<{
        type: z.ZodLiteral<"text">;
        default: z.ZodString;
        label: z.ZodOptional<z.ZodString>;
        section: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        type: "text";
        default: string;
        label?: string | undefined;
        section?: string | undefined;
    }, {
        type: "text";
        default: string;
        label?: string | undefined;
        section?: string | undefined;
    }>]>>>;
    tweakValues: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodUnion<[z.ZodString, z.ZodNumber, z.ZodBoolean]>>>;
}, "strip", z.ZodTypeAny, {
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
}, {
    html: string;
    kind: "html";
    controlState?: Record<string, string | number | boolean> | undefined;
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
        default: number;
        step?: number | undefined;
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
    tweakValues?: Record<string, string | number | boolean> | undefined;
}>;
export type HtmlBenchPayload = z.infer<typeof HtmlBenchPayloadSchema>;
export declare const DocAskSchema: z.ZodObject<{
    askId: z.ZodString;
    prompt: z.ZodString;
    options: z.ZodOptional<z.ZodArray<z.ZodObject<{
        value: z.ZodString;
        label: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        value: string;
        label: string;
    }, {
        value: string;
        label: string;
    }>, "many">>;
    recommend: z.ZodOptional<z.ZodString>;
    chosenValue: z.ZodOptional<z.ZodString>;
    submitted: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    prompt: string;
    submitted: boolean;
    askId: string;
    options?: {
        value: string;
        label: string;
    }[] | undefined;
    recommend?: string | undefined;
    chosenValue?: string | undefined;
}, {
    prompt: string;
    askId: string;
    options?: {
        value: string;
        label: string;
    }[] | undefined;
    submitted?: boolean | undefined;
    recommend?: string | undefined;
    chosenValue?: string | undefined;
}>;
export type DocAsk = z.infer<typeof DocAskSchema>;
export declare const DocRefSchema: z.ZodObject<{
    targetKind: z.ZodString;
    artifactId: z.ZodString;
    subId: z.ZodOptional<z.ZodString>;
    label: z.ZodOptional<z.ZodString>;
    group: z.ZodOptional<z.ZodString>;
    block: z.ZodOptional<z.ZodString>;
    frame: z.ZodOptional<z.ZodString>;
    to: z.ZodOptional<z.ZodString>;
    shot: z.ZodOptional<z.ZodString>;
    embed: z.ZodOptional<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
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
}, {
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
}>;
export type DocRef = z.infer<typeof DocRefSchema>;
export declare const DocStepItemSchema: z.ZodObject<{
    id: z.ZodString;
    title: z.ZodString;
    bodyXml: z.ZodString;
}, "strip", z.ZodTypeAny, {
    id: string;
    title: string;
    bodyXml: string;
}, {
    id: string;
    title: string;
    bodyXml: string;
}>;
export type DocStepItem = z.infer<typeof DocStepItemSchema>;
export declare const DocTableCellSchema: z.ZodObject<{
    isHeader: z.ZodDefault<z.ZodBoolean>;
    contentXml: z.ZodString;
}, "strip", z.ZodTypeAny, {
    isHeader: boolean;
    contentXml: string;
}, {
    contentXml: string;
    isHeader?: boolean | undefined;
}>;
export type DocTableCell = z.infer<typeof DocTableCellSchema>;
export declare const DocFootnoteDefSchema: z.ZodObject<{
    ref: z.ZodString;
    contentXml: z.ZodString;
}, "strip", z.ZodTypeAny, {
    contentXml: string;
    ref: string;
}, {
    contentXml: string;
    ref: string;
}>;
export type DocFootnoteDef = z.infer<typeof DocFootnoteDefSchema>;
export declare const DocBlockSchema: z.ZodObject<{
    blockId: z.ZodString;
    type: z.ZodEnum<["heading", "paragraph", "list", "checklist", "code", "mermaid", "math", "chart", "callout", "details", "steps", "table", "hr", "image", "footnote_section", "quote"]>;
    level: z.ZodOptional<z.ZodNumber>;
    markdown: z.ZodDefault<z.ZodString>;
    rawXml: z.ZodOptional<z.ZodString>;
    rawOuterXml: z.ZodOptional<z.ZodString>;
    summary: z.ZodOptional<z.ZodString>;
    detailsOpen: z.ZodOptional<z.ZodBoolean>;
    alertType: z.ZodOptional<z.ZodEnum<["note", "tip", "important", "warning", "caution"]>>;
    codeLang: z.ZodOptional<z.ZodString>;
    ordered: z.ZodOptional<z.ZodBoolean>;
    listStart: z.ZodOptional<z.ZodNumber>;
    listItems: z.ZodOptional<z.ZodArray<z.ZodObject<{
        checked: z.ZodOptional<z.ZodBoolean>;
        contentXml: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        contentXml: string;
        checked?: boolean | undefined;
    }, {
        contentXml: string;
        checked?: boolean | undefined;
    }>, "many">>;
    chartSpec: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    steps: z.ZodOptional<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        title: z.ZodString;
        bodyXml: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        id: string;
        title: string;
        bodyXml: string;
    }, {
        id: string;
        title: string;
        bodyXml: string;
    }>, "many">>;
    tableRows: z.ZodOptional<z.ZodArray<z.ZodArray<z.ZodObject<{
        isHeader: z.ZodDefault<z.ZodBoolean>;
        contentXml: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        isHeader: boolean;
        contentXml: string;
    }, {
        contentXml: string;
        isHeader?: boolean | undefined;
    }>, "many">, "many">>;
    footnotes: z.ZodOptional<z.ZodArray<z.ZodObject<{
        ref: z.ZodString;
        contentXml: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        contentXml: string;
        ref: string;
    }, {
        contentXml: string;
        ref: string;
    }>, "many">>;
    imageSrc: z.ZodOptional<z.ZodString>;
    imageAlt: z.ZodOptional<z.ZodString>;
    imageWidth: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodString]>>;
    imageHeight: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodString]>>;
    imageCaption: z.ZodOptional<z.ZodString>;
    asks: z.ZodOptional<z.ZodArray<z.ZodObject<{
        askId: z.ZodString;
        prompt: z.ZodString;
        options: z.ZodOptional<z.ZodArray<z.ZodObject<{
            value: z.ZodString;
            label: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            value: string;
            label: string;
        }, {
            value: string;
            label: string;
        }>, "many">>;
        recommend: z.ZodOptional<z.ZodString>;
        chosenValue: z.ZodOptional<z.ZodString>;
        submitted: z.ZodDefault<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
        prompt: string;
        submitted: boolean;
        askId: string;
        options?: {
            value: string;
            label: string;
        }[] | undefined;
        recommend?: string | undefined;
        chosenValue?: string | undefined;
    }, {
        prompt: string;
        askId: string;
        options?: {
            value: string;
            label: string;
        }[] | undefined;
        submitted?: boolean | undefined;
        recommend?: string | undefined;
        chosenValue?: string | undefined;
    }>, "many">>;
    refs: z.ZodOptional<z.ZodArray<z.ZodObject<{
        targetKind: z.ZodString;
        artifactId: z.ZodString;
        subId: z.ZodOptional<z.ZodString>;
        label: z.ZodOptional<z.ZodString>;
        group: z.ZodOptional<z.ZodString>;
        block: z.ZodOptional<z.ZodString>;
        frame: z.ZodOptional<z.ZodString>;
        to: z.ZodOptional<z.ZodString>;
        shot: z.ZodOptional<z.ZodString>;
        embed: z.ZodOptional<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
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
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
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
}, {
    type: "code" | "quote" | "mermaid" | "callout" | "math" | "image" | "steps" | "heading" | "paragraph" | "list" | "checklist" | "chart" | "details" | "table" | "hr" | "footnote_section";
    blockId: string;
    codeLang?: string | undefined;
    steps?: {
        id: string;
        title: string;
        bodyXml: string;
    }[] | undefined;
    summary?: string | undefined;
    level?: number | undefined;
    markdown?: string | undefined;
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
        contentXml: string;
        isHeader?: boolean | undefined;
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
        askId: string;
        options?: {
            value: string;
            label: string;
        }[] | undefined;
        submitted?: boolean | undefined;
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
}>;
export type DocBlock = z.infer<typeof DocBlockSchema>;
export declare const DocumentPayloadSchema: z.ZodObject<{
    kind: z.ZodLiteral<"document">;
    xml: z.ZodString;
    blocks: z.ZodDefault<z.ZodArray<z.ZodObject<{
        blockId: z.ZodString;
        type: z.ZodEnum<["heading", "paragraph", "list", "checklist", "code", "mermaid", "math", "chart", "callout", "details", "steps", "table", "hr", "image", "footnote_section", "quote"]>;
        level: z.ZodOptional<z.ZodNumber>;
        markdown: z.ZodDefault<z.ZodString>;
        rawXml: z.ZodOptional<z.ZodString>;
        rawOuterXml: z.ZodOptional<z.ZodString>;
        summary: z.ZodOptional<z.ZodString>;
        detailsOpen: z.ZodOptional<z.ZodBoolean>;
        alertType: z.ZodOptional<z.ZodEnum<["note", "tip", "important", "warning", "caution"]>>;
        codeLang: z.ZodOptional<z.ZodString>;
        ordered: z.ZodOptional<z.ZodBoolean>;
        listStart: z.ZodOptional<z.ZodNumber>;
        listItems: z.ZodOptional<z.ZodArray<z.ZodObject<{
            checked: z.ZodOptional<z.ZodBoolean>;
            contentXml: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            contentXml: string;
            checked?: boolean | undefined;
        }, {
            contentXml: string;
            checked?: boolean | undefined;
        }>, "many">>;
        chartSpec: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
        steps: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            title: z.ZodString;
            bodyXml: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            id: string;
            title: string;
            bodyXml: string;
        }, {
            id: string;
            title: string;
            bodyXml: string;
        }>, "many">>;
        tableRows: z.ZodOptional<z.ZodArray<z.ZodArray<z.ZodObject<{
            isHeader: z.ZodDefault<z.ZodBoolean>;
            contentXml: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            isHeader: boolean;
            contentXml: string;
        }, {
            contentXml: string;
            isHeader?: boolean | undefined;
        }>, "many">, "many">>;
        footnotes: z.ZodOptional<z.ZodArray<z.ZodObject<{
            ref: z.ZodString;
            contentXml: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            contentXml: string;
            ref: string;
        }, {
            contentXml: string;
            ref: string;
        }>, "many">>;
        imageSrc: z.ZodOptional<z.ZodString>;
        imageAlt: z.ZodOptional<z.ZodString>;
        imageWidth: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodString]>>;
        imageHeight: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodString]>>;
        imageCaption: z.ZodOptional<z.ZodString>;
        asks: z.ZodOptional<z.ZodArray<z.ZodObject<{
            askId: z.ZodString;
            prompt: z.ZodString;
            options: z.ZodOptional<z.ZodArray<z.ZodObject<{
                value: z.ZodString;
                label: z.ZodString;
            }, "strip", z.ZodTypeAny, {
                value: string;
                label: string;
            }, {
                value: string;
                label: string;
            }>, "many">>;
            recommend: z.ZodOptional<z.ZodString>;
            chosenValue: z.ZodOptional<z.ZodString>;
            submitted: z.ZodDefault<z.ZodBoolean>;
        }, "strip", z.ZodTypeAny, {
            prompt: string;
            submitted: boolean;
            askId: string;
            options?: {
                value: string;
                label: string;
            }[] | undefined;
            recommend?: string | undefined;
            chosenValue?: string | undefined;
        }, {
            prompt: string;
            askId: string;
            options?: {
                value: string;
                label: string;
            }[] | undefined;
            submitted?: boolean | undefined;
            recommend?: string | undefined;
            chosenValue?: string | undefined;
        }>, "many">>;
        refs: z.ZodOptional<z.ZodArray<z.ZodObject<{
            targetKind: z.ZodString;
            artifactId: z.ZodString;
            subId: z.ZodOptional<z.ZodString>;
            label: z.ZodOptional<z.ZodString>;
            group: z.ZodOptional<z.ZodString>;
            block: z.ZodOptional<z.ZodString>;
            frame: z.ZodOptional<z.ZodString>;
            to: z.ZodOptional<z.ZodString>;
            shot: z.ZodOptional<z.ZodString>;
            embed: z.ZodOptional<z.ZodBoolean>;
        }, "strip", z.ZodTypeAny, {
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
        }, {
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
        }>, "many">>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
        type: "code" | "quote" | "mermaid" | "callout" | "math" | "image" | "steps" | "heading" | "paragraph" | "list" | "checklist" | "chart" | "details" | "table" | "hr" | "footnote_section";
        blockId: string;
        codeLang?: string | undefined;
        steps?: {
            id: string;
            title: string;
            bodyXml: string;
        }[] | undefined;
        summary?: string | undefined;
        level?: number | undefined;
        markdown?: string | undefined;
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
            contentXml: string;
            isHeader?: boolean | undefined;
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
            askId: string;
            options?: {
                value: string;
                label: string;
            }[] | undefined;
            submitted?: boolean | undefined;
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
    }>, "many">>;
    embeddedWhiteboards: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, "strip", z.ZodTypeAny, {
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
}, {
    kind: "document";
    xml: string;
    blocks?: {
        type: "code" | "quote" | "mermaid" | "callout" | "math" | "image" | "steps" | "heading" | "paragraph" | "list" | "checklist" | "chart" | "details" | "table" | "hr" | "footnote_section";
        blockId: string;
        codeLang?: string | undefined;
        steps?: {
            id: string;
            title: string;
            bodyXml: string;
        }[] | undefined;
        summary?: string | undefined;
        level?: number | undefined;
        markdown?: string | undefined;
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
            contentXml: string;
            isHeader?: boolean | undefined;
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
            askId: string;
            options?: {
                value: string;
                label: string;
            }[] | undefined;
            submitted?: boolean | undefined;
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
    }[] | undefined;
    embeddedWhiteboards?: Record<string, unknown> | undefined;
}>;
export type DocumentPayload = z.infer<typeof DocumentPayloadSchema>;
export declare const WhiteboardPageSchema: z.ZodObject<{
    id: z.ZodString;
    name: z.ZodString;
    scene: z.ZodRecord<z.ZodString, z.ZodUnknown>;
}, "strip", z.ZodTypeAny, {
    id: string;
    name: string;
    scene: Record<string, unknown>;
}, {
    id: string;
    name: string;
    scene: Record<string, unknown>;
}>;
export type WhiteboardPage = z.infer<typeof WhiteboardPageSchema>;
export declare const WhiteboardPayloadSchema: z.ZodObject<{
    kind: z.ZodLiteral<"whiteboard">;
    activePageId: z.ZodOptional<z.ZodString>;
    pages: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
        scene: z.ZodRecord<z.ZodString, z.ZodUnknown>;
    }, "strip", z.ZodTypeAny, {
        id: string;
        name: string;
        scene: Record<string, unknown>;
    }, {
        id: string;
        name: string;
        scene: Record<string, unknown>;
    }>, "many">>;
    scene: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, "strip", z.ZodTypeAny, {
    kind: "whiteboard";
    pages: {
        id: string;
        name: string;
        scene: Record<string, unknown>;
    }[];
    scene?: Record<string, unknown> | undefined;
    activePageId?: string | undefined;
}, {
    kind: "whiteboard";
    pages?: {
        id: string;
        name: string;
        scene: Record<string, unknown>;
    }[] | undefined;
    scene?: Record<string, unknown> | undefined;
    activePageId?: string | undefined;
}>;
export type WhiteboardPayload = z.infer<typeof WhiteboardPayloadSchema>;
export declare const VerifyClaimSchema: z.ZodObject<{
    id: z.ZodString;
    judge: z.ZodDefault<z.ZodEnum<["agent", "human"]>>;
    claim: z.ZodString;
    resultSummary: z.ZodOptional<z.ZodString>;
    copiedScalars: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    command: z.ZodOptional<z.ZodString>;
    from: z.ZodOptional<z.ZodString>;
    capturedAt: z.ZodOptional<z.ZodString>;
    status: z.ZodEnum<["verified", "failed", "unverified"]>;
    rawOutput: z.ZodOptional<z.ZodString>;
    outputSrc: z.ZodOptional<z.ZodString>;
    detailXml: z.ZodOptional<z.ZodString>;
    askText: z.ZodOptional<z.ZodString>;
    userVerdict: z.ZodDefault<z.ZodEnum<["pending", "pass", "reject", "waive"]>>;
    humanLockedRejected: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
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
}, {
    status: "verified" | "failed" | "unverified";
    id: string;
    claim: string;
    from?: string | undefined;
    capturedAt?: string | undefined;
    judge?: "agent" | "human" | undefined;
    resultSummary?: string | undefined;
    copiedScalars?: string[] | undefined;
    command?: string | undefined;
    rawOutput?: string | undefined;
    outputSrc?: string | undefined;
    detailXml?: string | undefined;
    askText?: string | undefined;
    userVerdict?: "pending" | "pass" | "reject" | "waive" | undefined;
    humanLockedRejected?: boolean | undefined;
}>;
export type VerifyClaim = z.infer<typeof VerifyClaimSchema>;
export declare const VerifyGapSchema: z.ZodObject<{
    id: z.ZodString;
    title: z.ZodString;
    why: z.ZodString;
    needs: z.ZodString;
    waived: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    id: string;
    title: string;
    why: string;
    needs: string;
    waived: boolean;
}, {
    id: string;
    title: string;
    why: string;
    needs: string;
    waived?: boolean | undefined;
}>;
export type VerifyGap = z.infer<typeof VerifyGapSchema>;
export declare const VerifyPayloadSchema: z.ZodObject<{
    kind: z.ZodLiteral<"verify">;
    xml: z.ZodOptional<z.ZodString>;
    summaryXml: z.ZodOptional<z.ZodString>;
    refs: z.ZodOptional<z.ZodArray<z.ZodObject<{
        targetKind: z.ZodString;
        artifactId: z.ZodString;
        subId: z.ZodOptional<z.ZodString>;
        label: z.ZodOptional<z.ZodString>;
        group: z.ZodOptional<z.ZodString>;
        block: z.ZodOptional<z.ZodString>;
        frame: z.ZodOptional<z.ZodString>;
        to: z.ZodOptional<z.ZodString>;
        shot: z.ZodOptional<z.ZodString>;
        embed: z.ZodOptional<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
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
    }>, "many">>;
    approvedVariantHtml: z.ZodOptional<z.ZodString>;
    builtUrlOrHtml: z.ZodOptional<z.ZodString>;
    linkedArtifactIds: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    claims: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        judge: z.ZodDefault<z.ZodEnum<["agent", "human"]>>;
        claim: z.ZodString;
        resultSummary: z.ZodOptional<z.ZodString>;
        copiedScalars: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        command: z.ZodOptional<z.ZodString>;
        from: z.ZodOptional<z.ZodString>;
        capturedAt: z.ZodOptional<z.ZodString>;
        status: z.ZodEnum<["verified", "failed", "unverified"]>;
        rawOutput: z.ZodOptional<z.ZodString>;
        outputSrc: z.ZodOptional<z.ZodString>;
        detailXml: z.ZodOptional<z.ZodString>;
        askText: z.ZodOptional<z.ZodString>;
        userVerdict: z.ZodDefault<z.ZodEnum<["pending", "pass", "reject", "waive"]>>;
        humanLockedRejected: z.ZodDefault<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
        status: "verified" | "failed" | "unverified";
        id: string;
        claim: string;
        from?: string | undefined;
        capturedAt?: string | undefined;
        judge?: "agent" | "human" | undefined;
        resultSummary?: string | undefined;
        copiedScalars?: string[] | undefined;
        command?: string | undefined;
        rawOutput?: string | undefined;
        outputSrc?: string | undefined;
        detailXml?: string | undefined;
        askText?: string | undefined;
        userVerdict?: "pending" | "pass" | "reject" | "waive" | undefined;
        humanLockedRejected?: boolean | undefined;
    }>, "many">>;
    gaps: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        title: z.ZodString;
        why: z.ZodString;
        needs: z.ZodString;
        waived: z.ZodDefault<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
        id: string;
        title: string;
        why: string;
        needs: string;
        waived: boolean;
    }, {
        id: string;
        title: string;
        why: string;
        needs: string;
        waived?: boolean | undefined;
    }>, "many">>;
    overallVerdict: z.ZodDefault<z.ZodEnum<["pending", "pass", "reject"]>>;
}, "strip", z.ZodTypeAny, {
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
}, {
    kind: "verify";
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
    linkedArtifactIds?: string[] | undefined;
    claims?: {
        status: "verified" | "failed" | "unverified";
        id: string;
        claim: string;
        from?: string | undefined;
        capturedAt?: string | undefined;
        judge?: "agent" | "human" | undefined;
        resultSummary?: string | undefined;
        copiedScalars?: string[] | undefined;
        command?: string | undefined;
        rawOutput?: string | undefined;
        outputSrc?: string | undefined;
        detailXml?: string | undefined;
        askText?: string | undefined;
        userVerdict?: "pending" | "pass" | "reject" | "waive" | undefined;
        humanLockedRejected?: boolean | undefined;
    }[] | undefined;
    gaps?: {
        id: string;
        title: string;
        why: string;
        needs: string;
        waived?: boolean | undefined;
    }[] | undefined;
    overallVerdict?: "pending" | "pass" | "reject" | undefined;
}>;
export type VerifyPayload = z.infer<typeof VerifyPayloadSchema>;
export declare const ArtifactPayloadSchema: z.ZodDiscriminatedUnion<"kind", [z.ZodObject<{
    kind: z.ZodLiteral<"slides">;
    pptMaster: z.ZodOptional<z.ZodObject<{
        projectDir: z.ZodString;
        templateId: z.ZodOptional<z.ZodEnum<["clean-white", "business-blue", "dark-tech"]>>;
        assetBase: z.ZodString;
        snapshot: z.ZodString;
        exportReady: z.ZodBoolean;
        nativeChartsAndTables: z.ZodDefault<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
        projectDir: string;
        assetBase: string;
        snapshot: string;
        exportReady: boolean;
        nativeChartsAndTables: boolean;
        templateId?: "clean-white" | "business-blue" | "dark-tech" | undefined;
    }, {
        projectDir: string;
        assetBase: string;
        snapshot: string;
        exportReady: boolean;
        templateId?: "clean-white" | "business-blue" | "dark-tech" | undefined;
        nativeChartsAndTables?: boolean | undefined;
    }>>;
    xml: z.ZodOptional<z.ZodString>;
    aspectRatio: z.ZodDefault<z.ZodEnum<["16:9", "4:3"]>>;
    themePreset: z.ZodDefault<z.ZodEnum<["paper", "mono"]>>;
    theme: z.ZodDefault<z.ZodEnum<["auto", "light", "dark"]>>;
    accentColor: z.ZodDefault<z.ZodString>;
    defaultTransition: z.ZodDefault<z.ZodEnum<["view", "fade", "slide-left", "slide-up", "none"]>>;
    groups: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        title: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        id: string;
        title: string;
    }, {
        id: string;
        title: string;
    }>, "many">>;
    slides: z.ZodDefault<z.ZodArray<z.ZodObject<{
        slideId: z.ZodString;
        sourceFile: z.ZodOptional<z.ZodString>;
        layout: z.ZodEnum<["cover", "section", "statement", "two_column", "image", "quote", "fact", "code", "metrics_grid", "end", "blank"]>;
        title: z.ZodOptional<z.ZodString>;
        groupId: z.ZodOptional<z.ZodString>;
        free: z.ZodDefault<z.ZodBoolean>;
        hidden: z.ZodDefault<z.ZodBoolean>;
        zoom: z.ZodOptional<z.ZodNumber>;
        transition: z.ZodOptional<z.ZodEnum<["view", "fade", "slide-left", "slide-up", "none"]>>;
        notes: z.ZodDefault<z.ZodString>;
        blocks: z.ZodArray<z.ZodObject<{
            blockId: z.ZodString;
            type: z.ZodEnum<["title", "subtitle", "label", "bullets", "text", "code", "magic_move", "callout", "metric", "quote", "mermaid", "math", "image", "html_embed", "artifact_embed"]>;
            content: z.ZodString;
            items: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
            codeLang: z.ZodOptional<z.ZodString>;
            codeHighlightLines: z.ZodOptional<z.ZodString>;
            codeDiff: z.ZodOptional<z.ZodBoolean>;
            magicSteps: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
            embedTarget: z.ZodOptional<z.ZodObject<{
                kind: z.ZodOptional<z.ZodString>;
                artifactId: z.ZodString;
                frame: z.ZodOptional<z.ZodString>;
                subId: z.ZodOptional<z.ZodString>;
            }, "strip", z.ZodTypeAny, {
                artifactId: string;
                kind?: string | undefined;
                frame?: string | undefined;
                subId?: string | undefined;
            }, {
                artifactId: string;
                kind?: string | undefined;
                frame?: string | undefined;
                subId?: string | undefined;
            }>>;
            step: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodLiteral<"with">]>>;
            steps: z.ZodOptional<z.ZodBoolean>;
            morphKey: z.ZodOptional<z.ZodString>;
            slot: z.ZodDefault<z.ZodEnum<["header", "main", "left", "right", "footer"]>>;
            style: z.ZodOptional<z.ZodObject<{
                x: z.ZodOptional<z.ZodNumber>;
                y: z.ZodOptional<z.ZodNumber>;
                w: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodLiteral<"fill">]>>;
                h: z.ZodOptional<z.ZodNumber>;
                fit: z.ZodOptional<z.ZodEnum<["clip", "shrink"]>>;
                size: z.ZodOptional<z.ZodNumber>;
                weight: z.ZodOptional<z.ZodNumber>;
                font: z.ZodOptional<z.ZodString>;
                leading: z.ZodOptional<z.ZodNumber>;
                tracking: z.ZodOptional<z.ZodNumber>;
                align: z.ZodOptional<z.ZodEnum<["left", "center", "right", "justify"]>>;
                color: z.ZodOptional<z.ZodUnion<[z.ZodEnum<["paper", "surface", "ink", "muted", "faint", "accent", "info"]>, z.ZodString]>>;
                pad: z.ZodOptional<z.ZodNumber>;
                fill: z.ZodOptional<z.ZodUnion<[z.ZodEnum<["paper", "surface", "ink", "muted", "faint", "accent", "info"]>, z.ZodString]>>;
                opacity: z.ZodOptional<z.ZodNumber>;
                radius: z.ZodOptional<z.ZodNumber>;
                border: z.ZodOptional<z.ZodEnum<["solid", "dashed", "dotted"]>>;
                shadow: z.ZodOptional<z.ZodString>;
            }, "strip", z.ZodTypeAny, {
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
            }, {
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
            }>>;
        }, "strip", z.ZodTypeAny, {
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
        }, {
            type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
            blockId: string;
            content: string;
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
            slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
        }>, "many">;
    }, "strip", z.ZodTypeAny, {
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
    }, {
        slideId: string;
        layout: "code" | "quote" | "image" | "cover" | "section" | "statement" | "two_column" | "fact" | "metrics_grid" | "end" | "blank";
        blocks: {
            type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
            blockId: string;
            content: string;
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
            slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
        free?: boolean | undefined;
        hidden?: boolean | undefined;
        zoom?: number | undefined;
        transition?: "view" | "fade" | "slide-left" | "slide-up" | "none" | undefined;
        notes?: string | undefined;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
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
}, {
    kind: "slides";
    slides?: {
        slideId: string;
        layout: "code" | "quote" | "image" | "cover" | "section" | "statement" | "two_column" | "fact" | "metrics_grid" | "end" | "blank";
        blocks: {
            type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
            blockId: string;
            content: string;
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
            slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
        free?: boolean | undefined;
        hidden?: boolean | undefined;
        zoom?: number | undefined;
        transition?: "view" | "fade" | "slide-left" | "slide-up" | "none" | undefined;
        notes?: string | undefined;
    }[] | undefined;
    pptMaster?: {
        projectDir: string;
        assetBase: string;
        snapshot: string;
        exportReady: boolean;
        templateId?: "clean-white" | "business-blue" | "dark-tech" | undefined;
        nativeChartsAndTables?: boolean | undefined;
    } | undefined;
    xml?: string | undefined;
    aspectRatio?: "16:9" | "4:3" | undefined;
    themePreset?: "paper" | "mono" | undefined;
    theme?: "auto" | "light" | "dark" | undefined;
    accentColor?: string | undefined;
    defaultTransition?: "view" | "fade" | "slide-left" | "slide-up" | "none" | undefined;
    groups?: {
        id: string;
        title: string;
    }[] | undefined;
}>, z.ZodObject<{
    kind: z.ZodLiteral<"artboard">;
    prompt: z.ZodDefault<z.ZodString>;
    roundStatus: z.ZodDefault<z.ZodEnum<["draft", "submitted"]>>;
    sharedTokensCss: z.ZodOptional<z.ZodString>;
    activePage: z.ZodOptional<z.ZodString>;
    pages: z.ZodOptional<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        id: string;
        name: string;
    }, {
        id: string;
        name: string;
    }>, "many">>;
    notes: z.ZodOptional<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        kind: z.ZodDefault<z.ZodEnum<["title", "sticky", "condition"]>>;
        page: z.ZodOptional<z.ZodString>;
        x: z.ZodOptional<z.ZodNumber>;
        y: z.ZodOptional<z.ZodNumber>;
        text: z.ZodString;
        description: z.ZodOptional<z.ZodString>;
        color: z.ZodOptional<z.ZodString>;
        beside: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        kind: "title" | "sticky" | "condition";
        id: string;
        text: string;
        x?: number | undefined;
        y?: number | undefined;
        color?: string | undefined;
        page?: string | undefined;
        description?: string | undefined;
        beside?: string | undefined;
    }, {
        id: string;
        text: string;
        kind?: "title" | "sticky" | "condition" | undefined;
        x?: number | undefined;
        y?: number | undefined;
        color?: string | undefined;
        page?: string | undefined;
        description?: string | undefined;
        beside?: string | undefined;
    }>, "many">>;
    selectedVariantId: z.ZodOptional<z.ZodString>;
    variants: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        title: z.ZodString;
        summary: z.ZodOptional<z.ZodString>;
        page: z.ZodOptional<z.ZodString>;
        recommended: z.ZodDefault<z.ZodBoolean>;
        deviceFrame: z.ZodDefault<z.ZodEnum<["desktop", "phone", "tablet", "component"]>>;
        w: z.ZodDefault<z.ZodNumber>;
        h: z.ZodDefault<z.ZodNumber>;
        x: z.ZodOptional<z.ZodNumber>;
        y: z.ZodOptional<z.ZodNumber>;
        html: z.ZodString;
        props: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
        html: string;
        id: string;
        title: string;
        w?: number | undefined;
        h?: number | undefined;
        x?: number | undefined;
        y?: number | undefined;
        summary?: string | undefined;
        page?: string | undefined;
        recommended?: boolean | undefined;
        deviceFrame?: "desktop" | "phone" | "tablet" | "component" | undefined;
        props?: Record<string, unknown> | undefined;
    }>, "many">;
    groups: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        title: z.ZodString;
        mode: z.ZodDefault<z.ZodEnum<["organize", "choose", "verify"]>>;
        variantIds: z.ZodArray<z.ZodString, "many">;
        recommendedVariantId: z.ZodOptional<z.ZodString>;
        selectedVariantId: z.ZodOptional<z.ZodString>;
        verdict: z.ZodOptional<z.ZodEnum<["pending", "pass", "reject"]>>;
        from: z.ZodOptional<z.ZodString>;
        capturedAt: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        id: string;
        title: string;
        mode: "verify" | "organize" | "choose";
        variantIds: string[];
        from?: string | undefined;
        recommendedVariantId?: string | undefined;
        selectedVariantId?: string | undefined;
        verdict?: "pending" | "pass" | "reject" | undefined;
        capturedAt?: string | undefined;
    }, {
        id: string;
        title: string;
        variantIds: string[];
        from?: string | undefined;
        mode?: "verify" | "organize" | "choose" | undefined;
        recommendedVariantId?: string | undefined;
        selectedVariantId?: string | undefined;
        verdict?: "pending" | "pass" | "reject" | undefined;
        capturedAt?: string | undefined;
    }>, "many">>;
    edges: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        from: z.ZodString;
        to: z.ZodString;
        label: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        id: string;
        from: string;
        to: string;
        label?: string | undefined;
    }, {
        id: string;
        from: string;
        to: string;
        label?: string | undefined;
    }>, "many">>;
    conditions: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        text: z.ZodString;
        x: z.ZodOptional<z.ZodNumber>;
        y: z.ZodOptional<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
        id: string;
        text: string;
        x?: number | undefined;
        y?: number | undefined;
    }, {
        id: string;
        text: string;
        x?: number | undefined;
        y?: number | undefined;
    }>, "many">>;
    inspectorTweaks: z.ZodDefault<z.ZodArray<z.ZodObject<{
        variantId: z.ZodString;
        selector: z.ZodString;
        property: z.ZodString;
        fromValue: z.ZodString;
        toValue: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        variantId: string;
        selector: string;
        property: string;
        fromValue: string;
        toValue: string;
    }, {
        variantId: string;
        selector: string;
        property: string;
        fromValue: string;
        toValue: string;
    }>, "many">>;
    removedElements: z.ZodDefault<z.ZodArray<z.ZodObject<{
        variantId: z.ZodString;
        selector: z.ZodString;
        text: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        variantId: string;
        selector: string;
        text?: string | undefined;
    }, {
        variantId: string;
        selector: string;
        text?: string | undefined;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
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
}, {
    kind: "artboard";
    variants: {
        html: string;
        id: string;
        title: string;
        w?: number | undefined;
        h?: number | undefined;
        x?: number | undefined;
        y?: number | undefined;
        summary?: string | undefined;
        page?: string | undefined;
        recommended?: boolean | undefined;
        deviceFrame?: "desktop" | "phone" | "tablet" | "component" | undefined;
        props?: Record<string, unknown> | undefined;
    }[];
    notes?: {
        id: string;
        text: string;
        kind?: "title" | "sticky" | "condition" | undefined;
        x?: number | undefined;
        y?: number | undefined;
        color?: string | undefined;
        page?: string | undefined;
        description?: string | undefined;
        beside?: string | undefined;
    }[] | undefined;
    groups?: {
        id: string;
        title: string;
        variantIds: string[];
        from?: string | undefined;
        mode?: "verify" | "organize" | "choose" | undefined;
        recommendedVariantId?: string | undefined;
        selectedVariantId?: string | undefined;
        verdict?: "pending" | "pass" | "reject" | undefined;
        capturedAt?: string | undefined;
    }[] | undefined;
    selectedVariantId?: string | undefined;
    prompt?: string | undefined;
    roundStatus?: "draft" | "submitted" | undefined;
    sharedTokensCss?: string | undefined;
    activePage?: string | undefined;
    pages?: {
        id: string;
        name: string;
    }[] | undefined;
    edges?: {
        id: string;
        from: string;
        to: string;
        label?: string | undefined;
    }[] | undefined;
    conditions?: {
        id: string;
        text: string;
        x?: number | undefined;
        y?: number | undefined;
    }[] | undefined;
    inspectorTweaks?: {
        variantId: string;
        selector: string;
        property: string;
        fromValue: string;
        toValue: string;
    }[] | undefined;
    removedElements?: {
        variantId: string;
        selector: string;
        text?: string | undefined;
    }[] | undefined;
}>, z.ZodObject<{
    kind: z.ZodLiteral<"html">;
    html: z.ZodString;
    controlState: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodUnion<[z.ZodString, z.ZodNumber, z.ZodBoolean]>>>;
    tweakSchema: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodDiscriminatedUnion<"type", [z.ZodObject<{
        type: z.ZodLiteral<"color">;
        default: z.ZodString;
        label: z.ZodOptional<z.ZodString>;
        section: z.ZodOptional<z.ZodString>;
        options: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
    }, "strip", z.ZodTypeAny, {
        type: "color";
        default: string;
        options?: string[] | undefined;
        label?: string | undefined;
        section?: string | undefined;
    }, {
        type: "color";
        default: string;
        options?: string[] | undefined;
        label?: string | undefined;
        section?: string | undefined;
    }>, z.ZodObject<{
        type: z.ZodLiteral<"range">;
        default: z.ZodNumber;
        min: z.ZodNumber;
        max: z.ZodNumber;
        step: z.ZodDefault<z.ZodNumber>;
        label: z.ZodOptional<z.ZodString>;
        section: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        type: "range";
        min: number;
        max: number;
        step: number;
        default: number;
        label?: string | undefined;
        section?: string | undefined;
    }, {
        type: "range";
        min: number;
        max: number;
        default: number;
        step?: number | undefined;
        label?: string | undefined;
        section?: string | undefined;
    }>, z.ZodObject<{
        type: z.ZodLiteral<"number">;
        default: z.ZodNumber;
        min: z.ZodOptional<z.ZodNumber>;
        max: z.ZodOptional<z.ZodNumber>;
        step: z.ZodOptional<z.ZodNumber>;
        label: z.ZodOptional<z.ZodString>;
        section: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        type: "number";
        default: number;
        min?: number | undefined;
        max?: number | undefined;
        step?: number | undefined;
        label?: string | undefined;
        section?: string | undefined;
    }, {
        type: "number";
        default: number;
        min?: number | undefined;
        max?: number | undefined;
        step?: number | undefined;
        label?: string | undefined;
        section?: string | undefined;
    }>, z.ZodObject<{
        type: z.ZodLiteral<"boolean">;
        default: z.ZodBoolean;
        label: z.ZodOptional<z.ZodString>;
        section: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        type: "boolean";
        default: boolean;
        label?: string | undefined;
        section?: string | undefined;
    }, {
        type: "boolean";
        default: boolean;
        label?: string | undefined;
        section?: string | undefined;
    }>, z.ZodObject<{
        type: z.ZodLiteral<"enum">;
        default: z.ZodString;
        options: z.ZodArray<z.ZodUnion<[z.ZodString, z.ZodObject<{
            value: z.ZodString;
            label: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            value: string;
            label: string;
        }, {
            value: string;
            label: string;
        }>]>, "many">;
        label: z.ZodOptional<z.ZodString>;
        section: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        options: (string | {
            value: string;
            label: string;
        })[];
        type: "enum";
        default: string;
        label?: string | undefined;
        section?: string | undefined;
    }, {
        options: (string | {
            value: string;
            label: string;
        })[];
        type: "enum";
        default: string;
        label?: string | undefined;
        section?: string | undefined;
    }>, z.ZodObject<{
        type: z.ZodLiteral<"text">;
        default: z.ZodString;
        label: z.ZodOptional<z.ZodString>;
        section: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        type: "text";
        default: string;
        label?: string | undefined;
        section?: string | undefined;
    }, {
        type: "text";
        default: string;
        label?: string | undefined;
        section?: string | undefined;
    }>]>>>;
    tweakValues: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodUnion<[z.ZodString, z.ZodNumber, z.ZodBoolean]>>>;
}, "strip", z.ZodTypeAny, {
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
}, {
    html: string;
    kind: "html";
    controlState?: Record<string, string | number | boolean> | undefined;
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
        default: number;
        step?: number | undefined;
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
    tweakValues?: Record<string, string | number | boolean> | undefined;
}>, z.ZodObject<{
    kind: z.ZodLiteral<"document">;
    xml: z.ZodString;
    blocks: z.ZodDefault<z.ZodArray<z.ZodObject<{
        blockId: z.ZodString;
        type: z.ZodEnum<["heading", "paragraph", "list", "checklist", "code", "mermaid", "math", "chart", "callout", "details", "steps", "table", "hr", "image", "footnote_section", "quote"]>;
        level: z.ZodOptional<z.ZodNumber>;
        markdown: z.ZodDefault<z.ZodString>;
        rawXml: z.ZodOptional<z.ZodString>;
        rawOuterXml: z.ZodOptional<z.ZodString>;
        summary: z.ZodOptional<z.ZodString>;
        detailsOpen: z.ZodOptional<z.ZodBoolean>;
        alertType: z.ZodOptional<z.ZodEnum<["note", "tip", "important", "warning", "caution"]>>;
        codeLang: z.ZodOptional<z.ZodString>;
        ordered: z.ZodOptional<z.ZodBoolean>;
        listStart: z.ZodOptional<z.ZodNumber>;
        listItems: z.ZodOptional<z.ZodArray<z.ZodObject<{
            checked: z.ZodOptional<z.ZodBoolean>;
            contentXml: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            contentXml: string;
            checked?: boolean | undefined;
        }, {
            contentXml: string;
            checked?: boolean | undefined;
        }>, "many">>;
        chartSpec: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
        steps: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            title: z.ZodString;
            bodyXml: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            id: string;
            title: string;
            bodyXml: string;
        }, {
            id: string;
            title: string;
            bodyXml: string;
        }>, "many">>;
        tableRows: z.ZodOptional<z.ZodArray<z.ZodArray<z.ZodObject<{
            isHeader: z.ZodDefault<z.ZodBoolean>;
            contentXml: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            isHeader: boolean;
            contentXml: string;
        }, {
            contentXml: string;
            isHeader?: boolean | undefined;
        }>, "many">, "many">>;
        footnotes: z.ZodOptional<z.ZodArray<z.ZodObject<{
            ref: z.ZodString;
            contentXml: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            contentXml: string;
            ref: string;
        }, {
            contentXml: string;
            ref: string;
        }>, "many">>;
        imageSrc: z.ZodOptional<z.ZodString>;
        imageAlt: z.ZodOptional<z.ZodString>;
        imageWidth: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodString]>>;
        imageHeight: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodString]>>;
        imageCaption: z.ZodOptional<z.ZodString>;
        asks: z.ZodOptional<z.ZodArray<z.ZodObject<{
            askId: z.ZodString;
            prompt: z.ZodString;
            options: z.ZodOptional<z.ZodArray<z.ZodObject<{
                value: z.ZodString;
                label: z.ZodString;
            }, "strip", z.ZodTypeAny, {
                value: string;
                label: string;
            }, {
                value: string;
                label: string;
            }>, "many">>;
            recommend: z.ZodOptional<z.ZodString>;
            chosenValue: z.ZodOptional<z.ZodString>;
            submitted: z.ZodDefault<z.ZodBoolean>;
        }, "strip", z.ZodTypeAny, {
            prompt: string;
            submitted: boolean;
            askId: string;
            options?: {
                value: string;
                label: string;
            }[] | undefined;
            recommend?: string | undefined;
            chosenValue?: string | undefined;
        }, {
            prompt: string;
            askId: string;
            options?: {
                value: string;
                label: string;
            }[] | undefined;
            submitted?: boolean | undefined;
            recommend?: string | undefined;
            chosenValue?: string | undefined;
        }>, "many">>;
        refs: z.ZodOptional<z.ZodArray<z.ZodObject<{
            targetKind: z.ZodString;
            artifactId: z.ZodString;
            subId: z.ZodOptional<z.ZodString>;
            label: z.ZodOptional<z.ZodString>;
            group: z.ZodOptional<z.ZodString>;
            block: z.ZodOptional<z.ZodString>;
            frame: z.ZodOptional<z.ZodString>;
            to: z.ZodOptional<z.ZodString>;
            shot: z.ZodOptional<z.ZodString>;
            embed: z.ZodOptional<z.ZodBoolean>;
        }, "strip", z.ZodTypeAny, {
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
        }, {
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
        }>, "many">>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
        type: "code" | "quote" | "mermaid" | "callout" | "math" | "image" | "steps" | "heading" | "paragraph" | "list" | "checklist" | "chart" | "details" | "table" | "hr" | "footnote_section";
        blockId: string;
        codeLang?: string | undefined;
        steps?: {
            id: string;
            title: string;
            bodyXml: string;
        }[] | undefined;
        summary?: string | undefined;
        level?: number | undefined;
        markdown?: string | undefined;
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
            contentXml: string;
            isHeader?: boolean | undefined;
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
            askId: string;
            options?: {
                value: string;
                label: string;
            }[] | undefined;
            submitted?: boolean | undefined;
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
    }>, "many">>;
    embeddedWhiteboards: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, "strip", z.ZodTypeAny, {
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
}, {
    kind: "document";
    xml: string;
    blocks?: {
        type: "code" | "quote" | "mermaid" | "callout" | "math" | "image" | "steps" | "heading" | "paragraph" | "list" | "checklist" | "chart" | "details" | "table" | "hr" | "footnote_section";
        blockId: string;
        codeLang?: string | undefined;
        steps?: {
            id: string;
            title: string;
            bodyXml: string;
        }[] | undefined;
        summary?: string | undefined;
        level?: number | undefined;
        markdown?: string | undefined;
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
            contentXml: string;
            isHeader?: boolean | undefined;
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
            askId: string;
            options?: {
                value: string;
                label: string;
            }[] | undefined;
            submitted?: boolean | undefined;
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
    }[] | undefined;
    embeddedWhiteboards?: Record<string, unknown> | undefined;
}>, z.ZodObject<{
    kind: z.ZodLiteral<"whiteboard">;
    activePageId: z.ZodOptional<z.ZodString>;
    pages: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        name: z.ZodString;
        scene: z.ZodRecord<z.ZodString, z.ZodUnknown>;
    }, "strip", z.ZodTypeAny, {
        id: string;
        name: string;
        scene: Record<string, unknown>;
    }, {
        id: string;
        name: string;
        scene: Record<string, unknown>;
    }>, "many">>;
    scene: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
}, "strip", z.ZodTypeAny, {
    kind: "whiteboard";
    pages: {
        id: string;
        name: string;
        scene: Record<string, unknown>;
    }[];
    scene?: Record<string, unknown> | undefined;
    activePageId?: string | undefined;
}, {
    kind: "whiteboard";
    pages?: {
        id: string;
        name: string;
        scene: Record<string, unknown>;
    }[] | undefined;
    scene?: Record<string, unknown> | undefined;
    activePageId?: string | undefined;
}>, z.ZodObject<{
    kind: z.ZodLiteral<"verify">;
    xml: z.ZodOptional<z.ZodString>;
    summaryXml: z.ZodOptional<z.ZodString>;
    refs: z.ZodOptional<z.ZodArray<z.ZodObject<{
        targetKind: z.ZodString;
        artifactId: z.ZodString;
        subId: z.ZodOptional<z.ZodString>;
        label: z.ZodOptional<z.ZodString>;
        group: z.ZodOptional<z.ZodString>;
        block: z.ZodOptional<z.ZodString>;
        frame: z.ZodOptional<z.ZodString>;
        to: z.ZodOptional<z.ZodString>;
        shot: z.ZodOptional<z.ZodString>;
        embed: z.ZodOptional<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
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
    }>, "many">>;
    approvedVariantHtml: z.ZodOptional<z.ZodString>;
    builtUrlOrHtml: z.ZodOptional<z.ZodString>;
    linkedArtifactIds: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
    claims: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        judge: z.ZodDefault<z.ZodEnum<["agent", "human"]>>;
        claim: z.ZodString;
        resultSummary: z.ZodOptional<z.ZodString>;
        copiedScalars: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        command: z.ZodOptional<z.ZodString>;
        from: z.ZodOptional<z.ZodString>;
        capturedAt: z.ZodOptional<z.ZodString>;
        status: z.ZodEnum<["verified", "failed", "unverified"]>;
        rawOutput: z.ZodOptional<z.ZodString>;
        outputSrc: z.ZodOptional<z.ZodString>;
        detailXml: z.ZodOptional<z.ZodString>;
        askText: z.ZodOptional<z.ZodString>;
        userVerdict: z.ZodDefault<z.ZodEnum<["pending", "pass", "reject", "waive"]>>;
        humanLockedRejected: z.ZodDefault<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
        status: "verified" | "failed" | "unverified";
        id: string;
        claim: string;
        from?: string | undefined;
        capturedAt?: string | undefined;
        judge?: "agent" | "human" | undefined;
        resultSummary?: string | undefined;
        copiedScalars?: string[] | undefined;
        command?: string | undefined;
        rawOutput?: string | undefined;
        outputSrc?: string | undefined;
        detailXml?: string | undefined;
        askText?: string | undefined;
        userVerdict?: "pending" | "pass" | "reject" | "waive" | undefined;
        humanLockedRejected?: boolean | undefined;
    }>, "many">>;
    gaps: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        title: z.ZodString;
        why: z.ZodString;
        needs: z.ZodString;
        waived: z.ZodDefault<z.ZodBoolean>;
    }, "strip", z.ZodTypeAny, {
        id: string;
        title: string;
        why: string;
        needs: string;
        waived: boolean;
    }, {
        id: string;
        title: string;
        why: string;
        needs: string;
        waived?: boolean | undefined;
    }>, "many">>;
    overallVerdict: z.ZodDefault<z.ZodEnum<["pending", "pass", "reject"]>>;
}, "strip", z.ZodTypeAny, {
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
}, {
    kind: "verify";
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
    linkedArtifactIds?: string[] | undefined;
    claims?: {
        status: "verified" | "failed" | "unverified";
        id: string;
        claim: string;
        from?: string | undefined;
        capturedAt?: string | undefined;
        judge?: "agent" | "human" | undefined;
        resultSummary?: string | undefined;
        copiedScalars?: string[] | undefined;
        command?: string | undefined;
        rawOutput?: string | undefined;
        outputSrc?: string | undefined;
        detailXml?: string | undefined;
        askText?: string | undefined;
        userVerdict?: "pending" | "pass" | "reject" | "waive" | undefined;
        humanLockedRejected?: boolean | undefined;
    }[] | undefined;
    gaps?: {
        id: string;
        title: string;
        why: string;
        needs: string;
        waived?: boolean | undefined;
    }[] | undefined;
    overallVerdict?: "pending" | "pass" | "reject" | undefined;
}>]>;
export type ArtifactPayload = z.infer<typeof ArtifactPayloadSchema>;
export type ArtifactPayloadInput = z.input<typeof ArtifactPayloadSchema>;
export declare const ArtifactSchema: z.ZodObject<{
    id: z.ZodString;
    sessionId: z.ZodString;
    title: z.ZodString;
    rev: z.ZodNumber;
    lastEditedBy: z.ZodDefault<z.ZodEnum<["user", "agent"]>>;
    updatedAt: z.ZodString;
    humanEditSeq: z.ZodDefault<z.ZodNumber>;
    agentAckedSeq: z.ZodDefault<z.ZodNumber>;
    pendingHumanChanges: z.ZodDefault<z.ZodArray<z.ZodObject<{
        seq: z.ZodNumber;
        targetType: z.ZodEnum<["slide", "slide_block", "slide_order", "doc_block", "whiteboard_scene", "artboard_tweak", "html_tweak"]>;
        targetId: z.ZodString;
        field: z.ZodString;
        previousValue: z.ZodOptional<z.ZodUnknown>;
        currentValue: z.ZodOptional<z.ZodUnknown>;
        editedAt: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        seq: number;
        targetType: "slide_block" | "slide" | "slide_order" | "doc_block" | "whiteboard_scene" | "artboard_tweak" | "html_tweak";
        targetId: string;
        field: string;
        editedAt: string;
        previousValue?: unknown;
        currentValue?: unknown;
    }, {
        seq: number;
        targetType: "slide_block" | "slide" | "slide_order" | "doc_block" | "whiteboard_scene" | "artboard_tweak" | "html_tweak";
        targetId: string;
        field: string;
        editedAt: string;
        previousValue?: unknown;
        currentValue?: unknown;
    }>, "many">>;
    diagnostics: z.ZodDefault<z.ZodObject<{
        staticIssues: z.ZodDefault<z.ZodArray<z.ZodObject<{
            code: z.ZodString;
            severity: z.ZodEnum<["error", "warning"]>;
            source: z.ZodEnum<["static", "browser"]>;
            location: z.ZodOptional<z.ZodString>;
            message: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            code: string;
            message: string;
            severity: "error" | "warning";
            source: "static" | "browser";
            location?: string | undefined;
        }, {
            code: string;
            message: string;
            severity: "error" | "warning";
            source: "static" | "browser";
            location?: string | undefined;
        }>, "many">>;
        runtimeIssues: z.ZodDefault<z.ZodArray<z.ZodObject<{
            code: z.ZodString;
            severity: z.ZodEnum<["error", "warning"]>;
            source: z.ZodEnum<["static", "browser"]>;
            location: z.ZodOptional<z.ZodString>;
            message: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            code: string;
            message: string;
            severity: "error" | "warning";
            source: "static" | "browser";
            location?: string | undefined;
        }, {
            code: string;
            message: string;
            severity: "error" | "warning";
            source: "static" | "browser";
            location?: string | undefined;
        }>, "many">>;
        browserCheckedRev: z.ZodDefault<z.ZodNumber>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
        staticIssues?: {
            code: string;
            message: string;
            severity: "error" | "warning";
            source: "static" | "browser";
            location?: string | undefined;
        }[] | undefined;
        runtimeIssues?: {
            code: string;
            message: string;
            severity: "error" | "warning";
            source: "static" | "browser";
            location?: string | undefined;
        }[] | undefined;
        browserCheckedRev?: number | undefined;
    }>>;
    payload: z.ZodDiscriminatedUnion<"kind", [z.ZodObject<{
        kind: z.ZodLiteral<"slides">;
        pptMaster: z.ZodOptional<z.ZodObject<{
            projectDir: z.ZodString;
            templateId: z.ZodOptional<z.ZodEnum<["clean-white", "business-blue", "dark-tech"]>>;
            assetBase: z.ZodString;
            snapshot: z.ZodString;
            exportReady: z.ZodBoolean;
            nativeChartsAndTables: z.ZodDefault<z.ZodBoolean>;
        }, "strip", z.ZodTypeAny, {
            projectDir: string;
            assetBase: string;
            snapshot: string;
            exportReady: boolean;
            nativeChartsAndTables: boolean;
            templateId?: "clean-white" | "business-blue" | "dark-tech" | undefined;
        }, {
            projectDir: string;
            assetBase: string;
            snapshot: string;
            exportReady: boolean;
            templateId?: "clean-white" | "business-blue" | "dark-tech" | undefined;
            nativeChartsAndTables?: boolean | undefined;
        }>>;
        xml: z.ZodOptional<z.ZodString>;
        aspectRatio: z.ZodDefault<z.ZodEnum<["16:9", "4:3"]>>;
        themePreset: z.ZodDefault<z.ZodEnum<["paper", "mono"]>>;
        theme: z.ZodDefault<z.ZodEnum<["auto", "light", "dark"]>>;
        accentColor: z.ZodDefault<z.ZodString>;
        defaultTransition: z.ZodDefault<z.ZodEnum<["view", "fade", "slide-left", "slide-up", "none"]>>;
        groups: z.ZodDefault<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            title: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            id: string;
            title: string;
        }, {
            id: string;
            title: string;
        }>, "many">>;
        slides: z.ZodDefault<z.ZodArray<z.ZodObject<{
            slideId: z.ZodString;
            sourceFile: z.ZodOptional<z.ZodString>;
            layout: z.ZodEnum<["cover", "section", "statement", "two_column", "image", "quote", "fact", "code", "metrics_grid", "end", "blank"]>;
            title: z.ZodOptional<z.ZodString>;
            groupId: z.ZodOptional<z.ZodString>;
            free: z.ZodDefault<z.ZodBoolean>;
            hidden: z.ZodDefault<z.ZodBoolean>;
            zoom: z.ZodOptional<z.ZodNumber>;
            transition: z.ZodOptional<z.ZodEnum<["view", "fade", "slide-left", "slide-up", "none"]>>;
            notes: z.ZodDefault<z.ZodString>;
            blocks: z.ZodArray<z.ZodObject<{
                blockId: z.ZodString;
                type: z.ZodEnum<["title", "subtitle", "label", "bullets", "text", "code", "magic_move", "callout", "metric", "quote", "mermaid", "math", "image", "html_embed", "artifact_embed"]>;
                content: z.ZodString;
                items: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                codeLang: z.ZodOptional<z.ZodString>;
                codeHighlightLines: z.ZodOptional<z.ZodString>;
                codeDiff: z.ZodOptional<z.ZodBoolean>;
                magicSteps: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
                embedTarget: z.ZodOptional<z.ZodObject<{
                    kind: z.ZodOptional<z.ZodString>;
                    artifactId: z.ZodString;
                    frame: z.ZodOptional<z.ZodString>;
                    subId: z.ZodOptional<z.ZodString>;
                }, "strip", z.ZodTypeAny, {
                    artifactId: string;
                    kind?: string | undefined;
                    frame?: string | undefined;
                    subId?: string | undefined;
                }, {
                    artifactId: string;
                    kind?: string | undefined;
                    frame?: string | undefined;
                    subId?: string | undefined;
                }>>;
                step: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodLiteral<"with">]>>;
                steps: z.ZodOptional<z.ZodBoolean>;
                morphKey: z.ZodOptional<z.ZodString>;
                slot: z.ZodDefault<z.ZodEnum<["header", "main", "left", "right", "footer"]>>;
                style: z.ZodOptional<z.ZodObject<{
                    x: z.ZodOptional<z.ZodNumber>;
                    y: z.ZodOptional<z.ZodNumber>;
                    w: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodLiteral<"fill">]>>;
                    h: z.ZodOptional<z.ZodNumber>;
                    fit: z.ZodOptional<z.ZodEnum<["clip", "shrink"]>>;
                    size: z.ZodOptional<z.ZodNumber>;
                    weight: z.ZodOptional<z.ZodNumber>;
                    font: z.ZodOptional<z.ZodString>;
                    leading: z.ZodOptional<z.ZodNumber>;
                    tracking: z.ZodOptional<z.ZodNumber>;
                    align: z.ZodOptional<z.ZodEnum<["left", "center", "right", "justify"]>>;
                    color: z.ZodOptional<z.ZodUnion<[z.ZodEnum<["paper", "surface", "ink", "muted", "faint", "accent", "info"]>, z.ZodString]>>;
                    pad: z.ZodOptional<z.ZodNumber>;
                    fill: z.ZodOptional<z.ZodUnion<[z.ZodEnum<["paper", "surface", "ink", "muted", "faint", "accent", "info"]>, z.ZodString]>>;
                    opacity: z.ZodOptional<z.ZodNumber>;
                    radius: z.ZodOptional<z.ZodNumber>;
                    border: z.ZodOptional<z.ZodEnum<["solid", "dashed", "dotted"]>>;
                    shadow: z.ZodOptional<z.ZodString>;
                }, "strip", z.ZodTypeAny, {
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
                }, {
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
                }>>;
            }, "strip", z.ZodTypeAny, {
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
            }, {
                type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
                blockId: string;
                content: string;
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
                slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
            }>, "many">;
        }, "strip", z.ZodTypeAny, {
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
        }, {
            slideId: string;
            layout: "code" | "quote" | "image" | "cover" | "section" | "statement" | "two_column" | "fact" | "metrics_grid" | "end" | "blank";
            blocks: {
                type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
                blockId: string;
                content: string;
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
                slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
            free?: boolean | undefined;
            hidden?: boolean | undefined;
            zoom?: number | undefined;
            transition?: "view" | "fade" | "slide-left" | "slide-up" | "none" | undefined;
            notes?: string | undefined;
        }>, "many">>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
        kind: "slides";
        slides?: {
            slideId: string;
            layout: "code" | "quote" | "image" | "cover" | "section" | "statement" | "two_column" | "fact" | "metrics_grid" | "end" | "blank";
            blocks: {
                type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
                blockId: string;
                content: string;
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
                slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
            free?: boolean | undefined;
            hidden?: boolean | undefined;
            zoom?: number | undefined;
            transition?: "view" | "fade" | "slide-left" | "slide-up" | "none" | undefined;
            notes?: string | undefined;
        }[] | undefined;
        pptMaster?: {
            projectDir: string;
            assetBase: string;
            snapshot: string;
            exportReady: boolean;
            templateId?: "clean-white" | "business-blue" | "dark-tech" | undefined;
            nativeChartsAndTables?: boolean | undefined;
        } | undefined;
        xml?: string | undefined;
        aspectRatio?: "16:9" | "4:3" | undefined;
        themePreset?: "paper" | "mono" | undefined;
        theme?: "auto" | "light" | "dark" | undefined;
        accentColor?: string | undefined;
        defaultTransition?: "view" | "fade" | "slide-left" | "slide-up" | "none" | undefined;
        groups?: {
            id: string;
            title: string;
        }[] | undefined;
    }>, z.ZodObject<{
        kind: z.ZodLiteral<"artboard">;
        prompt: z.ZodDefault<z.ZodString>;
        roundStatus: z.ZodDefault<z.ZodEnum<["draft", "submitted"]>>;
        sharedTokensCss: z.ZodOptional<z.ZodString>;
        activePage: z.ZodOptional<z.ZodString>;
        pages: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            name: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            id: string;
            name: string;
        }, {
            id: string;
            name: string;
        }>, "many">>;
        notes: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            kind: z.ZodDefault<z.ZodEnum<["title", "sticky", "condition"]>>;
            page: z.ZodOptional<z.ZodString>;
            x: z.ZodOptional<z.ZodNumber>;
            y: z.ZodOptional<z.ZodNumber>;
            text: z.ZodString;
            description: z.ZodOptional<z.ZodString>;
            color: z.ZodOptional<z.ZodString>;
            beside: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            kind: "title" | "sticky" | "condition";
            id: string;
            text: string;
            x?: number | undefined;
            y?: number | undefined;
            color?: string | undefined;
            page?: string | undefined;
            description?: string | undefined;
            beside?: string | undefined;
        }, {
            id: string;
            text: string;
            kind?: "title" | "sticky" | "condition" | undefined;
            x?: number | undefined;
            y?: number | undefined;
            color?: string | undefined;
            page?: string | undefined;
            description?: string | undefined;
            beside?: string | undefined;
        }>, "many">>;
        selectedVariantId: z.ZodOptional<z.ZodString>;
        variants: z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            title: z.ZodString;
            summary: z.ZodOptional<z.ZodString>;
            page: z.ZodOptional<z.ZodString>;
            recommended: z.ZodDefault<z.ZodBoolean>;
            deviceFrame: z.ZodDefault<z.ZodEnum<["desktop", "phone", "tablet", "component"]>>;
            w: z.ZodDefault<z.ZodNumber>;
            h: z.ZodDefault<z.ZodNumber>;
            x: z.ZodOptional<z.ZodNumber>;
            y: z.ZodOptional<z.ZodNumber>;
            html: z.ZodString;
            props: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
        }, "strip", z.ZodTypeAny, {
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
        }, {
            html: string;
            id: string;
            title: string;
            w?: number | undefined;
            h?: number | undefined;
            x?: number | undefined;
            y?: number | undefined;
            summary?: string | undefined;
            page?: string | undefined;
            recommended?: boolean | undefined;
            deviceFrame?: "desktop" | "phone" | "tablet" | "component" | undefined;
            props?: Record<string, unknown> | undefined;
        }>, "many">;
        groups: z.ZodDefault<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            title: z.ZodString;
            mode: z.ZodDefault<z.ZodEnum<["organize", "choose", "verify"]>>;
            variantIds: z.ZodArray<z.ZodString, "many">;
            recommendedVariantId: z.ZodOptional<z.ZodString>;
            selectedVariantId: z.ZodOptional<z.ZodString>;
            verdict: z.ZodOptional<z.ZodEnum<["pending", "pass", "reject"]>>;
            from: z.ZodOptional<z.ZodString>;
            capturedAt: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            id: string;
            title: string;
            mode: "verify" | "organize" | "choose";
            variantIds: string[];
            from?: string | undefined;
            recommendedVariantId?: string | undefined;
            selectedVariantId?: string | undefined;
            verdict?: "pending" | "pass" | "reject" | undefined;
            capturedAt?: string | undefined;
        }, {
            id: string;
            title: string;
            variantIds: string[];
            from?: string | undefined;
            mode?: "verify" | "organize" | "choose" | undefined;
            recommendedVariantId?: string | undefined;
            selectedVariantId?: string | undefined;
            verdict?: "pending" | "pass" | "reject" | undefined;
            capturedAt?: string | undefined;
        }>, "many">>;
        edges: z.ZodDefault<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            from: z.ZodString;
            to: z.ZodString;
            label: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            id: string;
            from: string;
            to: string;
            label?: string | undefined;
        }, {
            id: string;
            from: string;
            to: string;
            label?: string | undefined;
        }>, "many">>;
        conditions: z.ZodDefault<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            text: z.ZodString;
            x: z.ZodOptional<z.ZodNumber>;
            y: z.ZodOptional<z.ZodNumber>;
        }, "strip", z.ZodTypeAny, {
            id: string;
            text: string;
            x?: number | undefined;
            y?: number | undefined;
        }, {
            id: string;
            text: string;
            x?: number | undefined;
            y?: number | undefined;
        }>, "many">>;
        inspectorTweaks: z.ZodDefault<z.ZodArray<z.ZodObject<{
            variantId: z.ZodString;
            selector: z.ZodString;
            property: z.ZodString;
            fromValue: z.ZodString;
            toValue: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            variantId: string;
            selector: string;
            property: string;
            fromValue: string;
            toValue: string;
        }, {
            variantId: string;
            selector: string;
            property: string;
            fromValue: string;
            toValue: string;
        }>, "many">>;
        removedElements: z.ZodDefault<z.ZodArray<z.ZodObject<{
            variantId: z.ZodString;
            selector: z.ZodString;
            text: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            variantId: string;
            selector: string;
            text?: string | undefined;
        }, {
            variantId: string;
            selector: string;
            text?: string | undefined;
        }>, "many">>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
        kind: "artboard";
        variants: {
            html: string;
            id: string;
            title: string;
            w?: number | undefined;
            h?: number | undefined;
            x?: number | undefined;
            y?: number | undefined;
            summary?: string | undefined;
            page?: string | undefined;
            recommended?: boolean | undefined;
            deviceFrame?: "desktop" | "phone" | "tablet" | "component" | undefined;
            props?: Record<string, unknown> | undefined;
        }[];
        notes?: {
            id: string;
            text: string;
            kind?: "title" | "sticky" | "condition" | undefined;
            x?: number | undefined;
            y?: number | undefined;
            color?: string | undefined;
            page?: string | undefined;
            description?: string | undefined;
            beside?: string | undefined;
        }[] | undefined;
        groups?: {
            id: string;
            title: string;
            variantIds: string[];
            from?: string | undefined;
            mode?: "verify" | "organize" | "choose" | undefined;
            recommendedVariantId?: string | undefined;
            selectedVariantId?: string | undefined;
            verdict?: "pending" | "pass" | "reject" | undefined;
            capturedAt?: string | undefined;
        }[] | undefined;
        selectedVariantId?: string | undefined;
        prompt?: string | undefined;
        roundStatus?: "draft" | "submitted" | undefined;
        sharedTokensCss?: string | undefined;
        activePage?: string | undefined;
        pages?: {
            id: string;
            name: string;
        }[] | undefined;
        edges?: {
            id: string;
            from: string;
            to: string;
            label?: string | undefined;
        }[] | undefined;
        conditions?: {
            id: string;
            text: string;
            x?: number | undefined;
            y?: number | undefined;
        }[] | undefined;
        inspectorTweaks?: {
            variantId: string;
            selector: string;
            property: string;
            fromValue: string;
            toValue: string;
        }[] | undefined;
        removedElements?: {
            variantId: string;
            selector: string;
            text?: string | undefined;
        }[] | undefined;
    }>, z.ZodObject<{
        kind: z.ZodLiteral<"html">;
        html: z.ZodString;
        controlState: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodUnion<[z.ZodString, z.ZodNumber, z.ZodBoolean]>>>;
        tweakSchema: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodDiscriminatedUnion<"type", [z.ZodObject<{
            type: z.ZodLiteral<"color">;
            default: z.ZodString;
            label: z.ZodOptional<z.ZodString>;
            section: z.ZodOptional<z.ZodString>;
            options: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
        }, "strip", z.ZodTypeAny, {
            type: "color";
            default: string;
            options?: string[] | undefined;
            label?: string | undefined;
            section?: string | undefined;
        }, {
            type: "color";
            default: string;
            options?: string[] | undefined;
            label?: string | undefined;
            section?: string | undefined;
        }>, z.ZodObject<{
            type: z.ZodLiteral<"range">;
            default: z.ZodNumber;
            min: z.ZodNumber;
            max: z.ZodNumber;
            step: z.ZodDefault<z.ZodNumber>;
            label: z.ZodOptional<z.ZodString>;
            section: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            type: "range";
            min: number;
            max: number;
            step: number;
            default: number;
            label?: string | undefined;
            section?: string | undefined;
        }, {
            type: "range";
            min: number;
            max: number;
            default: number;
            step?: number | undefined;
            label?: string | undefined;
            section?: string | undefined;
        }>, z.ZodObject<{
            type: z.ZodLiteral<"number">;
            default: z.ZodNumber;
            min: z.ZodOptional<z.ZodNumber>;
            max: z.ZodOptional<z.ZodNumber>;
            step: z.ZodOptional<z.ZodNumber>;
            label: z.ZodOptional<z.ZodString>;
            section: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            type: "number";
            default: number;
            min?: number | undefined;
            max?: number | undefined;
            step?: number | undefined;
            label?: string | undefined;
            section?: string | undefined;
        }, {
            type: "number";
            default: number;
            min?: number | undefined;
            max?: number | undefined;
            step?: number | undefined;
            label?: string | undefined;
            section?: string | undefined;
        }>, z.ZodObject<{
            type: z.ZodLiteral<"boolean">;
            default: z.ZodBoolean;
            label: z.ZodOptional<z.ZodString>;
            section: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            type: "boolean";
            default: boolean;
            label?: string | undefined;
            section?: string | undefined;
        }, {
            type: "boolean";
            default: boolean;
            label?: string | undefined;
            section?: string | undefined;
        }>, z.ZodObject<{
            type: z.ZodLiteral<"enum">;
            default: z.ZodString;
            options: z.ZodArray<z.ZodUnion<[z.ZodString, z.ZodObject<{
                value: z.ZodString;
                label: z.ZodString;
            }, "strip", z.ZodTypeAny, {
                value: string;
                label: string;
            }, {
                value: string;
                label: string;
            }>]>, "many">;
            label: z.ZodOptional<z.ZodString>;
            section: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            options: (string | {
                value: string;
                label: string;
            })[];
            type: "enum";
            default: string;
            label?: string | undefined;
            section?: string | undefined;
        }, {
            options: (string | {
                value: string;
                label: string;
            })[];
            type: "enum";
            default: string;
            label?: string | undefined;
            section?: string | undefined;
        }>, z.ZodObject<{
            type: z.ZodLiteral<"text">;
            default: z.ZodString;
            label: z.ZodOptional<z.ZodString>;
            section: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            type: "text";
            default: string;
            label?: string | undefined;
            section?: string | undefined;
        }, {
            type: "text";
            default: string;
            label?: string | undefined;
            section?: string | undefined;
        }>]>>>;
        tweakValues: z.ZodDefault<z.ZodRecord<z.ZodString, z.ZodUnion<[z.ZodString, z.ZodNumber, z.ZodBoolean]>>>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
        html: string;
        kind: "html";
        controlState?: Record<string, string | number | boolean> | undefined;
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
            default: number;
            step?: number | undefined;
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
        tweakValues?: Record<string, string | number | boolean> | undefined;
    }>, z.ZodObject<{
        kind: z.ZodLiteral<"document">;
        xml: z.ZodString;
        blocks: z.ZodDefault<z.ZodArray<z.ZodObject<{
            blockId: z.ZodString;
            type: z.ZodEnum<["heading", "paragraph", "list", "checklist", "code", "mermaid", "math", "chart", "callout", "details", "steps", "table", "hr", "image", "footnote_section", "quote"]>;
            level: z.ZodOptional<z.ZodNumber>;
            markdown: z.ZodDefault<z.ZodString>;
            rawXml: z.ZodOptional<z.ZodString>;
            rawOuterXml: z.ZodOptional<z.ZodString>;
            summary: z.ZodOptional<z.ZodString>;
            detailsOpen: z.ZodOptional<z.ZodBoolean>;
            alertType: z.ZodOptional<z.ZodEnum<["note", "tip", "important", "warning", "caution"]>>;
            codeLang: z.ZodOptional<z.ZodString>;
            ordered: z.ZodOptional<z.ZodBoolean>;
            listStart: z.ZodOptional<z.ZodNumber>;
            listItems: z.ZodOptional<z.ZodArray<z.ZodObject<{
                checked: z.ZodOptional<z.ZodBoolean>;
                contentXml: z.ZodString;
            }, "strip", z.ZodTypeAny, {
                contentXml: string;
                checked?: boolean | undefined;
            }, {
                contentXml: string;
                checked?: boolean | undefined;
            }>, "many">>;
            chartSpec: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
            steps: z.ZodOptional<z.ZodArray<z.ZodObject<{
                id: z.ZodString;
                title: z.ZodString;
                bodyXml: z.ZodString;
            }, "strip", z.ZodTypeAny, {
                id: string;
                title: string;
                bodyXml: string;
            }, {
                id: string;
                title: string;
                bodyXml: string;
            }>, "many">>;
            tableRows: z.ZodOptional<z.ZodArray<z.ZodArray<z.ZodObject<{
                isHeader: z.ZodDefault<z.ZodBoolean>;
                contentXml: z.ZodString;
            }, "strip", z.ZodTypeAny, {
                isHeader: boolean;
                contentXml: string;
            }, {
                contentXml: string;
                isHeader?: boolean | undefined;
            }>, "many">, "many">>;
            footnotes: z.ZodOptional<z.ZodArray<z.ZodObject<{
                ref: z.ZodString;
                contentXml: z.ZodString;
            }, "strip", z.ZodTypeAny, {
                contentXml: string;
                ref: string;
            }, {
                contentXml: string;
                ref: string;
            }>, "many">>;
            imageSrc: z.ZodOptional<z.ZodString>;
            imageAlt: z.ZodOptional<z.ZodString>;
            imageWidth: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodString]>>;
            imageHeight: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodString]>>;
            imageCaption: z.ZodOptional<z.ZodString>;
            asks: z.ZodOptional<z.ZodArray<z.ZodObject<{
                askId: z.ZodString;
                prompt: z.ZodString;
                options: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    value: z.ZodString;
                    label: z.ZodString;
                }, "strip", z.ZodTypeAny, {
                    value: string;
                    label: string;
                }, {
                    value: string;
                    label: string;
                }>, "many">>;
                recommend: z.ZodOptional<z.ZodString>;
                chosenValue: z.ZodOptional<z.ZodString>;
                submitted: z.ZodDefault<z.ZodBoolean>;
            }, "strip", z.ZodTypeAny, {
                prompt: string;
                submitted: boolean;
                askId: string;
                options?: {
                    value: string;
                    label: string;
                }[] | undefined;
                recommend?: string | undefined;
                chosenValue?: string | undefined;
            }, {
                prompt: string;
                askId: string;
                options?: {
                    value: string;
                    label: string;
                }[] | undefined;
                submitted?: boolean | undefined;
                recommend?: string | undefined;
                chosenValue?: string | undefined;
            }>, "many">>;
            refs: z.ZodOptional<z.ZodArray<z.ZodObject<{
                targetKind: z.ZodString;
                artifactId: z.ZodString;
                subId: z.ZodOptional<z.ZodString>;
                label: z.ZodOptional<z.ZodString>;
                group: z.ZodOptional<z.ZodString>;
                block: z.ZodOptional<z.ZodString>;
                frame: z.ZodOptional<z.ZodString>;
                to: z.ZodOptional<z.ZodString>;
                shot: z.ZodOptional<z.ZodString>;
                embed: z.ZodOptional<z.ZodBoolean>;
            }, "strip", z.ZodTypeAny, {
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
            }, {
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
            }>, "many">>;
        }, "strip", z.ZodTypeAny, {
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
        }, {
            type: "code" | "quote" | "mermaid" | "callout" | "math" | "image" | "steps" | "heading" | "paragraph" | "list" | "checklist" | "chart" | "details" | "table" | "hr" | "footnote_section";
            blockId: string;
            codeLang?: string | undefined;
            steps?: {
                id: string;
                title: string;
                bodyXml: string;
            }[] | undefined;
            summary?: string | undefined;
            level?: number | undefined;
            markdown?: string | undefined;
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
                contentXml: string;
                isHeader?: boolean | undefined;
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
                askId: string;
                options?: {
                    value: string;
                    label: string;
                }[] | undefined;
                submitted?: boolean | undefined;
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
        }>, "many">>;
        embeddedWhiteboards: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
        kind: "document";
        xml: string;
        blocks?: {
            type: "code" | "quote" | "mermaid" | "callout" | "math" | "image" | "steps" | "heading" | "paragraph" | "list" | "checklist" | "chart" | "details" | "table" | "hr" | "footnote_section";
            blockId: string;
            codeLang?: string | undefined;
            steps?: {
                id: string;
                title: string;
                bodyXml: string;
            }[] | undefined;
            summary?: string | undefined;
            level?: number | undefined;
            markdown?: string | undefined;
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
                contentXml: string;
                isHeader?: boolean | undefined;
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
                askId: string;
                options?: {
                    value: string;
                    label: string;
                }[] | undefined;
                submitted?: boolean | undefined;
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
        }[] | undefined;
        embeddedWhiteboards?: Record<string, unknown> | undefined;
    }>, z.ZodObject<{
        kind: z.ZodLiteral<"whiteboard">;
        activePageId: z.ZodOptional<z.ZodString>;
        pages: z.ZodDefault<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            name: z.ZodString;
            scene: z.ZodRecord<z.ZodString, z.ZodUnknown>;
        }, "strip", z.ZodTypeAny, {
            id: string;
            name: string;
            scene: Record<string, unknown>;
        }, {
            id: string;
            name: string;
            scene: Record<string, unknown>;
        }>, "many">>;
        scene: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
    }, "strip", z.ZodTypeAny, {
        kind: "whiteboard";
        pages: {
            id: string;
            name: string;
            scene: Record<string, unknown>;
        }[];
        scene?: Record<string, unknown> | undefined;
        activePageId?: string | undefined;
    }, {
        kind: "whiteboard";
        pages?: {
            id: string;
            name: string;
            scene: Record<string, unknown>;
        }[] | undefined;
        scene?: Record<string, unknown> | undefined;
        activePageId?: string | undefined;
    }>, z.ZodObject<{
        kind: z.ZodLiteral<"verify">;
        xml: z.ZodOptional<z.ZodString>;
        summaryXml: z.ZodOptional<z.ZodString>;
        refs: z.ZodOptional<z.ZodArray<z.ZodObject<{
            targetKind: z.ZodString;
            artifactId: z.ZodString;
            subId: z.ZodOptional<z.ZodString>;
            label: z.ZodOptional<z.ZodString>;
            group: z.ZodOptional<z.ZodString>;
            block: z.ZodOptional<z.ZodString>;
            frame: z.ZodOptional<z.ZodString>;
            to: z.ZodOptional<z.ZodString>;
            shot: z.ZodOptional<z.ZodString>;
            embed: z.ZodOptional<z.ZodBoolean>;
        }, "strip", z.ZodTypeAny, {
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
        }, {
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
        }>, "many">>;
        approvedVariantHtml: z.ZodOptional<z.ZodString>;
        builtUrlOrHtml: z.ZodOptional<z.ZodString>;
        linkedArtifactIds: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
        claims: z.ZodDefault<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            judge: z.ZodDefault<z.ZodEnum<["agent", "human"]>>;
            claim: z.ZodString;
            resultSummary: z.ZodOptional<z.ZodString>;
            copiedScalars: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
            command: z.ZodOptional<z.ZodString>;
            from: z.ZodOptional<z.ZodString>;
            capturedAt: z.ZodOptional<z.ZodString>;
            status: z.ZodEnum<["verified", "failed", "unverified"]>;
            rawOutput: z.ZodOptional<z.ZodString>;
            outputSrc: z.ZodOptional<z.ZodString>;
            detailXml: z.ZodOptional<z.ZodString>;
            askText: z.ZodOptional<z.ZodString>;
            userVerdict: z.ZodDefault<z.ZodEnum<["pending", "pass", "reject", "waive"]>>;
            humanLockedRejected: z.ZodDefault<z.ZodBoolean>;
        }, "strip", z.ZodTypeAny, {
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
        }, {
            status: "verified" | "failed" | "unverified";
            id: string;
            claim: string;
            from?: string | undefined;
            capturedAt?: string | undefined;
            judge?: "agent" | "human" | undefined;
            resultSummary?: string | undefined;
            copiedScalars?: string[] | undefined;
            command?: string | undefined;
            rawOutput?: string | undefined;
            outputSrc?: string | undefined;
            detailXml?: string | undefined;
            askText?: string | undefined;
            userVerdict?: "pending" | "pass" | "reject" | "waive" | undefined;
            humanLockedRejected?: boolean | undefined;
        }>, "many">>;
        gaps: z.ZodDefault<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            title: z.ZodString;
            why: z.ZodString;
            needs: z.ZodString;
            waived: z.ZodDefault<z.ZodBoolean>;
        }, "strip", z.ZodTypeAny, {
            id: string;
            title: string;
            why: string;
            needs: string;
            waived: boolean;
        }, {
            id: string;
            title: string;
            why: string;
            needs: string;
            waived?: boolean | undefined;
        }>, "many">>;
        overallVerdict: z.ZodDefault<z.ZodEnum<["pending", "pass", "reject"]>>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
        kind: "verify";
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
        linkedArtifactIds?: string[] | undefined;
        claims?: {
            status: "verified" | "failed" | "unverified";
            id: string;
            claim: string;
            from?: string | undefined;
            capturedAt?: string | undefined;
            judge?: "agent" | "human" | undefined;
            resultSummary?: string | undefined;
            copiedScalars?: string[] | undefined;
            command?: string | undefined;
            rawOutput?: string | undefined;
            outputSrc?: string | undefined;
            detailXml?: string | undefined;
            askText?: string | undefined;
            userVerdict?: "pending" | "pass" | "reject" | "waive" | undefined;
            humanLockedRejected?: boolean | undefined;
        }[] | undefined;
        gaps?: {
            id: string;
            title: string;
            why: string;
            needs: string;
            waived?: boolean | undefined;
        }[] | undefined;
        overallVerdict?: "pending" | "pass" | "reject" | undefined;
    }>]>;
    comments: z.ZodDefault<z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        author: z.ZodEnum<["user", "agent"]>;
        anchor: z.ZodDiscriminatedUnion<"kind", [z.ZodObject<{
            kind: z.ZodLiteral<"slide_block">;
            slideId: z.ZodString;
            blockIds: z.ZodDefault<z.ZodArray<z.ZodString, "many">>;
            xRatio: z.ZodOptional<z.ZodNumber>;
            yRatio: z.ZodOptional<z.ZodNumber>;
            quote: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            kind: "slide_block";
            slideId: string;
            blockIds: string[];
            quote?: string | undefined;
            xRatio?: number | undefined;
            yRatio?: number | undefined;
        }, {
            kind: "slide_block";
            slideId: string;
            quote?: string | undefined;
            blockIds?: string[] | undefined;
            xRatio?: number | undefined;
            yRatio?: number | undefined;
        }>, z.ZodObject<{
            kind: z.ZodLiteral<"element">;
            variantId: z.ZodString;
            selector: z.ZodString;
            reactComponent: z.ZodOptional<z.ZodString>;
            sourceLocation: z.ZodOptional<z.ZodObject<{
                file: z.ZodString;
                line: z.ZodOptional<z.ZodNumber>;
            }, "strip", z.ZodTypeAny, {
                file: string;
                line?: number | undefined;
            }, {
                file: string;
                line?: number | undefined;
            }>>;
            xRatio: z.ZodNumber;
            yRatio: z.ZodNumber;
            quote: z.ZodOptional<z.ZodString>;
            html: z.ZodOptional<z.ZodObject<{
                route: z.ZodString;
                viewport: z.ZodObject<{
                    w: z.ZodNumber;
                    h: z.ZodNumber;
                }, "strip", z.ZodTypeAny, {
                    w: number;
                    h: number;
                }, {
                    w: number;
                    h: number;
                }>;
                rect: z.ZodOptional<z.ZodObject<{
                    x: z.ZodNumber;
                    y: z.ZodNumber;
                    w: z.ZodNumber;
                    h: z.ZodNumber;
                }, "strip", z.ZodTypeAny, {
                    w: number;
                    h: number;
                    x: number;
                    y: number;
                }, {
                    w: number;
                    h: number;
                    x: number;
                    y: number;
                }>>;
                tag: z.ZodOptional<z.ZodString>;
            }, "strip", z.ZodTypeAny, {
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
            }, {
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
            }>>;
        }, "strip", z.ZodTypeAny, {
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
        }, {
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
        }>, z.ZodObject<{
            kind: z.ZodLiteral<"html_page">;
            route: z.ZodString;
            viewport: z.ZodObject<{
                w: z.ZodNumber;
                h: z.ZodNumber;
            }, "strip", z.ZodTypeAny, {
                w: number;
                h: number;
            }, {
                w: number;
                h: number;
            }>;
        }, "strip", z.ZodTypeAny, {
            kind: "html_page";
            route: string;
            viewport: {
                w: number;
                h: number;
            };
        }, {
            kind: "html_page";
            route: string;
            viewport: {
                w: number;
                h: number;
            };
        }>, z.ZodObject<{
            kind: z.ZodLiteral<"block">;
            blockId: z.ZodString;
            quote: z.ZodOptional<z.ZodString>;
            textOffset: z.ZodOptional<z.ZodNumber>;
            textRanges: z.ZodOptional<z.ZodArray<z.ZodObject<{
                blockId: z.ZodString;
                quote: z.ZodString;
                start: z.ZodNumber;
            }, "strip", z.ZodTypeAny, {
                blockId: string;
                quote: string;
                start: number;
            }, {
                blockId: string;
                quote: string;
                start: number;
            }>, "many">>;
            diagram: z.ZodOptional<z.ZodDiscriminatedUnion<"kind", [z.ZodObject<{
                kind: z.ZodLiteral<"node">;
                id: z.ZodString;
            }, "strip", z.ZodTypeAny, {
                kind: "node";
                id: string;
            }, {
                kind: "node";
                id: string;
            }>, z.ZodObject<{
                kind: z.ZodLiteral<"edge">;
                from: z.ZodString;
                to: z.ZodString;
                index: z.ZodNumber;
            }, "strip", z.ZodTypeAny, {
                kind: "edge";
                from: string;
                to: string;
                index: number;
            }, {
                kind: "edge";
                from: string;
                to: string;
                index: number;
            }>]>>;
            target: z.ZodOptional<z.ZodDiscriminatedUnion<"kind", [z.ZodObject<{
                kind: z.ZodLiteral<"mermaid">;
                elementId: z.ZodString;
            }, "strip", z.ZodTypeAny, {
                kind: "mermaid";
                elementId: string;
            }, {
                kind: "mermaid";
                elementId: string;
            }>, z.ZodObject<{
                kind: z.ZodLiteral<"whiteboard">;
                artifactId: z.ZodString;
                frameId: z.ZodOptional<z.ZodString>;
                elementId: z.ZodString;
            }, "strip", z.ZodTypeAny, {
                kind: "whiteboard";
                elementId: string;
                artifactId: string;
                frameId?: string | undefined;
            }, {
                kind: "whiteboard";
                elementId: string;
                artifactId: string;
                frameId?: string | undefined;
            }>]>>;
        }, "strip", z.ZodTypeAny, {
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
        }, {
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
        }>, z.ZodObject<{
            kind: z.ZodLiteral<"whiteboard_node">;
            pageId: z.ZodString;
            elementId: z.ZodOptional<z.ZodString>;
            elements: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
            revs: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodNumber>>;
            x: z.ZodOptional<z.ZodNumber>;
            y: z.ZodOptional<z.ZodNumber>;
            quote: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            kind: "whiteboard_node";
            pageId: string;
            quote?: string | undefined;
            x?: number | undefined;
            y?: number | undefined;
            elementId?: string | undefined;
            elements?: string[] | undefined;
            revs?: Record<string, number> | undefined;
        }, {
            kind: "whiteboard_node";
            pageId: string;
            quote?: string | undefined;
            x?: number | undefined;
            y?: number | undefined;
            elementId?: string | undefined;
            elements?: string[] | undefined;
            revs?: Record<string, number> | undefined;
        }>, z.ZodObject<{
            kind: z.ZodLiteral<"verify_item">;
            itemId: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            kind: "verify_item";
            itemId: string;
        }, {
            kind: "verify_item";
            itemId: string;
        }>]>;
        body: z.ZodString;
        status: z.ZodDefault<z.ZodEnum<["open", "resolved"]>>;
        waitingOn: z.ZodDefault<z.ZodEnum<["agent", "human"]>>;
        unreadByAgent: z.ZodDefault<z.ZodBoolean>;
        orphan: z.ZodDefault<z.ZodBoolean>;
        createdAt: z.ZodString;
        updatedAt: z.ZodString;
        replies: z.ZodDefault<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            author: z.ZodEnum<["user", "agent"]>;
            body: z.ZodString;
            createdAt: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            id: string;
            author: "user" | "agent";
            body: string;
            createdAt: string;
        }, {
            id: string;
            author: "user" | "agent";
            body: string;
            createdAt: string;
        }>, "many">>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
        id: string;
        author: "user" | "agent";
        body: string;
        createdAt: string;
        anchor: {
            kind: "slide_block";
            slideId: string;
            quote?: string | undefined;
            blockIds?: string[] | undefined;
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
        updatedAt: string;
        status?: "open" | "resolved" | undefined;
        waitingOn?: "agent" | "human" | undefined;
        unreadByAgent?: boolean | undefined;
        orphan?: boolean | undefined;
        replies?: {
            id: string;
            author: "user" | "agent";
            body: string;
            createdAt: string;
        }[] | undefined;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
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
}, {
    id: string;
    updatedAt: string;
    title: string;
    sessionId: string;
    rev: number;
    payload: {
        kind: "slides";
        slides?: {
            slideId: string;
            layout: "code" | "quote" | "image" | "cover" | "section" | "statement" | "two_column" | "fact" | "metrics_grid" | "end" | "blank";
            blocks: {
                type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
                blockId: string;
                content: string;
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
                slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
            free?: boolean | undefined;
            hidden?: boolean | undefined;
            zoom?: number | undefined;
            transition?: "view" | "fade" | "slide-left" | "slide-up" | "none" | undefined;
            notes?: string | undefined;
        }[] | undefined;
        pptMaster?: {
            projectDir: string;
            assetBase: string;
            snapshot: string;
            exportReady: boolean;
            templateId?: "clean-white" | "business-blue" | "dark-tech" | undefined;
            nativeChartsAndTables?: boolean | undefined;
        } | undefined;
        xml?: string | undefined;
        aspectRatio?: "16:9" | "4:3" | undefined;
        themePreset?: "paper" | "mono" | undefined;
        theme?: "auto" | "light" | "dark" | undefined;
        accentColor?: string | undefined;
        defaultTransition?: "view" | "fade" | "slide-left" | "slide-up" | "none" | undefined;
        groups?: {
            id: string;
            title: string;
        }[] | undefined;
    } | {
        kind: "artboard";
        variants: {
            html: string;
            id: string;
            title: string;
            w?: number | undefined;
            h?: number | undefined;
            x?: number | undefined;
            y?: number | undefined;
            summary?: string | undefined;
            page?: string | undefined;
            recommended?: boolean | undefined;
            deviceFrame?: "desktop" | "phone" | "tablet" | "component" | undefined;
            props?: Record<string, unknown> | undefined;
        }[];
        notes?: {
            id: string;
            text: string;
            kind?: "title" | "sticky" | "condition" | undefined;
            x?: number | undefined;
            y?: number | undefined;
            color?: string | undefined;
            page?: string | undefined;
            description?: string | undefined;
            beside?: string | undefined;
        }[] | undefined;
        groups?: {
            id: string;
            title: string;
            variantIds: string[];
            from?: string | undefined;
            mode?: "verify" | "organize" | "choose" | undefined;
            recommendedVariantId?: string | undefined;
            selectedVariantId?: string | undefined;
            verdict?: "pending" | "pass" | "reject" | undefined;
            capturedAt?: string | undefined;
        }[] | undefined;
        selectedVariantId?: string | undefined;
        prompt?: string | undefined;
        roundStatus?: "draft" | "submitted" | undefined;
        sharedTokensCss?: string | undefined;
        activePage?: string | undefined;
        pages?: {
            id: string;
            name: string;
        }[] | undefined;
        edges?: {
            id: string;
            from: string;
            to: string;
            label?: string | undefined;
        }[] | undefined;
        conditions?: {
            id: string;
            text: string;
            x?: number | undefined;
            y?: number | undefined;
        }[] | undefined;
        inspectorTweaks?: {
            variantId: string;
            selector: string;
            property: string;
            fromValue: string;
            toValue: string;
        }[] | undefined;
        removedElements?: {
            variantId: string;
            selector: string;
            text?: string | undefined;
        }[] | undefined;
    } | {
        html: string;
        kind: "html";
        controlState?: Record<string, string | number | boolean> | undefined;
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
            default: number;
            step?: number | undefined;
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
        tweakValues?: Record<string, string | number | boolean> | undefined;
    } | {
        kind: "document";
        xml: string;
        blocks?: {
            type: "code" | "quote" | "mermaid" | "callout" | "math" | "image" | "steps" | "heading" | "paragraph" | "list" | "checklist" | "chart" | "details" | "table" | "hr" | "footnote_section";
            blockId: string;
            codeLang?: string | undefined;
            steps?: {
                id: string;
                title: string;
                bodyXml: string;
            }[] | undefined;
            summary?: string | undefined;
            level?: number | undefined;
            markdown?: string | undefined;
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
                contentXml: string;
                isHeader?: boolean | undefined;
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
                askId: string;
                options?: {
                    value: string;
                    label: string;
                }[] | undefined;
                submitted?: boolean | undefined;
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
        }[] | undefined;
        embeddedWhiteboards?: Record<string, unknown> | undefined;
    } | {
        kind: "whiteboard";
        pages?: {
            id: string;
            name: string;
            scene: Record<string, unknown>;
        }[] | undefined;
        scene?: Record<string, unknown> | undefined;
        activePageId?: string | undefined;
    } | {
        kind: "verify";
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
        linkedArtifactIds?: string[] | undefined;
        claims?: {
            status: "verified" | "failed" | "unverified";
            id: string;
            claim: string;
            from?: string | undefined;
            capturedAt?: string | undefined;
            judge?: "agent" | "human" | undefined;
            resultSummary?: string | undefined;
            copiedScalars?: string[] | undefined;
            command?: string | undefined;
            rawOutput?: string | undefined;
            outputSrc?: string | undefined;
            detailXml?: string | undefined;
            askText?: string | undefined;
            userVerdict?: "pending" | "pass" | "reject" | "waive" | undefined;
            humanLockedRejected?: boolean | undefined;
        }[] | undefined;
        gaps?: {
            id: string;
            title: string;
            why: string;
            needs: string;
            waived?: boolean | undefined;
        }[] | undefined;
        overallVerdict?: "pending" | "pass" | "reject" | undefined;
    };
    lastEditedBy?: "user" | "agent" | undefined;
    humanEditSeq?: number | undefined;
    agentAckedSeq?: number | undefined;
    pendingHumanChanges?: {
        seq: number;
        targetType: "slide_block" | "slide" | "slide_order" | "doc_block" | "whiteboard_scene" | "artboard_tweak" | "html_tweak";
        targetId: string;
        field: string;
        editedAt: string;
        previousValue?: unknown;
        currentValue?: unknown;
    }[] | undefined;
    diagnostics?: {
        staticIssues?: {
            code: string;
            message: string;
            severity: "error" | "warning";
            source: "static" | "browser";
            location?: string | undefined;
        }[] | undefined;
        runtimeIssues?: {
            code: string;
            message: string;
            severity: "error" | "warning";
            source: "static" | "browser";
            location?: string | undefined;
        }[] | undefined;
        browserCheckedRev?: number | undefined;
    } | undefined;
    comments?: {
        id: string;
        author: "user" | "agent";
        body: string;
        createdAt: string;
        anchor: {
            kind: "slide_block";
            slideId: string;
            quote?: string | undefined;
            blockIds?: string[] | undefined;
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
        updatedAt: string;
        status?: "open" | "resolved" | undefined;
        waitingOn?: "agent" | "human" | undefined;
        unreadByAgent?: boolean | undefined;
        orphan?: boolean | undefined;
        replies?: {
            id: string;
            author: "user" | "agent";
            body: string;
            createdAt: string;
        }[] | undefined;
    }[] | undefined;
}>;
export type Artifact = z.infer<typeof ArtifactSchema>;
export declare const SlidePatchOpSchema: z.ZodDiscriminatedUnion<"op", [z.ZodObject<{
    op: z.ZodLiteral<"replaceSlide">;
    slide: z.ZodObject<{
        slideId: z.ZodString;
        sourceFile: z.ZodOptional<z.ZodString>;
        layout: z.ZodEnum<["cover", "section", "statement", "two_column", "image", "quote", "fact", "code", "metrics_grid", "end", "blank"]>;
        title: z.ZodOptional<z.ZodString>;
        groupId: z.ZodOptional<z.ZodString>;
        free: z.ZodDefault<z.ZodBoolean>;
        hidden: z.ZodDefault<z.ZodBoolean>;
        zoom: z.ZodOptional<z.ZodNumber>;
        transition: z.ZodOptional<z.ZodEnum<["view", "fade", "slide-left", "slide-up", "none"]>>;
        notes: z.ZodDefault<z.ZodString>;
        blocks: z.ZodArray<z.ZodObject<{
            blockId: z.ZodString;
            type: z.ZodEnum<["title", "subtitle", "label", "bullets", "text", "code", "magic_move", "callout", "metric", "quote", "mermaid", "math", "image", "html_embed", "artifact_embed"]>;
            content: z.ZodString;
            items: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
            codeLang: z.ZodOptional<z.ZodString>;
            codeHighlightLines: z.ZodOptional<z.ZodString>;
            codeDiff: z.ZodOptional<z.ZodBoolean>;
            magicSteps: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
            embedTarget: z.ZodOptional<z.ZodObject<{
                kind: z.ZodOptional<z.ZodString>;
                artifactId: z.ZodString;
                frame: z.ZodOptional<z.ZodString>;
                subId: z.ZodOptional<z.ZodString>;
            }, "strip", z.ZodTypeAny, {
                artifactId: string;
                kind?: string | undefined;
                frame?: string | undefined;
                subId?: string | undefined;
            }, {
                artifactId: string;
                kind?: string | undefined;
                frame?: string | undefined;
                subId?: string | undefined;
            }>>;
            step: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodLiteral<"with">]>>;
            steps: z.ZodOptional<z.ZodBoolean>;
            morphKey: z.ZodOptional<z.ZodString>;
            slot: z.ZodDefault<z.ZodEnum<["header", "main", "left", "right", "footer"]>>;
            style: z.ZodOptional<z.ZodObject<{
                x: z.ZodOptional<z.ZodNumber>;
                y: z.ZodOptional<z.ZodNumber>;
                w: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodLiteral<"fill">]>>;
                h: z.ZodOptional<z.ZodNumber>;
                fit: z.ZodOptional<z.ZodEnum<["clip", "shrink"]>>;
                size: z.ZodOptional<z.ZodNumber>;
                weight: z.ZodOptional<z.ZodNumber>;
                font: z.ZodOptional<z.ZodString>;
                leading: z.ZodOptional<z.ZodNumber>;
                tracking: z.ZodOptional<z.ZodNumber>;
                align: z.ZodOptional<z.ZodEnum<["left", "center", "right", "justify"]>>;
                color: z.ZodOptional<z.ZodUnion<[z.ZodEnum<["paper", "surface", "ink", "muted", "faint", "accent", "info"]>, z.ZodString]>>;
                pad: z.ZodOptional<z.ZodNumber>;
                fill: z.ZodOptional<z.ZodUnion<[z.ZodEnum<["paper", "surface", "ink", "muted", "faint", "accent", "info"]>, z.ZodString]>>;
                opacity: z.ZodOptional<z.ZodNumber>;
                radius: z.ZodOptional<z.ZodNumber>;
                border: z.ZodOptional<z.ZodEnum<["solid", "dashed", "dotted"]>>;
                shadow: z.ZodOptional<z.ZodString>;
            }, "strip", z.ZodTypeAny, {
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
            }, {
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
            }>>;
        }, "strip", z.ZodTypeAny, {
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
        }, {
            type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
            blockId: string;
            content: string;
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
            slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
        }>, "many">;
    }, "strip", z.ZodTypeAny, {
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
    }, {
        slideId: string;
        layout: "code" | "quote" | "image" | "cover" | "section" | "statement" | "two_column" | "fact" | "metrics_grid" | "end" | "blank";
        blocks: {
            type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
            blockId: string;
            content: string;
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
            slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
        free?: boolean | undefined;
        hidden?: boolean | undefined;
        zoom?: number | undefined;
        transition?: "view" | "fade" | "slide-left" | "slide-up" | "none" | undefined;
        notes?: string | undefined;
    }>;
}, "strip", z.ZodTypeAny, {
    slide: {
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
    };
    op: "replaceSlide";
}, {
    slide: {
        slideId: string;
        layout: "code" | "quote" | "image" | "cover" | "section" | "statement" | "two_column" | "fact" | "metrics_grid" | "end" | "blank";
        blocks: {
            type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
            blockId: string;
            content: string;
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
            slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
        free?: boolean | undefined;
        hidden?: boolean | undefined;
        zoom?: number | undefined;
        transition?: "view" | "fade" | "slide-left" | "slide-up" | "none" | undefined;
        notes?: string | undefined;
    };
    op: "replaceSlide";
}>, z.ZodObject<{
    op: z.ZodLiteral<"insertSlideAfter">;
    afterSlideId: z.ZodNullable<z.ZodString>;
    slide: z.ZodObject<{
        slideId: z.ZodString;
        sourceFile: z.ZodOptional<z.ZodString>;
        layout: z.ZodEnum<["cover", "section", "statement", "two_column", "image", "quote", "fact", "code", "metrics_grid", "end", "blank"]>;
        title: z.ZodOptional<z.ZodString>;
        groupId: z.ZodOptional<z.ZodString>;
        free: z.ZodDefault<z.ZodBoolean>;
        hidden: z.ZodDefault<z.ZodBoolean>;
        zoom: z.ZodOptional<z.ZodNumber>;
        transition: z.ZodOptional<z.ZodEnum<["view", "fade", "slide-left", "slide-up", "none"]>>;
        notes: z.ZodDefault<z.ZodString>;
        blocks: z.ZodArray<z.ZodObject<{
            blockId: z.ZodString;
            type: z.ZodEnum<["title", "subtitle", "label", "bullets", "text", "code", "magic_move", "callout", "metric", "quote", "mermaid", "math", "image", "html_embed", "artifact_embed"]>;
            content: z.ZodString;
            items: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
            codeLang: z.ZodOptional<z.ZodString>;
            codeHighlightLines: z.ZodOptional<z.ZodString>;
            codeDiff: z.ZodOptional<z.ZodBoolean>;
            magicSteps: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
            embedTarget: z.ZodOptional<z.ZodObject<{
                kind: z.ZodOptional<z.ZodString>;
                artifactId: z.ZodString;
                frame: z.ZodOptional<z.ZodString>;
                subId: z.ZodOptional<z.ZodString>;
            }, "strip", z.ZodTypeAny, {
                artifactId: string;
                kind?: string | undefined;
                frame?: string | undefined;
                subId?: string | undefined;
            }, {
                artifactId: string;
                kind?: string | undefined;
                frame?: string | undefined;
                subId?: string | undefined;
            }>>;
            step: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodLiteral<"with">]>>;
            steps: z.ZodOptional<z.ZodBoolean>;
            morphKey: z.ZodOptional<z.ZodString>;
            slot: z.ZodDefault<z.ZodEnum<["header", "main", "left", "right", "footer"]>>;
            style: z.ZodOptional<z.ZodObject<{
                x: z.ZodOptional<z.ZodNumber>;
                y: z.ZodOptional<z.ZodNumber>;
                w: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodLiteral<"fill">]>>;
                h: z.ZodOptional<z.ZodNumber>;
                fit: z.ZodOptional<z.ZodEnum<["clip", "shrink"]>>;
                size: z.ZodOptional<z.ZodNumber>;
                weight: z.ZodOptional<z.ZodNumber>;
                font: z.ZodOptional<z.ZodString>;
                leading: z.ZodOptional<z.ZodNumber>;
                tracking: z.ZodOptional<z.ZodNumber>;
                align: z.ZodOptional<z.ZodEnum<["left", "center", "right", "justify"]>>;
                color: z.ZodOptional<z.ZodUnion<[z.ZodEnum<["paper", "surface", "ink", "muted", "faint", "accent", "info"]>, z.ZodString]>>;
                pad: z.ZodOptional<z.ZodNumber>;
                fill: z.ZodOptional<z.ZodUnion<[z.ZodEnum<["paper", "surface", "ink", "muted", "faint", "accent", "info"]>, z.ZodString]>>;
                opacity: z.ZodOptional<z.ZodNumber>;
                radius: z.ZodOptional<z.ZodNumber>;
                border: z.ZodOptional<z.ZodEnum<["solid", "dashed", "dotted"]>>;
                shadow: z.ZodOptional<z.ZodString>;
            }, "strip", z.ZodTypeAny, {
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
            }, {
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
            }>>;
        }, "strip", z.ZodTypeAny, {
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
        }, {
            type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
            blockId: string;
            content: string;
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
            slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
        }>, "many">;
    }, "strip", z.ZodTypeAny, {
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
    }, {
        slideId: string;
        layout: "code" | "quote" | "image" | "cover" | "section" | "statement" | "two_column" | "fact" | "metrics_grid" | "end" | "blank";
        blocks: {
            type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
            blockId: string;
            content: string;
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
            slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
        free?: boolean | undefined;
        hidden?: boolean | undefined;
        zoom?: number | undefined;
        transition?: "view" | "fade" | "slide-left" | "slide-up" | "none" | undefined;
        notes?: string | undefined;
    }>;
}, "strip", z.ZodTypeAny, {
    slide: {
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
    };
    op: "insertSlideAfter";
    afterSlideId: string | null;
}, {
    slide: {
        slideId: string;
        layout: "code" | "quote" | "image" | "cover" | "section" | "statement" | "two_column" | "fact" | "metrics_grid" | "end" | "blank";
        blocks: {
            type: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed";
            blockId: string;
            content: string;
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
            slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
        free?: boolean | undefined;
        hidden?: boolean | undefined;
        zoom?: number | undefined;
        transition?: "view" | "fade" | "slide-left" | "slide-up" | "none" | undefined;
        notes?: string | undefined;
    };
    op: "insertSlideAfter";
    afterSlideId: string | null;
}>, z.ZodObject<{
    op: z.ZodLiteral<"deleteSlide">;
    slideId: z.ZodString;
}, "strip", z.ZodTypeAny, {
    slideId: string;
    op: "deleteSlide";
}, {
    slideId: string;
    op: "deleteSlide";
}>, z.ZodObject<{
    op: z.ZodLiteral<"reorderSlides">;
    slideIds: z.ZodArray<z.ZodString, "many">;
}, "strip", z.ZodTypeAny, {
    op: "reorderSlides";
    slideIds: string[];
}, {
    op: "reorderSlides";
    slideIds: string[];
}>, z.ZodObject<{
    op: z.ZodLiteral<"patchBlock">;
    slideId: z.ZodString;
    blockId: z.ZodString;
    patch: z.ZodObject<Omit<{
        blockId: z.ZodOptional<z.ZodString>;
        type: z.ZodOptional<z.ZodEnum<["title", "subtitle", "label", "bullets", "text", "code", "magic_move", "callout", "metric", "quote", "mermaid", "math", "image", "html_embed", "artifact_embed"]>>;
        content: z.ZodOptional<z.ZodString>;
        items: z.ZodOptional<z.ZodOptional<z.ZodArray<z.ZodString, "many">>>;
        codeLang: z.ZodOptional<z.ZodOptional<z.ZodString>>;
        codeHighlightLines: z.ZodOptional<z.ZodOptional<z.ZodString>>;
        codeDiff: z.ZodOptional<z.ZodOptional<z.ZodBoolean>>;
        magicSteps: z.ZodOptional<z.ZodOptional<z.ZodArray<z.ZodString, "many">>>;
        embedTarget: z.ZodOptional<z.ZodOptional<z.ZodObject<{
            kind: z.ZodOptional<z.ZodString>;
            artifactId: z.ZodString;
            frame: z.ZodOptional<z.ZodString>;
            subId: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            artifactId: string;
            kind?: string | undefined;
            frame?: string | undefined;
            subId?: string | undefined;
        }, {
            artifactId: string;
            kind?: string | undefined;
            frame?: string | undefined;
            subId?: string | undefined;
        }>>>;
        step: z.ZodOptional<z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodLiteral<"with">]>>>;
        steps: z.ZodOptional<z.ZodOptional<z.ZodBoolean>>;
        morphKey: z.ZodOptional<z.ZodOptional<z.ZodString>>;
        slot: z.ZodOptional<z.ZodDefault<z.ZodEnum<["header", "main", "left", "right", "footer"]>>>;
        style: z.ZodOptional<z.ZodOptional<z.ZodObject<{
            x: z.ZodOptional<z.ZodNumber>;
            y: z.ZodOptional<z.ZodNumber>;
            w: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodLiteral<"fill">]>>;
            h: z.ZodOptional<z.ZodNumber>;
            fit: z.ZodOptional<z.ZodEnum<["clip", "shrink"]>>;
            size: z.ZodOptional<z.ZodNumber>;
            weight: z.ZodOptional<z.ZodNumber>;
            font: z.ZodOptional<z.ZodString>;
            leading: z.ZodOptional<z.ZodNumber>;
            tracking: z.ZodOptional<z.ZodNumber>;
            align: z.ZodOptional<z.ZodEnum<["left", "center", "right", "justify"]>>;
            color: z.ZodOptional<z.ZodUnion<[z.ZodEnum<["paper", "surface", "ink", "muted", "faint", "accent", "info"]>, z.ZodString]>>;
            pad: z.ZodOptional<z.ZodNumber>;
            fill: z.ZodOptional<z.ZodUnion<[z.ZodEnum<["paper", "surface", "ink", "muted", "faint", "accent", "info"]>, z.ZodString]>>;
            opacity: z.ZodOptional<z.ZodNumber>;
            radius: z.ZodOptional<z.ZodNumber>;
            border: z.ZodOptional<z.ZodEnum<["solid", "dashed", "dotted"]>>;
            shadow: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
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
        }, {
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
        }>>>;
    }, "blockId">, "strip", z.ZodTypeAny, {
        type?: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed" | undefined;
        step?: number | "with" | undefined;
        content?: string | undefined;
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
        slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
    }, {
        type?: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed" | undefined;
        step?: number | "with" | undefined;
        content?: string | undefined;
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
        slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
    }>;
}, "strip", z.ZodTypeAny, {
    blockId: string;
    slideId: string;
    op: "patchBlock";
    patch: {
        type?: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed" | undefined;
        step?: number | "with" | undefined;
        content?: string | undefined;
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
        slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
    };
}, {
    blockId: string;
    slideId: string;
    op: "patchBlock";
    patch: {
        type?: "code" | "quote" | "mermaid" | "title" | "subtitle" | "label" | "bullets" | "text" | "magic_move" | "callout" | "metric" | "math" | "image" | "html_embed" | "artifact_embed" | undefined;
        step?: number | "with" | undefined;
        content?: string | undefined;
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
        slot?: "left" | "right" | "header" | "main" | "footer" | undefined;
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
    };
}>, z.ZodObject<{
    op: z.ZodLiteral<"setTheme">;
    themePreset: z.ZodOptional<z.ZodEnum<["paper", "mono"]>>;
    theme: z.ZodOptional<z.ZodEnum<["auto", "light", "dark"]>>;
    accentColor: z.ZodOptional<z.ZodString>;
    aspectRatio: z.ZodOptional<z.ZodEnum<["16:9", "4:3"]>>;
}, "strip", z.ZodTypeAny, {
    op: "setTheme";
    aspectRatio?: "16:9" | "4:3" | undefined;
    themePreset?: "paper" | "mono" | undefined;
    theme?: "auto" | "light" | "dark" | undefined;
    accentColor?: string | undefined;
}, {
    op: "setTheme";
    aspectRatio?: "16:9" | "4:3" | undefined;
    themePreset?: "paper" | "mono" | undefined;
    theme?: "auto" | "light" | "dark" | undefined;
    accentColor?: string | undefined;
}>]>;
export type SlidePatchOp = z.infer<typeof SlidePatchOpSchema>;
export declare const DocPatchOpSchema: z.ZodDiscriminatedUnion<"op", [z.ZodObject<{
    op: z.ZodLiteral<"replace">;
    block: z.ZodObject<{
        blockId: z.ZodString;
        type: z.ZodEnum<["heading", "paragraph", "list", "checklist", "code", "mermaid", "math", "chart", "callout", "details", "steps", "table", "hr", "image", "footnote_section", "quote"]>;
        level: z.ZodOptional<z.ZodNumber>;
        markdown: z.ZodDefault<z.ZodString>;
        rawXml: z.ZodOptional<z.ZodString>;
        rawOuterXml: z.ZodOptional<z.ZodString>;
        summary: z.ZodOptional<z.ZodString>;
        detailsOpen: z.ZodOptional<z.ZodBoolean>;
        alertType: z.ZodOptional<z.ZodEnum<["note", "tip", "important", "warning", "caution"]>>;
        codeLang: z.ZodOptional<z.ZodString>;
        ordered: z.ZodOptional<z.ZodBoolean>;
        listStart: z.ZodOptional<z.ZodNumber>;
        listItems: z.ZodOptional<z.ZodArray<z.ZodObject<{
            checked: z.ZodOptional<z.ZodBoolean>;
            contentXml: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            contentXml: string;
            checked?: boolean | undefined;
        }, {
            contentXml: string;
            checked?: boolean | undefined;
        }>, "many">>;
        chartSpec: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
        steps: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            title: z.ZodString;
            bodyXml: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            id: string;
            title: string;
            bodyXml: string;
        }, {
            id: string;
            title: string;
            bodyXml: string;
        }>, "many">>;
        tableRows: z.ZodOptional<z.ZodArray<z.ZodArray<z.ZodObject<{
            isHeader: z.ZodDefault<z.ZodBoolean>;
            contentXml: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            isHeader: boolean;
            contentXml: string;
        }, {
            contentXml: string;
            isHeader?: boolean | undefined;
        }>, "many">, "many">>;
        footnotes: z.ZodOptional<z.ZodArray<z.ZodObject<{
            ref: z.ZodString;
            contentXml: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            contentXml: string;
            ref: string;
        }, {
            contentXml: string;
            ref: string;
        }>, "many">>;
        imageSrc: z.ZodOptional<z.ZodString>;
        imageAlt: z.ZodOptional<z.ZodString>;
        imageWidth: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodString]>>;
        imageHeight: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodString]>>;
        imageCaption: z.ZodOptional<z.ZodString>;
        asks: z.ZodOptional<z.ZodArray<z.ZodObject<{
            askId: z.ZodString;
            prompt: z.ZodString;
            options: z.ZodOptional<z.ZodArray<z.ZodObject<{
                value: z.ZodString;
                label: z.ZodString;
            }, "strip", z.ZodTypeAny, {
                value: string;
                label: string;
            }, {
                value: string;
                label: string;
            }>, "many">>;
            recommend: z.ZodOptional<z.ZodString>;
            chosenValue: z.ZodOptional<z.ZodString>;
            submitted: z.ZodDefault<z.ZodBoolean>;
        }, "strip", z.ZodTypeAny, {
            prompt: string;
            submitted: boolean;
            askId: string;
            options?: {
                value: string;
                label: string;
            }[] | undefined;
            recommend?: string | undefined;
            chosenValue?: string | undefined;
        }, {
            prompt: string;
            askId: string;
            options?: {
                value: string;
                label: string;
            }[] | undefined;
            submitted?: boolean | undefined;
            recommend?: string | undefined;
            chosenValue?: string | undefined;
        }>, "many">>;
        refs: z.ZodOptional<z.ZodArray<z.ZodObject<{
            targetKind: z.ZodString;
            artifactId: z.ZodString;
            subId: z.ZodOptional<z.ZodString>;
            label: z.ZodOptional<z.ZodString>;
            group: z.ZodOptional<z.ZodString>;
            block: z.ZodOptional<z.ZodString>;
            frame: z.ZodOptional<z.ZodString>;
            to: z.ZodOptional<z.ZodString>;
            shot: z.ZodOptional<z.ZodString>;
            embed: z.ZodOptional<z.ZodBoolean>;
        }, "strip", z.ZodTypeAny, {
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
        }, {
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
        }>, "many">>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
        type: "code" | "quote" | "mermaid" | "callout" | "math" | "image" | "steps" | "heading" | "paragraph" | "list" | "checklist" | "chart" | "details" | "table" | "hr" | "footnote_section";
        blockId: string;
        codeLang?: string | undefined;
        steps?: {
            id: string;
            title: string;
            bodyXml: string;
        }[] | undefined;
        summary?: string | undefined;
        level?: number | undefined;
        markdown?: string | undefined;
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
            contentXml: string;
            isHeader?: boolean | undefined;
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
            askId: string;
            options?: {
                value: string;
                label: string;
            }[] | undefined;
            submitted?: boolean | undefined;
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
    }>;
}, "strip", z.ZodTypeAny, {
    block: {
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
    };
    op: "replace";
}, {
    block: {
        type: "code" | "quote" | "mermaid" | "callout" | "math" | "image" | "steps" | "heading" | "paragraph" | "list" | "checklist" | "chart" | "details" | "table" | "hr" | "footnote_section";
        blockId: string;
        codeLang?: string | undefined;
        steps?: {
            id: string;
            title: string;
            bodyXml: string;
        }[] | undefined;
        summary?: string | undefined;
        level?: number | undefined;
        markdown?: string | undefined;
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
            contentXml: string;
            isHeader?: boolean | undefined;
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
            askId: string;
            options?: {
                value: string;
                label: string;
            }[] | undefined;
            submitted?: boolean | undefined;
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
    };
    op: "replace";
}>, z.ZodObject<{
    op: z.ZodLiteral<"insertAfter">;
    afterBlockId: z.ZodNullable<z.ZodString>;
    block: z.ZodObject<{
        blockId: z.ZodString;
        type: z.ZodEnum<["heading", "paragraph", "list", "checklist", "code", "mermaid", "math", "chart", "callout", "details", "steps", "table", "hr", "image", "footnote_section", "quote"]>;
        level: z.ZodOptional<z.ZodNumber>;
        markdown: z.ZodDefault<z.ZodString>;
        rawXml: z.ZodOptional<z.ZodString>;
        rawOuterXml: z.ZodOptional<z.ZodString>;
        summary: z.ZodOptional<z.ZodString>;
        detailsOpen: z.ZodOptional<z.ZodBoolean>;
        alertType: z.ZodOptional<z.ZodEnum<["note", "tip", "important", "warning", "caution"]>>;
        codeLang: z.ZodOptional<z.ZodString>;
        ordered: z.ZodOptional<z.ZodBoolean>;
        listStart: z.ZodOptional<z.ZodNumber>;
        listItems: z.ZodOptional<z.ZodArray<z.ZodObject<{
            checked: z.ZodOptional<z.ZodBoolean>;
            contentXml: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            contentXml: string;
            checked?: boolean | undefined;
        }, {
            contentXml: string;
            checked?: boolean | undefined;
        }>, "many">>;
        chartSpec: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnknown>>;
        steps: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            title: z.ZodString;
            bodyXml: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            id: string;
            title: string;
            bodyXml: string;
        }, {
            id: string;
            title: string;
            bodyXml: string;
        }>, "many">>;
        tableRows: z.ZodOptional<z.ZodArray<z.ZodArray<z.ZodObject<{
            isHeader: z.ZodDefault<z.ZodBoolean>;
            contentXml: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            isHeader: boolean;
            contentXml: string;
        }, {
            contentXml: string;
            isHeader?: boolean | undefined;
        }>, "many">, "many">>;
        footnotes: z.ZodOptional<z.ZodArray<z.ZodObject<{
            ref: z.ZodString;
            contentXml: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            contentXml: string;
            ref: string;
        }, {
            contentXml: string;
            ref: string;
        }>, "many">>;
        imageSrc: z.ZodOptional<z.ZodString>;
        imageAlt: z.ZodOptional<z.ZodString>;
        imageWidth: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodString]>>;
        imageHeight: z.ZodOptional<z.ZodUnion<[z.ZodNumber, z.ZodString]>>;
        imageCaption: z.ZodOptional<z.ZodString>;
        asks: z.ZodOptional<z.ZodArray<z.ZodObject<{
            askId: z.ZodString;
            prompt: z.ZodString;
            options: z.ZodOptional<z.ZodArray<z.ZodObject<{
                value: z.ZodString;
                label: z.ZodString;
            }, "strip", z.ZodTypeAny, {
                value: string;
                label: string;
            }, {
                value: string;
                label: string;
            }>, "many">>;
            recommend: z.ZodOptional<z.ZodString>;
            chosenValue: z.ZodOptional<z.ZodString>;
            submitted: z.ZodDefault<z.ZodBoolean>;
        }, "strip", z.ZodTypeAny, {
            prompt: string;
            submitted: boolean;
            askId: string;
            options?: {
                value: string;
                label: string;
            }[] | undefined;
            recommend?: string | undefined;
            chosenValue?: string | undefined;
        }, {
            prompt: string;
            askId: string;
            options?: {
                value: string;
                label: string;
            }[] | undefined;
            submitted?: boolean | undefined;
            recommend?: string | undefined;
            chosenValue?: string | undefined;
        }>, "many">>;
        refs: z.ZodOptional<z.ZodArray<z.ZodObject<{
            targetKind: z.ZodString;
            artifactId: z.ZodString;
            subId: z.ZodOptional<z.ZodString>;
            label: z.ZodOptional<z.ZodString>;
            group: z.ZodOptional<z.ZodString>;
            block: z.ZodOptional<z.ZodString>;
            frame: z.ZodOptional<z.ZodString>;
            to: z.ZodOptional<z.ZodString>;
            shot: z.ZodOptional<z.ZodString>;
            embed: z.ZodOptional<z.ZodBoolean>;
        }, "strip", z.ZodTypeAny, {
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
        }, {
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
        }>, "many">>;
    }, "strip", z.ZodTypeAny, {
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
    }, {
        type: "code" | "quote" | "mermaid" | "callout" | "math" | "image" | "steps" | "heading" | "paragraph" | "list" | "checklist" | "chart" | "details" | "table" | "hr" | "footnote_section";
        blockId: string;
        codeLang?: string | undefined;
        steps?: {
            id: string;
            title: string;
            bodyXml: string;
        }[] | undefined;
        summary?: string | undefined;
        level?: number | undefined;
        markdown?: string | undefined;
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
            contentXml: string;
            isHeader?: boolean | undefined;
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
            askId: string;
            options?: {
                value: string;
                label: string;
            }[] | undefined;
            submitted?: boolean | undefined;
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
    }>;
}, "strip", z.ZodTypeAny, {
    block: {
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
    };
    op: "insertAfter";
    afterBlockId: string | null;
}, {
    block: {
        type: "code" | "quote" | "mermaid" | "callout" | "math" | "image" | "steps" | "heading" | "paragraph" | "list" | "checklist" | "chart" | "details" | "table" | "hr" | "footnote_section";
        blockId: string;
        codeLang?: string | undefined;
        steps?: {
            id: string;
            title: string;
            bodyXml: string;
        }[] | undefined;
        summary?: string | undefined;
        level?: number | undefined;
        markdown?: string | undefined;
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
            contentXml: string;
            isHeader?: boolean | undefined;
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
            askId: string;
            options?: {
                value: string;
                label: string;
            }[] | undefined;
            submitted?: boolean | undefined;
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
    };
    op: "insertAfter";
    afterBlockId: string | null;
}>, z.ZodObject<{
    op: z.ZodLiteral<"delete">;
    blockId: z.ZodString;
}, "strip", z.ZodTypeAny, {
    blockId: string;
    op: "delete";
}, {
    blockId: string;
    op: "delete";
}>]>;
export type DocPatchOp = z.infer<typeof DocPatchOpSchema>;
export declare const CommentReplyInputSchema: z.ZodObject<{
    commentId: z.ZodString;
    reply: z.ZodString;
    resolve: z.ZodDefault<z.ZodBoolean>;
}, "strip", z.ZodTypeAny, {
    commentId: string;
    reply: string;
    resolve: boolean;
}, {
    commentId: string;
    reply: string;
    resolve?: boolean | undefined;
}>;
export type CommentReplyInput = z.infer<typeof CommentReplyInputSchema>;
