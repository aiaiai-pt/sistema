/**
 * Display width — `--type-display*-stretch`.
 *
 * A theme can set its display type narrower (the base theme draws it at 82% width) by
 * one token per display role. The token has to be read wherever display type is drawn,
 * or the theme's value never reaches the page: the `.type-display*` utilities, the Hero
 * title, and the stat value (StatCard and KpiRegister, through `--stat-value-stretch`).
 * The default is `normal`, so every other theme draws exactly what it draws today.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(__dirname, "..");
const read = (p: string) => readFileSync(join(root, p), "utf-8");

/** The declarations of the first rule whose selector is exactly `selector`. */
function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return (
    css.match(new RegExp(`(?:^|[}\\n])\\s*${escaped}\\s*\\{([^}]*)\\}`))?.[1] ??
    ""
  );
}

describe("the display utilities draw at their role's width", () => {
  const utilities = read("tokens/utilities.css");
  for (const role of ["display", "display-xl", "display-2xl"]) {
    it(`.type-${role} sets font-stretch from --type-${role}-stretch`, () => {
      expect(rule(utilities, `.type-${role}`)).toMatch(
        new RegExp(`font-stretch:\\s*var\\(--type-${role}-stretch\\);`),
      );
    });
  }
});

describe("components that draw display type read the width", () => {
  it("Hero's title", () => {
    expect(rule(read("components/Hero.svelte"), ".hero-title")).toMatch(
      /font-stretch:\s*var\(--type-display-stretch\);/,
    );
  });

  it("the stat value token follows the display width", () => {
    expect(read("tokens/components.css")).toMatch(
      /^\s*--stat-value-stretch:\s*var\(--type-display-stretch\);/m,
    );
  });

  it("StatCard's value", () => {
    expect(rule(read("components/StatCard.svelte"), ".stat-value")).toMatch(
      /font-stretch:\s*var\(--stat-value-stretch\);/,
    );
  });

  it("KpiRegister's primary value", () => {
    const css = read("components/KpiRegister.svelte");
    const block =
      css.match(
        /\.kpi-register-primary \.kpi-register-primary-value\s*\{([^}]*)\}/,
      )?.[1] ?? "";
    expect(block).toMatch(/font-stretch:\s*var\(--stat-value-stretch\);/);
  });
});
