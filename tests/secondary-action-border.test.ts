/**
 * Every secondary action draws its border from --button-secondary-border.
 *
 * A secondary action has a transparent background, so its border is its only boundary
 * against the surface (WCAG 1.4.11 asks 3:1). A theme meets that by setting one token,
 * as base.css does. A component that re-implements the look with the hairline
 * (--elevation-border) would keep 1.27:1 under that theme.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(join(__dirname, "..", p), "utf-8");
/** The declarations of the rule whose selector is exactly `selector`. */
function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return css.match(new RegExp(`(?:^|[}\\n])\\s*${escaped}\\s*\\{([^}]*)\\}`))?.[1] ?? "";
}

describe("secondary actions read --button-secondary-border", () => {
  for (const [file, selector] of [
    ["components/Button.svelte", ".btn-secondary"],
    ["components/EmptyState.svelte", ".empty-action-secondary"],
  ] as const) {
    it(`${file} ${selector}`, () => {
      const block = rule(read(file), selector);
      expect(block).toMatch(/background:\s*(transparent|var\(--button-secondary-bg\));/);
      expect(block).toMatch(/border:\s*var\(--button-secondary-border\);/);
    });
  }
});
