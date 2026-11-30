import type { Context } from '@deepseek-ai/cordis';
import type { ArtifactStore } from './store.js';
export type StoreResolver = (exec: {
    agent?: {
        id?: string;
    };
}) => Promise<ArtifactStore>;
export declare function registerCraftTools(ctx: Context, resolveStore: StoreResolver): void;
