/**
 * Lightweight self-contained iframe bridge injected into Artboard & HTML Bench
 * srcDoc pages. Provides:
 * - DOM hover/click inspection with [data-art-id] / [data-testid] / CSS path + React Fiber hint
 * - Form control state capture & restoration by element id
 * - Declarative tweaks synchronization (--tweak-* CSS vars + window.__CRAFT_TWEAKS__)
 * - Uncaught runtime error / unhandled rejection reporting
 * - Content size & overflow measurement
 */
export declare function buildIframeBridgeSource(options: {
    variantId?: string;
    props?: Record<string, unknown>;
    sharedTokensCss?: string;
    initialControlState?: Record<string, string | number | boolean>;
    initialTweaks?: Record<string, string | number | boolean>;
}): string;
/** Inject the Craft bridge snippet cleanly into an arbitrary HTML document. */
export declare function injectIframeBridge(html: string, options: Parameters<typeof buildIframeBridgeSource>[0]): string;
