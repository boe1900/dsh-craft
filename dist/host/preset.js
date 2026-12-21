import { readFile } from "node:fs/promises";
import node_path from "node:path";
import { fileURLToPath } from "node:url";
import { registerCraftPrompt, CRAFT_SERVICE, registerCraftTools } from "./index.js";
const preset_name = 'dsh-craft-preset';
const inject = [
    'tools',
    'systemPrompt',
    'workingDirectory',
    CRAFT_SERVICE
];
const skillDir = node_path.resolve(node_path.dirname(fileURLToPath(import.meta.url)), '../../skills/documd-visuals');
const skillFile = node_path.join(skillDir, 'SKILL.md');
const visuals = {
    name: 'documd-visuals',
    description: 'Create charts, diagrams, cards and layouts in Markdown documents rendered by docu.md.',
    provider: 'dsh-craft',
    source: 'bundled',
    invocation: {
        modelInvocable: true,
        userInvocable: true
    },
    path: skillFile,
    resourceBase: {
        kind: 'directory',
        path: skillDir
    }
};
function apply(ctx) {
    const rootCtx = ctx;
    const service = rootCtx.get(CRAFT_SERVICE) ?? rootCtx.root?.get(CRAFT_SERVICE);
    if (!service) throw new Error('dsh-craft/preset requires the host dsh-craft plugin');
    registerCraftTools(ctx, (exec)=>service.resolveStoreForSession(exec.agent?.id, exec.agent));
    ctx.inject([
        'skills'
    ], (scope)=>{
        scope.skills.registerProvider(()=>({
                name: visuals.provider,
                list: async ()=>[
                        {
                            ...visuals,
                            rank: 600,
                            locator: skillFile
                        }
                    ],
                async get (_candidate, { signal }) {
                    const markdown = await readFile(skillFile, {
                        encoding: 'utf8',
                        signal
                    });
                    const content = markdown.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trimStart();
                    return {
                        ...visuals,
                        content
                    };
                }
            }));
    });
    registerCraftPrompt(ctx);
}
export { apply, inject, preset_name as name };
