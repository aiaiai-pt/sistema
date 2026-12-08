export interface BannedPrimitiveSpec {
  readonly replacement: string;
  readonly messageId: "rawElement" | "rawRole";
}

export declare const BANNED_HTML_ELEMENTS: Readonly<{
  textarea: BannedPrimitiveSpec;
  dialog: BannedPrimitiveSpec;
  details: BannedPrimitiveSpec;
}>;

export declare const BANNED_ARIA_ROLES: Readonly<{
  dialog: BannedPrimitiveSpec;
  tablist: BannedPrimitiveSpec;
  tab: BannedPrimitiveSpec;
  alert: BannedPrimitiveSpec;
}>;

export declare const noRawDsPrimitivesRule: {
  meta: {
    type: "problem";
    docs: { description: string };
    schema: unknown[];
    messages: { rawElement: string; rawRole: string };
  };
  create(context: unknown): Record<string, (node: unknown) => void>;
};

export declare const plugin: {
  meta: { name: string };
  rules: {
    "no-raw-ds-primitives": typeof noRawDsPrimitivesRule;
  };
};

export interface FlatConfigOptions {
  svelteParser: unknown;
  tsParser?: unknown;
  severity?: "error" | "warn";
  pluginNamespace?: string;
}

export declare function createFlatConfig(
  options: FlatConfigOptions,
): Record<string, unknown>;

export default plugin;
