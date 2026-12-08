/**
 * @aiaiai-pt/design-system/stylelint
 *
 * Canonical Stylelint CSS AST token conformance config and `aiaiai/token-roles`
 * plugin for consumers of `@aiaiai-pt/design-system`.
 *
 * Enforces:
 *   1. `scale-unlimited/declaration-strict-value` — no hardcoded colors, spacing,
 *      typography sizes, border radii, or border widths where tokens exist.
 *   2. `aiaiai/token-roles` — semantic/component token enforcement, border
 *      shorthand width token check, and optional `--raw-*` primitive leakage block.
 *   3. `postcss-html` custom syntax override for `**\/*.svelte` `<style>` blocks.
 */

import tokenRolesPlugin from "./token-roles.js";

export const STRICT_VALUE_PROPERTIES = Object.freeze([
  "color",
  "background-color",
  "border-color",
  "fill",
  "stroke",
  "gap",
  "padding",
  "margin",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "row-gap",
  "column-gap",
  "font-size",
  "border-radius",
  "border-width",
]);

export const STRICT_VALUE_IGNORE_VALUES = Object.freeze([
  "/^0$/",
  "auto",
  "inherit",
  "initial",
  "unset",
  "none",
  "transparent",
  "currentColor",
  "currentcolor",
  "/^100%$/",
  "/^50%$/",
  "/^var\\(/",
  "/^calc\\(/",
  "/^env\\(/",
  "/^color-mix\\(/",
  "/^min\\(/",
  "/^max\\(/",
  "/^clamp\\(/",
]);

/**
 * Create a ready-to-use Stylelint configuration enforcing `@aiaiai-pt/design-system`
 * token discipline over CSS and Svelte `<style>` ASTs.
 *
 * @param {{ allowRawTokens?: boolean }} [options]
 */
export function createStylelintConfig(options = {}) {
  const allowRawTokens = options.allowRawTokens ?? false;
  return {
    plugins: ["stylelint-declaration-strict-value", tokenRolesPlugin],
    rules: {
      "scale-unlimited/declaration-strict-value": [
        [...STRICT_VALUE_PROPERTIES],
        {
          ignoreValues: [...STRICT_VALUE_IGNORE_VALUES],
        },
      ],
      "aiaiai/token-roles": [true, { allowRawTokens }],
    },
    overrides: [
      {
        files: ["**/*.svelte"],
        customSyntax: "postcss-html",
      },
    ],
  };
}

export { tokenRolesPlugin };
export default createStylelintConfig();
