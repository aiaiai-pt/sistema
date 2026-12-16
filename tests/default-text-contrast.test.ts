/**
 * atelier#1884 — the default palette's secondary and muted text read 4.5:1 or
 * more (WCAG 1.4.3) on every surface they sit on: the surface, the secondary
 * surface (a sidebar) and the tertiary one (a hover wash). neutral-600 read
 * 3.73-4.41:1 and neutral-500 1.96-2.32:1 there; the Atelier admin moved both
 * itself. Muted stays the lighter of the two.
 *
 * Light `:root` of tokens/semantic.css over tokens/base.css. `color-mix(in
 * srgb, A p%, B)` is interpolated per channel; a colour that cannot be parsed
 * fails.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(join(__dirname, "..", p), "utf8");

/** The custom properties of the first `:root {…}` block of a file. */
function rootTokens(css: string): Map<string, string> {
  const block = css.match(/(?:^|\n):root\s*\{([^}]*)\}/)?.[1] ?? "";
  const out = new Map<string, string>();
  const body = block.replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.set(m[1], m[2].replace(/\s+/g, " ").trim());
  return out;
}

const tokens = new Map([...rootTokens(read("tokens/base.css")), ...rootTokens(read("tokens/semantic.css"))]);

function resolve(value: string, depth = 0): string {
  if (depth > 20 || !value.includes("var(")) return value;
  return resolve(
    value.replace(/var\(\s*(--[\w-]+)\s*\)/g, (_, n) => tokens.get(n) ?? n),
    depth + 1,
  );
}

type RGB = [number, number, number];
const hex = (h: string): RGB | null => {
  const s = h.replace(/^#/, "");
  return /^[0-9a-f]{6}$/i.test(s) ? ([0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)) as RGB) : null;
};
function color(token: string): RGB | null {
  const v = resolve(tokens.get(token) ?? token);
  const mix = v.match(/^color-mix\(\s*in srgb\s*,\s*(#[0-9a-f]{6})\s+([\d.]+)%\s*,\s*(#[0-9a-f]{6})\s*\)$/i);
  if (mix) {
    const [a, b] = [hex(mix[1])!, hex(mix[3])!];
    const p = Number(mix[2]) / 100;
    return a.map((c, i) => Math.round(c * p + b[i] * (1 - p))) as RGB;
  }
  return hex(v);
}
const luminance = (c: RGB) =>
  c
    .map((v) => v / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
function contrast(fg: string, bg: string): number {
  const [a, b] = [color(fg), color(bg)];
  expect(a, `${fg} parses`).not.toBeNull();
  expect(b, `${bg} parses`).not.toBeNull();
  const [l1, l2] = [luminance(a!), luminance(b!)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

const SURFACES = ["--color-surface", "--color-surface-secondary", "--color-surface-tertiary"];

describe("default palette: secondary and muted text (WCAG 1.4.3)", () => {
  for (const text of ["--color-text-secondary", "--color-text-muted"]) {
    for (const surface of SURFACES) {
      it(`${text} on ${surface} reads 4.5:1 or more`, () => {
        expect(contrast(text, surface)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  it("muted is the lighter of the two", () => {
    expect(contrast("--color-text-muted", "--color-surface")).toBeLessThan(
      contrast("--color-text-secondary", "--color-surface"),
    );
  });
});
