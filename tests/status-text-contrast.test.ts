/**
 * Status text and status fills — WCAG AA in every shipped theme and scheme.
 *
 * Status colours (`--color-success`, `--color-warning`, …) are tuned as fills and large
 * UI; ubp.css itself annotates light success/warning as "3:1 — large UI only". Small text
 * in a status hue therefore uses the `--color-<status>-text` role, which must clear AA on
 * its own subtle wash and on the surface. A destructive fill must keep its text legible at
 * rest and on hover.
 *
 * Unlike ubp-theme-contrast.test.ts, this suite resolves `color-mix(in srgb, …)`, so the
 * dark-scheme subtle washes are measured rather than skipped. A colour it cannot parse
 * fails the test: nothing passes by being unmeasurable.
 *
 * Cascade, as in evidence-seal-contrast.test.ts: base → semantic → components → theme
 * (0,1,0, later wins) → generic dark (0,2,0) → theme dark (0,2,0, later wins).
 */
import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

type TokenMap = Map<string, string>;
const root = join(__dirname, "..");
const read = (p: string) => readFileSync(join(root, p), "utf-8");

function extractTokens(css: string, selector: string): TokenMap {
  const tokens: TokenMap = new Map();
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // The selector must open the block: `[data-theme="x"]` must not match the dark block.
  const re = new RegExp(`(?:^|[},;/]\\s*)${escaped}\\s*\\{([^}]*)\\}`, "gs");
  for (const m of css.matchAll(re)) {
    for (const t of m[1].matchAll(/^\s*(--[\w-]+)\s*:\s*([^;]+);/gm)) {
      tokens.set(t[1], t[2].trim().replace(/\s+/g, " "));
    }
  }
  return tokens;
}
const merge = (...layers: TokenMap[]): TokenMap => {
  const out: TokenMap = new Map();
  for (const l of layers) for (const [k, v] of l) out.set(k, v);
  return out;
};
function resolve(value: string, tokens: TokenMap, depth = 0): string {
  if (depth > 20 || !value.includes("var(")) return value;
  return resolve(
    value.replace(
      /var\(\s*(--[\w-]+)(?:\s*,\s*([^)]*))?\s*\)/g,
      (_, n, f) => tokens.get(n) ?? f ?? n,
    ),
    tokens,
    depth + 1,
  );
}

