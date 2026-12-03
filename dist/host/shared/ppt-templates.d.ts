export declare const PPT_TEMPLATE_IDS: readonly ["clean-white", "business-blue", "dark-tech"];
export type PptTemplateId = (typeof PPT_TEMPLATE_IDS)[number];
export declare const PPT_TEMPLATES: Record<PptTemplateId, {
    name: string;
    background: string;
    accent: string;
    ink: string;
}>;
