import { z } from 'zod';
import { type TweakControlDef } from './schema.js';
export declare const TweakManifestSchema: z.ZodObject<{
    version: z.ZodDefault<z.ZodLiteral<1>>;
    controls: z.ZodRecord<z.ZodString, z.ZodDiscriminatedUnion<"type", [z.ZodObject<{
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
        step: number;
        default: number;
        min: number;
        max: number;
        label?: string | undefined;
        section?: string | undefined;
    }, {
        type: "range";
        default: number;
        min: number;
        max: number;
        label?: string | undefined;
        step?: number | undefined;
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
        label?: string | undefined;
        step?: number | undefined;
        section?: string | undefined;
        min?: number | undefined;
        max?: number | undefined;
    }, {
        type: "number";
        default: number;
        label?: string | undefined;
        step?: number | undefined;
        section?: string | undefined;
        min?: number | undefined;
        max?: number | undefined;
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
    }>]>>;
}, "strip", z.ZodTypeAny, {
    version: 1;
    controls: Record<string, {
        type: "color";
        default: string;
        options?: string[] | undefined;
        label?: string | undefined;
        section?: string | undefined;
    } | {
        type: "range";
        step: number;
        default: number;
        min: number;
        max: number;
        label?: string | undefined;
        section?: string | undefined;
    } | {
        type: "number";
        default: number;
        label?: string | undefined;
        step?: number | undefined;
        section?: string | undefined;
        min?: number | undefined;
        max?: number | undefined;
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
    }>;
}, {
    controls: Record<string, {
        type: "color";
        default: string;
        options?: string[] | undefined;
        label?: string | undefined;
        section?: string | undefined;
    } | {
        type: "range";
        default: number;
        min: number;
        max: number;
        label?: string | undefined;
        step?: number | undefined;
        section?: string | undefined;
    } | {
        type: "number";
        default: number;
        label?: string | undefined;
        step?: number | undefined;
        section?: string | undefined;
        min?: number | undefined;
        max?: number | undefined;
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
    }>;
    version?: 1 | undefined;
}>;
export type TweakManifest = z.infer<typeof TweakManifestSchema>;
/**
 * Extract and validate declarative parameter controls embedded in HTML via
 * `<script type="application/json" data-craft-tweaks>...</script>`.
 */
export declare function parseTweaksFromHtml(html: string): {
    controls: Record<string, TweakControlDef>;
    errors: string[];
};
/**
 * Merge preserved user tweak values against the current schema, keeping valid
 * overrides and initializing missing/invalid keys to their declared defaults.
 */
export declare function resolveTweakValues(schema: Record<string, TweakControlDef> | undefined, existing: Record<string, string | number | boolean> | undefined): Record<string, string | number | boolean>;
export declare function isTweakValueValid(def: TweakControlDef, val: unknown): val is string | number | boolean;
