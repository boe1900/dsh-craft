export declare function makeDocumentOutline(title: string, outline: string[]): string;
export declare function readArtifactSource(filename: string, workspaceDir: string, artifactsDir: string, extensions: readonly string[], argument?: string): Promise<string>;
export declare function validateArtifactXml(xml: string, filename: string, rootTag: 'doc' | 'deck'): string;
export declare function readDocumentXml(xmlFile: string, workspaceDir: string, artifactsDir: string): Promise<string>;
