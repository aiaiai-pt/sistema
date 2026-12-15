// atelier#1881 — the accent is both a fill (buttons, toggles, checkboxes, progress, map
// markers…) and, in a few places, small text on the surface. A brand accent can clear
// 3:1 as a fill and still fail 4.5:1 as text (a yellow #BB8C00 on white is 3.06:1), and
// a theme could not fix the text without recolouring every fill. (CallToAction's inverted
// button keeps the accent: its text sits on --color-text-on-accent, not the surface.) The text uses now read
// `--color-accent-text` / `--color-accent-text-hover`, falling back to the accent, so a
// theme sets the text shade alone. The DS defines neither token: unset, nothing changes.

import { readFileSync } from "node:fs";
import { compile } from "svelte/compiler";
import { describe, expect, it } from "vitest";

const TEXT = "var(--color-accent-text, var(--color-accent))";
const TEXT_HOVER = "var(--color-accent-text-hover, var(--color-accent-hover))";

function css(file: string): string {
  const source = readFileSync(file, "utf8");
  if (!file.endsWith(".svelte")) return source;
  return compile(source, { filename: file, css: "external" }).css?.code ?? "";
}

/** The `color` a selector's rule sets (the first rule whose selector matches). */
function colorOf(code: string, selector: RegExp): string | undefined {
  for (const m of code.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!selector.test(m[1].trim())) continue;
    const color = m[2].match(/(?:^|[;\s])color:\s*([^;]+);/);
    if (color) return color[1].trim();
  }
  return undefined;
}

const USES: [string, RegExp, string][] = [
  ["components/Link.svelte", /^\.link\.svelte-[\w-]+$/, TEXT],
  ["components/Link.svelte", /^a\.link\.svelte-[\w-]+:hover$/, TEXT_HOVER],
  ["components/CheckAnswers.svelte", /^\.check-answers-change\.svelte-[\w-]+$/, TEXT],
  ["components/CheckAnswers.svelte", /^\.check-answers-change\.svelte-[\w-]+:hover$/, TEXT_HOVER],
  ["components/ContentBlock.svelte", /^\.content-block-prose\.svelte-[\w-]+ a$/, TEXT],
  ["components/NotificationBell.svelte", /^\.notification-mark-all\.svelte-[\w-]+$/, TEXT],
  ["components/Toast.svelte", /^\.toast-action-label\.svelte-[\w-]+$/, TEXT],
  ["tokens/utilities.css", /^\.text-primary$/, TEXT],
  ["tokens/utilities.css", /^\.hover\\:text-primary:hover$/, TEXT],
];

describe("the accent as text reads --color-accent-text (atelier#1881)", () => {
  it.each(USES)("should_read_the_text_token_in_%s_%s", (file, selector, expected) => {
    expect(colorOf(css(file), selector)).toBe(expected);
  });

  it("should_leave_every_fill_and_icon_on_the_accent", () => {
    // Fills and non-text UI keep the brand colour: no background, border, fill, stroke,
    // outline or component token reads the text shade.
    const files = [
      "tokens/components.css",
      "tokens/semantic.css",
      ...readdirSvelte(),
    ];
    for (const file of files) {
      const source = readFileSync(file, "utf8");
      for (const line of source.split("\n")) {
        if (!line.includes("--color-accent-text")) continue;
        expect(line, `${file}: ${line.trim()}`).toMatch(/^\s*color:\s*var\(--color-accent-text/);
      }
    }
  });

  it("should_not_define_the_token_so_an_unset_theme_keeps_the_accent", () => {
    for (const file of ["tokens/semantic.css", "tokens/components.css", "tokens/base.css", "tokens/utilities.css"]) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(/--color-accent-text(-hover)?\s*:/);
    }
  });
});

function readdirSvelte(): string[] {
  const { readdirSync } = require("node:fs") as typeof import("node:fs");
  return readdirSync("components")
    .filter((f) => f.endsWith(".svelte"))
    .map((f) => `components/${f}`);
}
