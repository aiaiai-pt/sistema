/**
 * The roles the base theme adds, and what they default to everywhere else.
 *
 * The base theme names a few roles Sistema did not have: the contour line, the glass
 * controls and the one primary action on the dark anchor, and a display width. Each is
 * defined in semantic.css with a default built from roles that already exist, so a theme
 * that never heard of them looks exactly as it did. The categorical data palette is the
 * exception: it has NO default, so a theme without one keeps today's accent ramp in charts.
 */
import { describe, it, expect } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = join(__dirname, "..");
const read = (p: string) => readFileSync(join(root, p), "utf-8");
const semantic = read("tokens/semantic.css");
const baseFile = join(root, "tokens/themes/base.css");
const baseCss = existsSync(baseFile) ? readFileSync(baseFile, "utf-8") : "";

/** One-line form of a declared value, whatever the formatter did with its line breaks. */
const oneLine = (v: string | undefined) =>
  v?.trim().replace(/\s+/g, " ").replace(/\(\s+/g, "(").replace(/\s+\)/g, ")");
/** Value of a custom property in the FIRST `:root {` block of a file (the light defaults). */
function rootDecl(css: string, name: string): string | undefined {
  const block = css.match(/(?:^|\n):root\s*\{([^}]*)\}/)?.[1] ?? "";
  return oneLine(
    block.match(new RegExp(`^\\s*${name}\\s*:\\s*([^;]+);`, "m"))?.[1],
  );
}
/** Value of a custom property in the base theme's light block. */
function baseDecl(name: string): string | undefined {
  const block =
    baseCss.match(/:root,\s*\[data-theme="base"\]\s*\{([^}]*)\}/)?.[1] ?? "";
  return oneLine(
    block.match(new RegExp(`^\\s*${name}\\s*:\\s*([^;]+);`, "m"))?.[1],
  );
}

describe("new roles default to today's look in every other theme", () => {
  const DEFAULTS: Record<string, string> = {
    "--color-field-glass": "transparent",
    "--color-field-glass-line": "var(--color-on-dark-anchor-muted)",
    "--color-field-cta": "var(--color-on-dark-anchor)",
    "--color-on-field-cta": "var(--color-surface-dark-anchor)",
    "--type-display-stretch": "normal",
    "--type-display-xl-stretch": "normal",
    "--type-display-2xl-stretch": "normal",
  };
  for (const [name, value] of Object.entries(DEFAULTS)) {
    it(`semantic.css defaults ${name} to ${value}`, () => {
      expect(rootDecl(semantic, name)).toBe(value);
    });
  }

  it("the contour line defaults to the anchor's muted ink, drawn quiet over the anchor", () => {
    expect(rootDecl(semantic, "--color-brand-line")).toBe(
      "color-mix(in srgb, var(--color-on-dark-anchor-muted) 24%, var(--color-surface-dark-anchor))",
    );
  });
});

describe("the data palette has no default", () => {
  const DATA = /--color-data-\d+\s*:/;
  for (const f of [
    "tokens/base.css",
    "tokens/semantic.css",
    "tokens/components.css",
  ]) {
    it(`${f} declares no --color-data-*`, () => {
      expect(read(f)).not.toMatch(DATA);
    });
  }
  for (const f of readdirSync(join(root, "tokens/themes")).filter(
    (x) => x.endsWith(".css") && x !== "base.css",
  )) {
    it(`themes/${f} declares no --color-data-* (its charts keep the accent ramp)`, () => {
      expect(read(`tokens/themes/${f}`)).not.toMatch(DATA);
    });
  }
  it("themes/base.css declares all eight", () => {
    for (let n = 1; n <= 8; n++) {
      expect(baseDecl(`--color-data-${n}`), `--color-data-${n}`).toMatch(
        /^#[0-9a-f]{6}$/i,
      );
    }
  });
});

describe("base theme type", () => {
  it("leads the sans stack with the variable face, which carries the width axis", () => {
    expect(baseDecl("--font-sans")).toBe(
      '"Instrument Sans Variable", "Instrument Sans", sans-serif',
    );
  });
  for (const role of ["display", "display-xl", "display-2xl"]) {
    it(`sets --type-${role}-stretch to 82%`, () => {
      expect(baseDecl(`--type-${role}-stretch`)).toBe("82%");
    });
  }
});
