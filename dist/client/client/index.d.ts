import type { Context } from '@deepseek-ai/cordis';
import { ArtifactCard } from './components/ArtifactCard.js';
import { CraftComposerControl, CraftRightSidebarTab, CraftStudioPanel } from './components/CraftStudioPanel.js';
export declare const isPlugin = true;
export declare const name = "dsh-craft";
export declare const inject: string[];
export declare function apply(ctx: Context): void;
export { ArtifactCard, CraftComposerControl, CraftRightSidebarTab, CraftStudioPanel };
