import type { Context } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
import type { Artifact } from '../shared/schema.js';
import { registerCraftPrompt } from './prompt.js';
import { ArtifactStore } from './store.js';
import { registerCraftTools, type StoreResolver } from './tools.js';
export declare const name = "dsh-craft";
export declare const inject: string[];
export declare const Config: z<Schemastery.ObjectS<NoInfer<{
    artifactsDir: z<string, string, "defined">;
}>>, Schemastery.ObjectT<NoInfer<{
    artifactsDir: z<string, string, "defined">;
}>>, "plain">;
export declare const CRAFT_SERVICE = "dshCraftService";
export interface CraftHostService {
    readonly artifactsDir: string;
    getStoreForWorkspace(workspaceRoot: string): ArtifactStore;
    resolveStoreForSession(sessionId?: string, agent?: {
        id?: string;
    }): Promise<ArtifactStore>;
    resolveStoreForArtifact(artifact: Artifact): Promise<ArtifactStore | undefined>;
    listAllArtifacts(): Promise<Artifact[]>;
    onArtifactUpdated(listener: (artifact: Artifact) => void): () => void;
}
export declare function createCraftService(ctx: Context, artifactsDir?: string): CraftHostService;
export declare function apply(ctx: Context, config?: {
    artifactsDir?: string;
}): void;
export { registerCraftPrompt, registerCraftTools };
export type { StoreResolver };
