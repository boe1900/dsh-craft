import { z } from 'zod';
export declare const WhiteboardFlowchartSchema: z.ZodObject<{
    nodes: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        text: z.ZodString;
        shape: z.ZodOptional<z.ZodEnum<["rectangle", "diamond", "ellipse"]>>;
    }, "strict", z.ZodTypeAny, {
        id: string;
        text: string;
        shape?: "rectangle" | "diamond" | "ellipse" | undefined;
    }, {
        id: string;
        text: string;
        shape?: "rectangle" | "diamond" | "ellipse" | undefined;
    }>, "many">;
    edges: z.ZodArray<z.ZodObject<{
        from: z.ZodString;
        to: z.ZodString;
        label: z.ZodOptional<z.ZodString>;
    }, "strict", z.ZodTypeAny, {
        from: string;
        to: string;
        label?: string | undefined;
    }, {
        from: string;
        to: string;
        label?: string | undefined;
    }>, "many">;
}, "strict", z.ZodTypeAny, {
    edges: {
        from: string;
        to: string;
        label?: string | undefined;
    }[];
    nodes: {
        id: string;
        text: string;
        shape?: "rectangle" | "diamond" | "ellipse" | undefined;
    }[];
}, {
    edges: {
        from: string;
        to: string;
        label?: string | undefined;
    }[];
    nodes: {
        id: string;
        text: string;
        shape?: "rectangle" | "diamond" | "ellipse" | undefined;
    }[];
}>;
export declare function layoutWhiteboardFlowchart({ nodes, edges }: z.infer<typeof WhiteboardFlowchartSchema>): {
    type: string;
    version: number;
    elements: ({
        id: string;
        type: "rectangle" | "diamond" | "ellipse";
        x: number;
        y: number;
        width: number;
        height: number;
        label: {
            id: string;
            text: string;
            fontSize: number;
            fontFamily: number;
        };
    } | {
        label?: {
            id: string;
            text: string;
            fontSize: number;
            fontFamily: number;
        } | undefined;
        id: string;
        type: string;
        x: number;
        y: number;
        start: {
            id: string;
        };
        end: {
            id: string;
        };
        points: number[][];
    })[];
};
