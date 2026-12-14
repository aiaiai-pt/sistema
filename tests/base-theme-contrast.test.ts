/**
 * Base theme (tokens/themes/base.css) — every pair the theme draws, measured.
 *
 * The base theme is the white-label default Atelier hosts fall back to. Its pairs are
 * audited here, text at 4.5:1 and non-text at 3:1 (WCAG 1.4.3 and 1.4.11), including the
 * non-text pairs on the dark anchor that an audit of text pairs alone would miss: the
 * glass line around controls on the anchor, the focus ring on the anchor and on the
 * sunken surface, and the contour line, which is held to a fixed band rather than a floor
 * so it reads as a quiet line, never a loud one and never an invisible one.
 *
 * Cascade, as in status-text-contrast.test.ts: base → semantic → components → base theme
 * (light) → generic dark (0,2,0) → base theme dark. Alpha colours are composited over the
 * surface they sit on; `color-mix(in srgb, A p%, B)` is interpolated per channel. A colour
 * that cannot be parsed fails the test: nothing passes by being unmeasurable.
 */
import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

type TokenMap = Map<string, string>;
const root = join(__dirname, "..");
const read = (p: string) => readFileSync(join(root, p), "utf-8");
const BASE_FILE = "tokens/themes/base.css";
const baseExists = existsSync(join(root, BASE_FILE));
const baseCss = baseExists ? read(BASE_FILE) : "";

