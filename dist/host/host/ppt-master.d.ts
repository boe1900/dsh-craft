export declare const PPT_MASTER_GUIDE = "Read the installed upstream SKILL.md and use its Quick Generate profile for an explicitly selected Craft ppt-master deck. Write source pages into projectDir/svg_output with zero-padded filenames. In projectDir/craft-slides.json write an object mapping each SVG filename to a stable slide ID (for example {\"01_cover.svg\":\"cover\"}). Keep the ID when renaming a file. Use notes/<svg-stem>.md for speaker notes. Publish the first page with previewOnly:true, then reuse artifactId and the latest snapshotRev to publish the complete deck. For revisions read artifact_get with view:\"feedback\", edit the affected source SVGs and publish again. Reply to comments in the same publish call.";
export declare function getPptMasterSkill(): Promise<string>;
export declare function stagePptMasterDeck(options: {
    workspaceDir: string;
    baseDir: string;
    projectDir: string;
    artifactId: string;
    sessionId: string;
    previewOnly: boolean;
    nativeChartsAndTables: boolean;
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
        } | undefined;
        xml?: string | undefined;
    };
    cleanup: () => Promise<void>;
}>;
export declare function readPptMasterAsset(baseDir: string, artifactId: string, snapshot: string, file: string): Promise<Buffer<ArrayBufferLike>>;
