import { registerCraftPrompt, CRAFT_SERVICE, registerCraftTools } from "./index.js";
const preset_name = 'dsh-craft-preset';
const inject = [
    'tools',
    'systemPrompt',
    'workingDirectory',
    CRAFT_SERVICE
];
function apply(ctx) {
    const rootCtx = ctx;
    const service = rootCtx.get(CRAFT_SERVICE) ?? rootCtx.root?.get(CRAFT_SERVICE);
    if (!service) throw new Error('dsh-craft/preset requires the host dsh-craft plugin');
    registerCraftTools(ctx, (exec)=>service.resolveStoreForSession(exec.agent?.id, exec.agent));
    registerCraftPrompt(ctx);
}
export { apply, inject, preset_name as name };
