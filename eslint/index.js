/**
 * @aiaiai-pt/design-system/eslint
 *
 * Deterministic Svelte Template AST ESLint plugin enforcing canonical
 * `@aiaiai-pt/design-system` primitive adoption (zero regexes, zero class-name
 * heuristics).
 *
 * Operates strictly on `svelte-eslint-parser` AST nodes (`SvelteElement` with
 * `kind === "html"`), targeting ONLY exact 1:1 native HTML elements and ARIA
 * roles owned by `@aiaiai-pt/design-system`.
 */

/** Native HTML elements with a 1:1 canonical @aiaiai-pt/design-system owner. */
export const BANNED_HTML_ELEMENTS = Object.freeze({
  textarea: {
    replacement: "Textarea",
    messageId: "rawElement",
  },
  dialog: {
    replacement: "Modal",
    messageId: "rawElement",
  },
  details: {
    replacement: "CollapsibleSection",
    messageId: "rawElement",
  },
});

/** Static ARIA roles on native HTML elements with a 1:1 DS owner. */
export const BANNED_ARIA_ROLES = Object.freeze({
  dialog: {
    replacement: "Modal",
    messageId: "rawRole",
  },
  tablist: {
    replacement: "Tabs / TabList",
    messageId: "rawRole",
  },
  tab: {
    replacement: "Tab",
    messageId: "rawRole",
  },
  alert: {
    replacement: "Alert",
    messageId: "rawRole",
  },
});

/** Extract static string literal value from a SvelteAttribute, or null if dynamic. */
function getStaticAttributeValue(attr) {
  if (!attr || attr.type !== "SvelteAttribute") return null;
  if (!Array.isArray(attr.value) || attr.value.length !== 1) return null;
  const part = attr.value[0];
  if (part.type !== "SvelteLiteral" || typeof part.value !== "string") {
    return null;
  }
  return part.value.trim().toLowerCase();
}

export const noRawDsPrimitivesRule = {
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow raw native HTML elements and ARIA roles that have a 1:1 canonical @aiaiai-pt/design-system primitive.",
    },
    schema: [],
    messages: {
      rawElement:
        "Use <{{replacement}}> from '@aiaiai-pt/design-system' instead of raw <{{element}}>.",
      rawRole:
        "Use <{{replacement}}> from '@aiaiai-pt/design-system' instead of raw <{{element}} role=\"{{role}}\">.",
    },
  },
  create(context) {
    return {
      SvelteElement(node) {
        // Strictly native HTML elements — Svelte components have kind === "component".
        if (node.kind !== "html") return;
        if (!node.name || node.name.type !== "SvelteName") return;

        const tagName = String(node.name.name).toLowerCase();

        // 1. Check 1:1 banned native elements (<textarea>, <dialog>, <details>)
        const bannedEl = BANNED_HTML_ELEMENTS[tagName];
        if (bannedEl) {
          context.report({
            node: node.startTag ?? node,
            messageId: bannedEl.messageId,
            data: {
              element: tagName,
              replacement: bannedEl.replacement,
            },
          });
        }

        // 2. Check 1:1 banned ARIA roles (role="dialog"|"tablist"|"tab"|"alert")
        const attrs = node.startTag?.attributes ?? [];
        for (const attr of attrs) {
          if (
            attr.type === "SvelteAttribute" &&
            attr.key?.type === "SvelteName" &&
            attr.key.name === "role"
          ) {
            const roleVal = getStaticAttributeValue(attr);
            if (!roleVal) continue;
            // Avoid double-reporting <dialog role="dialog">
            if (tagName === "dialog" && roleVal === "dialog") continue;
            const bannedRole = BANNED_ARIA_ROLES[roleVal];
            if (bannedRole) {
              context.report({
                node: attr,
                messageId: bannedRole.messageId,
                data: {
                  element: tagName,
                  role: roleVal,
                  replacement: bannedRole.replacement,
                },
              });
            }
          }
        }
      },
    };
  },
};

export const plugin = {
  meta: {
    name: "@aiaiai-pt/design-system/eslint",
  },
  rules: {
    "no-raw-ds-primitives": noRawDsPrimitivesRule,
  },
};

/**
 * Create an ESLint v9 flat-config entry enforcing `aiaiai-ds/no-raw-ds-primitives`
 * over `**\/*.svelte` files.
 *
 * @param {{ svelteParser: unknown; tsParser?: unknown; severity?: "error" | "warn"; pluginNamespace?: string }} options
 */
export function createFlatConfig(options) {
  const ns = options?.pluginNamespace ?? "aiaiai-ds";
  const severity = options?.severity ?? "error";
  return {
    files: ["**/*.svelte"],
    languageOptions: {
      parser: options.svelteParser,
      ...(options.tsParser
        ? { parserOptions: { parser: options.tsParser } }
        : {}),
    },
    plugins: {
      [ns]: plugin,
    },
    rules: {
      [`${ns}/no-raw-ds-primitives`]: severity,
    },
  };
}

export default plugin;
