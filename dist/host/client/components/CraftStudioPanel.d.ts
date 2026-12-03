import React from 'react';
import type { Artifact } from '../../shared/schema.js';
import { type RpcCaller } from '../hooks/useArtifactSync.js';
import { type PptTemplateId } from '../../shared/ppt-templates.js';
export interface CraftRecipe {
    id: Artifact['payload']['kind'];
    badge: string;
    title: string;
    subtitle: string;
    defaultTopic: string;
    template: string;
}
export declare const CRAFT_RECIPES: readonly CraftRecipe[];
export declare function buildRecipePrompt(recipe: CraftRecipe, customTopic: string, templateId?: PptTemplateId): string;
export interface CraftStudioPanelProps {
    rpc?: RpcCaller;
    onStartSession?: (prompt: string) => void;
}
export declare const CraftStudioPanel: React.FC<CraftStudioPanelProps>;
export interface CraftComposerControlProps {
    sessionId: string;
    rpc?: RpcCaller;
    sendPrompt?: (text: string) => Promise<void>;
    onOpenStudioPanel?: () => void;
    onOpenRightSidebar?: () => void;
}
export declare const CraftComposerControl: React.FC<CraftComposerControlProps>;
export interface CraftRightSidebarTabProps {
    sessionId: string;
    rpc?: RpcCaller;
    sendPrompt?: (text: string) => Promise<void>;
    useTabInfo?: () => {
        tab?: {
            navigation?: {
                params?: Record<string, unknown>;
            };
        };
    };
}
export declare const CraftRightSidebarTab: React.FC<CraftRightSidebarTabProps>;
