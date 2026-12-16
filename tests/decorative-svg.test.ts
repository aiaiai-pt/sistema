/**
 * atelier#1884 / atelier#1891 — every SVG a component draws is decorative and
 * hidden (`aria-hidden="true"`), or an image with a name. An `<svg>` with
 * neither is exposed with no name by some browsers and fails axe svg-img-alt
 * once anything gives it `role="img"` (the Atelier admin found 4-12 a page).
 * An ancestor's `aria-hidden` is not counted: the SVG is moved, the wrapper
 * is not.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "..", "components");
const files = [
  ...readdirSync(root).filter((f) => f.endsWith(".svelte")),
  ...readdirSync(join(root, "renderer"))
    .filter((f) => f.endsWith(".svelte"))
    .map((f) => `renderer/${f}`),
];

/** Every opening `<svg …>` tag outside comments (the `@component` examples). */
function svgTags(source: string): { line: number; tag: string }[] {
  const code = source.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, " "));
  return [...code.matchAll(/<svg\b[^>]*>/g)].map((m) => ({
    line: code.slice(0, m.index).split("\n").length,
    tag: m[0].replace(/\s+/g, " "),
  }));
}

const hidden = (tag: string) => /\saria-hidden="true"/.test(tag);
const namedImage = (tag: string) => /\srole="img"/.test(tag) && /\saria-label(ledby)?=/.test(tag);

describe("component SVGs are hidden or named", () => {
  it("finds the SVGs it checks", () => {
    const count = files.reduce((n, f) => n + svgTags(readFileSync(join(root, f), "utf8")).length, 0);
    expect(count).toBeGreaterThan(20);
  });

  it.each(files)("%s", (file) => {
    const bare = svgTags(readFileSync(join(root, file), "utf8"))
      .filter(({ tag }) => !hidden(tag) && !namedImage(tag))
      .map(({ line, tag }) => `${file}:${line} ${tag}`);
    expect(bare).toEqual([]);
  });
});