type RGB = [number, number, number];
function hex(h: string): RGB | null {
  let s = h.trim().replace(/^#/, "");
  if (s.length === 3) s = [...s].map((c) => c + c).join("");
  if (!/^[0-9a-f]{6}$/i.test(s)) return null;
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)) as RGB;
}
/** hex, or color-mix(in srgb, A p%, B) — interpolated per channel in gamma-encoded sRGB. */
function parseColor(v: string): RGB | null {
  const s = v.trim();
  const mix = s.match(
    /^color-mix\(\s*in srgb\s*,\s*(#[0-9a-f]{3,6})\s+([\d.]+)%\s*,\s*(#[0-9a-f]{3,6})\s*\)$/i,
  );
  if (mix) {
    const a = hex(mix[1]),
      b = hex(mix[3]),
      p = Number(mix[2]) / 100;
    return a && b ? (a.map((x, i) => x * p + b[i] * (1 - p)) as RGB) : null;
  }
  return s.startsWith("#") ? hex(s) : null;
}
const lin = (c: number) =>
  (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const lum = ([r, g, b]: RGB) =>
  0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
function ratio(fg: string, bg: string, t: TokenMap): number {
  const f = resolve(`var(${fg})`, t),
    b = resolve(`var(${bg})`, t);
  const fc = parseColor(f),
    bc = parseColor(b);
  if (!fc || !bc) throw new Error(`unmeasurable: ${fg}=${f} on ${bg}=${b}`);
  const [hi, lo] = [lum(fc), lum(bc)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// ─── every shipped theme, both schemes ────────────────────────────────────────
const base = extractTokens(read("tokens/base.css"), ":root");
const semantic = extractTokens(read("tokens/semantic.css"), ":root");
const genericDark = extractTokens(
  read("tokens/semantic.css"),
  `:root[data-scheme="dark"]`,
);
const components = extractTokens(read("tokens/components.css"), ":root");

const SCHEMES: [string, TokenMap][] = [
  ["generic light", merge(base, semantic, components)],
  ["generic dark", merge(base, semantic, components, genericDark)],
];
for (const file of readdirSync(join(root, "tokens/themes"))
  .filter((f) => f.endsWith(".css"))
  .sort()) {
  const css = read(`tokens/themes/${file}`);
  const name = css.match(/\[data-theme="([\w-]+)"\]/)?.[1];
  if (!name) continue;
  const light = extractTokens(css, `[data-theme="${name}"]`);
  const dark = extractTokens(css, `[data-theme="${name}"][data-scheme="dark"]`);
  SCHEMES.push([`${name} light`, merge(base, semantic, components, light)]);
  SCHEMES.push([
    `${name} dark`,
    merge(base, semantic, components, light, genericDark, dark),
  ]);
}

const STATUSES = ["info", "success", "warning", "destructive"] as const;
const BADGES = ["neutral", "info", "success", "warning", "error"] as const;

describe("status text — AA on its subtle wash and on the surface, every theme and scheme", () => {
  for (const [scheme, t] of SCHEMES) {
    for (const s of STATUSES) {
      it(`${scheme}: --color-${s}-text on --color-${s}-subtle ≥ 4.5`, () => {
        expect(
          ratio(`--color-${s}-text`, `--color-${s}-subtle`, t),
        ).toBeGreaterThanOrEqual(4.5);
      });
      it(`${scheme}: --color-${s}-text on --color-surface ≥ 4.5`, () => {
        expect(
          ratio(`--color-${s}-text`, "--color-surface", t),
        ).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});

describe("Badge — every variant's words ≥ 4.5 on its own background", () => {
  for (const [scheme, t] of SCHEMES) {
    for (const b of BADGES) {
      it(`${scheme}: --badge-${b}-text on --badge-${b}-bg ≥ 4.5`, () => {
        expect(
          ratio(`--badge-${b}-text`, `--badge-${b}-bg`, t),
        ).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});

describe("destructive fill — its text stays legible at rest and on hover", () => {
  for (const [scheme, t] of SCHEMES) {
    it(`${scheme}: --button-destructive-text on --button-destructive-bg ≥ 4.5`, () => {
      expect(
        ratio("--button-destructive-text", "--button-destructive-bg", t),
      ).toBeGreaterThanOrEqual(4.5);
    });
    it(`${scheme}: --button-destructive-text on --button-destructive-bg-hover ≥ 4.5`, () => {
      expect(
        ratio("--button-destructive-text", "--button-destructive-bg-hover", t),
      ).toBeGreaterThanOrEqual(4.5);
    });
  }
});

describe("components put small status text on the -text role, never the fill colour", () => {
  const FILES = [
    "Badge.svelte",
    "CaminhoStateChip.svelte",
    "ConsentManager.svelte",
    "VotingWidget.svelte",
  ];
  for (const f of FILES) {
    it(`${f} uses no status fill colour as text`, () => {
      const src = read(`components/${f}`);
      expect(
        src.match(
          /^\s*color:\s*var\(--color-(success|warning|destructive|info)\)/gm,
        ) ?? [],
      ).toEqual([]);
    });
  }
});

describe("OptionGrid — option names are labels (typography ADR), not data", () => {
  it(".option-label takes the label font role", () => {
    const css =
      read("components/OptionGrid.svelte").match(
        /\.option-label\s*\{([^}]*)\}/,
      )?.[1] ?? "";
    expect(css).toMatch(/font-family:\s*var\(--type-label-font\)/);
  });
});
