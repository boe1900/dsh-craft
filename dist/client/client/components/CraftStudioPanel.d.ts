import type { UseChat } from '@deepseek-ai/dsh-client-ui-chat/client';
import React from 'react';
import { type RpcCaller } from '../hooks/useArtifactSync.js';
import { ACTIVE_ARTIFACT_KINDS } from '../../shared/protocol.js';
import { type PptTemplateId } from '../../shared/ppt-templates.js';
export interface CraftRecipe {
    id: (typeof ACTIVE_ARTIFACT_KINDS)[number];
    title: string;
    subtitle: string;
    prompt: string;
}
export declare const CRAFT_RECIPES: readonly CraftRecipe[];
export declare function buildRecipePrompt(recipe: CraftRecipe, requirements: string, templateId?: PptTemplateId): string;
export interface CraftStudioPanelProps {
    rpc?: RpcCaller;
    onFillDraft?: (prompt: string) => void;
}
export declare const CraftStudioPanel: React.FC<CraftStudioPanelProps>;
export interface CraftComposerControlProps {
    sessionId: string;
    rpc?: RpcCaller;
    useChat?: UseChat;
    onFillDraft?: (prompt: string) => void;
    onOpenStudioPanel?: () => void;
    onOpenRightSidebar?: () => void;
}
export declare const CraftComposerControl: React.FC<CraftComposerControlProps>;
export interface CraftRightSidebarTabProps {
    sessionId: string;
    rpc?: RpcCaller;
    onFillDraft?: (prompt: string) => void;
    useTabInfo?: () => {
        tab?: {
            navigation?: {
                params?: Record<string, unknown>;
            };
        };
    };
}
export declare const CraftRightSidebarTab: React.FC<CraftRightSidebarTabProps>;
