export declare const STRICT_VALUE_PROPERTIES: readonly string[];
export declare const STRICT_VALUE_IGNORE_VALUES: readonly string[];
export declare const tokenRolesPlugin: unknown;

export interface SistemaStylelintOptions {
  /** Allow `--raw-*` primitive tokens (default: `false` — blocks raw primitive leakage). */
  allowRawTokens?: boolean;
}

export interface SistemaStylelintConfig {
  plugins: unknown[];
  rules: Record<string, unknown>;
  overrides: Array<{ files: string[]; customSyntax: string }>;
}

export declare function createStylelintConfig(
  options?: SistemaStylelintOptions,
): SistemaStylelintConfig;

declare const defaultConfig: SistemaStylelintConfig;
export default defaultConfig;
