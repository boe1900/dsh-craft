export declare function buildIframeBridgeSource(options: {
    variantId?: string;
    props?: Record<string, unknown>;
    sharedTokensCss?: string;
    initialControlState?: Record<string, string | number | boolean>;
    initialTweaks?: Record<string, string | number | boolean>;
}): string;
/** Inject the Craft bridge snippet cleanly into an arbitrary HTML document. */
export declare function injectIframeBridge(html: string, options: Parameters<typeof buildIframeBridgeSource>[0]): string;
