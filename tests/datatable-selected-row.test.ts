/**
 * The bulk-selected DataTable row does not take the brand (base-theme critique #1).
 *
 * A selected row was painted `--color-accent-subtle`, hard-coded in DataTable: on a red,
 * orange or amber tenant that tint sits beside a status wash of the same hue and reads as
 * one. The fill is now a component token, `--table-row-selected-bg`, which defaults to the
 * accent wash (every other theme unchanged); the base theme sets it to the sunken surface,
 * so selection reads as the checked box plus a neutral fill, and the open row keeps its
 * accent edge.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(__dirname, "..");
const read = (p: string) => readFileSync(join(root, p), "utf-8");
const oneLine = (v: string | undefined) => v?.trim().replace(/\s+/g, " ");
/** The declarations of the rule whose selector is exactly `selector`. */
function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return css.match(new RegExp(`(?:^|[}\\n])\\s*${escaped}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
}
function decl(block: string, name: string): string | undefined {
  return oneLine(block.match(new RegExp(`^\\s*${name}\\s*:\\s*([^;]+);`, "m"))?.[1]);
}

describe("DataTable paints a selected row from --table-row-selected-bg", () => {
  const table = read("components/DataTable.svelte");
  for (const selector of [".table-row-selected", ".table-row-active.table-row-selected"]) {
    it(`${selector} reads the token`, () => {
      expect(rule(table, selector)).toMatch(/background:\s*var\(--table-row-selected-bg\)\s*!important;/);
    });
  }
  it("no rule paints a row with the accent wash directly", () => {
    expect(table).not.toMatch(/background:\s*var\(--color-accent-subtle\)/);
  });
});

describe("the selected-row token", () => {
  it("defaults to the accent wash, so every other theme looks as it did", () => {
    const components = read("tokens/components.css");
    const root_ = components.match(/(?:^|\n):root\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(decl(root_, "--table-row-selected-bg")).toBe("var(--color-accent-subtle)");
  });
  it("is the sunken surface in the base theme", () => {
    const base = read("tokens/themes/base.css");
    const light = base.match(/:root,\s*\[data-theme="base"\]\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(decl(light, "--table-row-selected-bg")).toBe("var(--color-surface-tertiary)");
  });
});
