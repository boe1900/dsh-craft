import { type PptTemplateId } from '../shared/ppt-templates.js';
import { type SlidesPayload } from '../shared/schema.js';
export declare const PPT_MASTER_GUIDE: string;
export declare const PPT_MASTER_REFERENCE_TOPICS: readonly ["chart", "native-data", "flow"];
export declare function getPptMasterRuntime(): Promise<{
    pythonPath: string;
    skillPath: string;
}>;
export declare function loadPptMasterReferences(topics: readonly (typeof PPT_MASTER_REFERENCE_TOPICS)[number][]): Promise<string>;
export declare function preparePptMasterProject(workspaceDir: string, title: string, aspectRatio: '16:9' | '4:3', templateId?: PptTemplateId): Promise<{
    coverPath: string;
    coverSvg: string;
    templateId?: "clean-white" | "business-blue" | "dark-tech" | undefined;
    templateSpecPath?: string | undefined;
    templateSpecText?: string | undefined;
    projectDir: string;
    svgDir: string;
    rosterPath: string;
    pythonPath: string;
    skillPath: string;
}>;
export declare function stagePptMasterDeck(options: {
    workspaceDir: string;
    baseDir: string;
    projectDir: string;
    artifactId: string;
    sessionId: string;
    previewOnly: boolean;
    exportPptx: boolean;
    nativeChartsAndTables: boolean;
    previousTemplate?: {
        id?: PptTemplateId;
    };
}): Promise<{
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
    };
    pptxPath: string | undefined;
    cleanup: () => Promise<void>;
}>;
export declare function preparePptMasterExport(baseDir: string, artifactId: string, payload: SlidesPayload): Promise<void>;
export declare function readPptMasterAsset(baseDir: string, artifactId: string, snapshot: string, file: string): Promise<Buffer<ArrayBufferLike>>;