function extractTokens(css: string, selector: string): TokenMap {
  const tokens: TokenMap = new Map();
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // The selector must open the block (or follow a comma in a selector list).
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

type RGBA = [number, number, number, number];
function hex(h: string): RGBA | null {
  let s = h.trim().replace(/^#/, "");
  if (s.length === 3) s = [...s].map((c) => c + c).join("");
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(s)) return null;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
  return [r, g, b, s.length === 8 ? parseInt(s.slice(6, 8), 16) / 255 : 1];
}
/** hex, rgb()/rgba() (comma syntax), or color-mix(in srgb, A p%, B). */
function parseColor(v: string): RGBA | null {
  const s = v.trim();
  const mix = s.match(
    /^color-mix\(\s*in srgb\s*,\s*(#[0-9a-f]{3,8})\s+([\d.]+)%\s*,\s*(#[0-9a-f]{3,8})\s*\)$/i,
  );
  if (mix) {
    const a = hex(mix[1]),
      b = hex(mix[3]),
      p = Number(mix[2]) / 100;
    return a && b
      ? ([0, 1, 2].map((i) => a[i] * p + b[i] * (1 - p)).concat(1) as RGBA)
      : null;
  }
  const rgb = s.match(
    /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i,
  );
  if (rgb)
    return [
      Number(rgb[1]),
      Number(rgb[2]),
      Number(rgb[3]),
      rgb[4] ? Number(rgb[4]) : 1,
    ];
  return s.startsWith("#") ? hex(s) : null;
}
const over = (fg: RGBA, bg: RGBA): RGBA =>
  [0, 1, 2].map((i) => fg[i] * fg[3] + bg[i] * (1 - fg[3])).concat(1) as RGBA;
const lin = (c: number) =>
  (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const lum = ([r, g, b]: RGBA) =>
  0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);

/** A token (or a literal colour) as an opaque colour; alpha is composited over `bg`. */
function color(ref: string, t: TokenMap, bg?: RGBA): RGBA {
  const value = ref.startsWith("--") ? resolve(`var(${ref})`, t) : ref;
  const c = parseColor(value);
  if (!c) throw new Error(`unmeasurable: ${ref} = ${value}`);
  if (c[3] < 1) {
    if (!bg)
      throw new Error(
        `${ref} = ${value} is translucent and has no surface to sit on`,
      );
    return over(c, bg);
  }
  return c;
}
function ratio(fg: string, bg: string, t: TokenMap): number {
  const b = color(bg, t);
  const [hi, lo] = [lum(color(fg, t, b)), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** A `border` shorthand token (`<width> solid <colour>`), split into width and colour. */
function border(token: string, t: TokenMap): { width: string; color: string } {
  const value = resolve(`var(${token})`, t).trim();
  const m = value.match(/^(\S+)\s+solid\s+(#[0-9a-f]{3,8}|rgba?\([^)]*\))$/i);
  if (!m) throw new Error(`not a solid border: ${token} = ${value}`);
  return { width: m[1], color: m[2] };
}

// ─── the base theme, light and dark ───────────────────────────────────────────
const primitives = extractTokens(read("tokens/base.css"), ":root");
const semantic = extractTokens(read("tokens/semantic.css"), ":root");
const components = extractTokens(read("tokens/components.css"), ":root");
const genericDark = extractTokens(
  read("tokens/semantic.css"),
  `:root[data-scheme="dark"]`,
);
const baseLight = extractTokens(baseCss, `[data-theme="base"]`);
const baseDark = extractTokens(
  baseCss,
  `[data-theme="base"][data-scheme="dark"]`,
);
const LIGHT = merge(primitives, semantic, components, baseLight);
const DARK = merge(
  primitives,
  semantic,
  components,
  baseLight,
  genericDark,
  baseDark,
);

const TEXT = 4.5;
const NON_TEXT = 3;
const STATUSES = ["info", "warning", "success", "destructive"] as const;
const DATA = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `--color-data-${n}`);
/** The contour line on the anchor: a fixed weight, the same for every tenant (critique #12). */
const BRAND_LINE_BAND = [1.6, 2.2] as const;

function pair(
  scheme: string,
  t: TokenMap,
  fg: string,
  bg: string,
  min: number,
) {
  it(`${scheme}: ${fg} on ${bg} ≥ ${min}`, () => {
    expect(baseExists, `${BASE_FILE} must exist`).toBe(true);
    expect(ratio(fg, bg, t)).toBeGreaterThanOrEqual(min);
  });
}

describe("base theme — selectors", () => {
  // The base is a theme like any other: a host marks the page data-theme="base" for a
  // tenant with no brand profile or the territory archetype. A tenant on its own theme
  // must never see these values, so no rule in the file may reach a page that isn't
  // marked base.
  const selectors = baseCss
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .match(/[^{}]+(?=\{)/g)!
    .flatMap((list) => list.split(","))
    .map((sel) => sel.trim())
    .filter(Boolean);
  it("applies only under [data-theme=base]: every selector names it", () => {
    expect(selectors.length).toBeGreaterThan(0);
    expect(selectors.filter((sel) => !sel.includes('[data-theme="base"]'))).toEqual([]);
  });
  it("claims nothing at :root, so a tenant on its own data-theme is untouched", () => {
    expect(selectors.filter((sel) => sel.startsWith(":root"))).toEqual([]);
  });
  it("its light block is [data-theme=base]", () => {
    expect(baseCss).toMatch(/(^|\n)\[data-theme="base"\]\s*\{/);
  });
  it("its dark block is [data-theme=base][data-scheme=dark]", () => {
    expect(baseCss).toMatch(/(^|\n)\[data-theme="base"\]\[data-scheme="dark"\]\s*\{/);
  });
  it("is the first data-theme the file names, so the all-themes status test enrols it as base", () => {
    expect(baseCss.match(/\[data-theme="([\w-]+)"\]/)?.[1]).toBe("base");
  });
});

describe("base theme — declares the roles it is audited on (no pair passes on an inherited default)", () => {
  const OWN = [
    "--color-surface",
    "--color-surface-secondary",
    "--color-surface-tertiary",
    "--color-text",
    "--color-text-secondary",
    "--color-text-muted",
    "--color-text-on-accent",
    "--color-accent",
    "--color-accent-hover",
    "--color-accent-subtle",
    "--color-surface-dark-anchor",
    "--color-on-dark-anchor",
    "--color-on-dark-anchor-muted",
    "--color-brand-line",
    "--color-field-glass",
    "--color-field-glass-line",
    "--color-field-cta",
    "--color-on-field-cta",
    "--focus-ring-color",
    ...STATUSES.flatMap((s) => [
      `--color-${s}`,
      `--color-${s}-subtle`,
      `--color-${s}-text`,
    ]),
    ...DATA,
  ];
  for (const name of OWN) {
    it(`light declares ${name}`, () => expect(baseLight.has(name)).toBe(true));
  }
  const OWN_DARK = [
    "--color-surface",
    "--color-surface-secondary",
    "--color-surface-tertiary",
    "--color-text",
    "--color-text-secondary",
    "--color-text-muted",
    "--color-accent",
    "--color-accent-hover",
    "--color-text-on-accent",
    "--focus-ring-color",
  ];
  for (const name of OWN_DARK) {
    it(`dark declares ${name}`, () => expect(baseDark.has(name)).toBe(true));
  }
});

/** The brand-derived roles: the Territory compiler's output for one brand colour. base.css
 *  sets each as a literal, so neither scheme may fall back on the other's value. A dark
 *  block that left one out inherited the light literal: dark --color-brand-primary-text was
 *  light petrol at 3.04 on the tinted surface. */
const BRAND_DERIVED = [
  "--color-text-muted",
  "--color-text-on-accent",
  "--color-accent",
  "--color-accent-hover",
  "--color-accent-subtle",
  "--color-brand-primary",
  "--color-brand-primary-text",
  "--color-surface-tinted",
  "--color-surface-dark-anchor",
  "--color-on-dark-anchor",
  "--color-on-dark-anchor-muted",
  "--color-brand-line",
  "--color-field-glass-line",
  "--color-field-cta",
  "--color-on-field-cta",
  "--focus-ring-color",
];
describe("base theme — every brand-derived role is set in both schemes (none inherited across)", () => {
  for (const name of BRAND_DERIVED) {
    it(`light and dark both declare ${name}`, () => {
      expect(baseLight.has(name), "light").toBe(true);
      expect(baseDark.has(name), "dark").toBe(true);
    });
  }
  it("the dark block sets every brand-derived role the light block sets", () => {
    const missing = BRAND_DERIVED.filter((n) => baseLight.has(n) && !baseDark.has(n));
    expect(missing).toEqual([]);
  });
});

for (const [scheme, t] of [
  ["light", LIGHT],
  ["dark", DARK],
] as const) {
  describe(`base theme ${scheme} — text pairs ≥ ${TEXT}`, () => {
    for (const s of ["--color-surface", "--color-surface-secondary"]) {
      pair(scheme, t, "--color-text", s, TEXT);
      pair(scheme, t, "--color-text-secondary", s, TEXT);
    }
    for (const s of [
      "--color-surface",
      "--color-surface-secondary",
      "--color-surface-tertiary",
    ]) {
      pair(scheme, t, "--color-text-muted", s, TEXT);
      // the accent is link text as well as a fill
      pair(scheme, t, "--color-accent", s, TEXT);
    }
    pair(scheme, t, "--color-text-on-accent", "--color-accent", TEXT);
    pair(scheme, t, "--color-text-on-accent", "--color-accent-hover", TEXT);
    pair(scheme, t, "--color-accent", "--color-accent-subtle", TEXT);
    pair(
      scheme,
      t,
      "--color-brand-primary-text",
      "--color-surface-tinted",
      TEXT,
    );
    pair(
      scheme,
      t,
      "--color-on-dark-anchor",
      "--color-surface-dark-anchor",
      TEXT,
    );
    pair(
      scheme,
      t,
      "--color-on-dark-anchor-muted",
      "--color-surface-dark-anchor",
      TEXT,
    );
    pair(scheme, t, "--color-on-field-cta", "--color-field-cta", TEXT);
    for (const s of STATUSES) {
      pair(scheme, t, `--color-${s}-text`, `--color-${s}-subtle`, TEXT);
      pair(scheme, t, `--color-${s}-text`, "--color-surface", TEXT);
      // secondary words inside a status banner or callout (a timestamp, a hint)
      pair(scheme, t, "--color-text-muted", `--color-${s}-subtle`, TEXT);
    }
    // Evidence seals (SealChip) set a word on the status wash: a job's "Awaiting
    // validation", a capture's "Sent". components.css points the seal text at the status
    // fill, which is a non-text colour (warning is 3.12:1 here), so the base sets it.
    for (const tone of ["positive", "info", "caution", "stale"] as const) {
      pair(scheme, t, `--seal-${tone}-text`, `--seal-${tone}-bg`, TEXT);
    }
  });

  describe(`base theme ${scheme} — non-text pairs ≥ ${NON_TEXT}`, () => {
    pair(
      scheme,
      t,
      "--color-field-glass-line",
      "--color-surface-dark-anchor",
      NON_TEXT,
    );
    for (const s of [
      "--color-surface",
      "--color-surface-secondary",
      "--color-surface-tertiary",
      "--color-surface-dark-anchor",
    ]) {
      pair(scheme, t, "--focus-ring-color", s, NON_TEXT);
    }
    // status fills are drawn as dots, bars and large figures (StatCard variants)
    for (const s of STATUSES)
      pair(scheme, t, `--color-${s}`, "--color-surface", NON_TEXT);
    for (const d of DATA) {
      pair(scheme, t, d, "--color-surface", NON_TEXT);
      pair(scheme, t, d, "--color-surface-secondary", NON_TEXT);
    }
  });

  describe(`base theme ${scheme} — the contour line has one weight`, () => {
    it(`--color-brand-line on --color-surface-dark-anchor is within ${BRAND_LINE_BAND.join("–")}`, () => {
      expect(baseExists, `${BASE_FILE} must exist`).toBe(true);
      const r = ratio("--color-brand-line", "--color-surface-dark-anchor", t);
      expect(r).toBeGreaterThanOrEqual(BRAND_LINE_BAND[0]);
      expect(r).toBeLessThanOrEqual(BRAND_LINE_BAND[1]);
    });
  });
}

/** Controls whose border is their only boundary against the surface (WCAG 1.4.11). The
 *  sunken surface is included: a hovered or bulk-selected table row is sunken, and an
 *  unchecked box sits on it. */
const CONTROL_BORDERS = ["--input-border", "--checkbox-border", "--button-secondary-border"];
const CONTROL_SURFACES = ["--color-surface", "--color-surface-secondary", "--color-surface-tertiary"];

for (const [scheme, t] of [["light", LIGHT], ["dark", DARK]] as const) {
  describe(`base theme ${scheme} — control boundaries ≥ ${NON_TEXT}`, () => {
    for (const token of CONTROL_BORDERS) {
      for (const s of CONTROL_SURFACES) {
        it(`${scheme}: ${token} on ${s} ≥ ${NON_TEXT}`, () => {
          expect(baseExists, `${BASE_FILE} must exist`).toBe(true);
          expect(ratio(border(token, t).color, s, t)).toBeGreaterThanOrEqual(NON_TEXT);
        });
      }
      it(`${scheme}: ${token} keeps the width of --elevation-border`, () => {
        expect(border(token, t).width).toBe(border("--elevation-border", t).width);
      });
    }
    it(`${scheme}: the hairline --color-border stays quiet (below ${NON_TEXT} on surface)`, () => {
      expect(ratio("--color-border", "--color-surface", t)).toBeLessThan(NON_TEXT);
    });
    // Input focus is drawn only by swapping to --input-border-focus (outline: none), so the
    // focused boundary must stand out more than the resting one, never less.
    for (const s of CONTROL_SURFACES) {
      it(`${scheme}: --input-border-focus on ${s} ≥ ${NON_TEXT} and stronger than the resting border`, () => {
        const focus = ratio(border("--input-border-focus", t).color, s, t);
        expect(focus).toBeGreaterThanOrEqual(NON_TEXT);
        expect(focus).toBeGreaterThan(ratio(border("--input-border", t).color, s, t));
      });
    }
  });
}

// The dark status washes are mixed into the resolved surface, never a literal: a profile
// re-hues the neutrals to its own hue, and a wash mixed into a literal would sit on a
// surface it was not mixed into. (The dark accent wash stays a literal on purpose: it is
// the compiler's output for petrol, so compile(petrol) equals base.css exactly.)
const oneLine = (v: string | undefined) => v?.replace(/\(\s+/g, "(").replace(/\s+\)/g, ")");
describe("base theme dark — each status wash is mixed into the surface it sits on", () => {
  const REHUED_SURFACE = "#141a14"; // a dark surface re-hued by a profile, not petrol
  for (const s of STATUSES) {
    it(`--color-${s}-subtle mixes 14% of its fill into var(--color-surface)`, () => {
      expect(oneLine(baseDark.get(`--color-${s}-subtle`))).toBe(
        `color-mix(in srgb, var(--color-${s}) 14%, var(--color-surface))`,
      );
    });
    it(`--color-${s}-subtle follows a re-hued dark surface`, () => {
      const t = merge(DARK, new Map([["--color-surface", REHUED_SURFACE]]));
      const expected = color(
        resolve(`color-mix(in srgb, var(--color-${s}) 14%, ${REHUED_SURFACE})`, t),
        t,
      );
      expect(color(`--color-${s}-subtle`, t)).toEqual(expected);
    });
  }
});

// High contrast (semantic.css) strengthens borders by re-mapping --color-border(-strong) to
// #000/#fff. It never touches the component tokens, so a literal control border in the base
// theme would hold it back at 3:1; the controls must still reach at least the hairline.
const hcLight = extractTokens(read("tokens/semantic.css"), `:root[data-contrast="high"]`);
const hcDark = extractTokens(
  read("tokens/semantic.css"),
  `:root[data-contrast="high"][data-scheme="dark"]`,
);
const baseHc = extractTokens(baseCss, `[data-theme="base"][data-contrast="high"]`);
const HC_LIGHT = merge(primitives, semantic, components, baseLight, hcLight, baseHc);
const HC_DARK = merge(
  primitives,
  semantic,
  components,
  baseLight,
  genericDark,
  baseDark,
  hcLight,
  baseHc,
  hcDark,
);
for (const [scheme, t] of [["high-contrast light", HC_LIGHT], ["high-contrast dark", HC_DARK]] as const) {
  describe(`base theme ${scheme} — control boundaries keep high contrast's strength`, () => {
    for (const token of [...CONTROL_BORDERS, "--input-border-focus"]) {
      it(`${scheme}: ${token} on --color-surface ≥ --color-border on --color-surface`, () => {
        expect(ratio(border(token, t).color, "--color-surface", t)).toBeGreaterThanOrEqual(
          ratio("--color-border", "--color-surface", t),
        );
      });
    }
  });
}

describe("base theme — the data palette on white, as the design brief states it", () => {
  for (const d of DATA) {
    it(`${d} on #ffffff ≥ ${NON_TEXT}`, () => {
      expect(baseExists, `${BASE_FILE} must exist`).toBe(true);
      expect(ratio(d, "#ffffff", LIGHT)).toBeGreaterThanOrEqual(NON_TEXT);
    });
  }
});
