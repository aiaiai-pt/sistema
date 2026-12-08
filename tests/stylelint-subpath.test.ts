import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import stylelint from "stylelint";
import defaultConfig, {
  createStylelintConfig,
  STRICT_VALUE_PROPERTIES,
  tokenRolesPlugin,
} from "../stylelint/index.js";

const REPO_ROOT = resolve(import.meta.dirname, "..");

async function lintSnippet(
  code: string,
  filename = "Component.svelte",
  config = defaultConfig,
) {
  const res = await stylelint.lint({
    code,
    codeFilename: filename,
    config,
    configBasedir: REPO_ROOT,
    customSyntax: filename.endsWith(".svelte") ? "postcss-html" : undefined,
  });
  return (res.results[0]?.warnings ?? []).filter((w) => w.severity === "error");
}

describe("@aiaiai-pt/design-system/stylelint subpath", () => {
  it("exports config, plugin, and strict-value property list via package.json exports", () => {
    expect(tokenRolesPlugin).toBeTruthy();
    expect(STRICT_VALUE_PROPERTIES).toContain("color");
    expect(STRICT_VALUE_PROPERTIES).toContain("padding");

    const req = createRequire(resolve(REPO_ROOT, "package.json"));
    expect(req.resolve("@aiaiai-pt/design-system/stylelint")).toBe(
      resolve(REPO_ROOT, "stylelint/index.js"),
    );
    expect(req.resolve("@aiaiai-pt/design-system/stylelint/token-roles")).toBe(
      resolve(REPO_ROOT, "stylelint/token-roles.js"),
    );
  });

  it("RED-FIRST: rejects hardcoded hex colors and raw px spacing in Svelte <style>", async () => {
    const warnings = await lintSnippet(
      `<div class="x">Hi</div><style>.x { color: #ff0000; padding: 16px; }</style>`,
    );
    expect(warnings.length).toBeGreaterThanOrEqual(2);
    expect(
      warnings.some((w) => w.rule === "scale-unlimited/declaration-strict-value"),
    ).toBe(true);
    expect(warnings.some((w) => w.rule === "aiaiai/token-roles")).toBe(true);
  });

  it("RED-FIRST: rejects raw border shorthand width (e.g. 2px solid ...)", async () => {
    const warnings = await lintSnippet(
      `.box { border: 2px solid var(--color-border); }`,
      "box.css",
    );
    expect(warnings.length).toBe(1);
    expect(warnings[0].rule).toBe("aiaiai/token-roles");
    expect(warnings[0].text).toMatch(/Border shorthand/);
  });

  it("RED-FIRST: rejects --raw-* primitive token leakage by default, allows when allowRawTokens=true", async () => {
    const code = `<div class="x">Hi</div><style>.x { color: var(--raw-gray-500); }</style>`;
    const strictWarnings = await lintSnippet(code, "Raw.svelte", defaultConfig);
    expect(strictWarnings.length).toBe(1);
    expect(strictWarnings[0].rule).toBe("aiaiai/token-roles");
    expect(strictWarnings[0].text).toMatch(/--raw-\*/);

    const relaxedWarnings = await lintSnippet(
      code,
      "Raw.svelte",
      createStylelintConfig({ allowRawTokens: true }),
    );
    expect(relaxedWarnings).toEqual([]);
  });

  it("GREEN: accepts semantic DS tokens and border-width tokens cleanly", async () => {
    const warnings = await lintSnippet(
      `<div class="x">Hi</div><style>
        .x {
          color: var(--color-text-primary);
          background-color: var(--color-surface-primary);
          padding: var(--space-md);
          gap: var(--space-sm);
          border: var(--border-width-thin) solid var(--color-border-primary);
          border-radius: var(--radius-md);
          font-size: var(--type-body-size);
          margin: 0 auto;
        }
      </style>`,
    );
    expect(warnings).toEqual([]);
  });
});
