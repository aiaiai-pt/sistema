// Every custom property a component or a tokens file reads with no fallback
// must be defined: in tokens/, or set by the package itself. An undefined one makes its whole
// declaration invalid at computed-value time, so the property silently falls
// back: a `border` shorthand loses its border, a `color` inherits. Stylelint's
// token rule only checks that a value IS a var(), not that the var exists.
// ValueSourcePicker's args panel read `--color-border-subtle`, which no
// tokens file defines.
//
// KNOWN lists the undefined ones still in the package. Each is a defect that
// renders wrong today, named here so it cannot spread. The list only
// shrinks: a new undefined token fails this test, and so does fixing a
// listed one until its entry is removed.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");

const KNOWN: Record<string, string[]> = {
  "--border-width-default": ["LogViewer.svelte", "components.css"],
  "--color-primary": ["utilities.css"],
  "--color-text-primary": ["RankingBoard.svelte", "ResultsChart.svelte"],
  "--color-text-tertiary": ["components.css"],
  "--shadow-md": ["MegaMenu.svelte", "ServiceNavigation.svelte"],
  // No space step below --space-2xs exists: open, not mapped to a guess.
  "--space-3xs": ["ValueSourcePicker.svelte"],
  "--type-body-sm-line-height": ["MapPopup.svelte"],
};

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const tokenFiles = walk(join(ROOT, "tokens")).filter((f) => f.endsWith(".css"));
const componentFiles = walk(join(ROOT, "components")).filter(
  (f) => /\.(svelte|js|ts)$/.test(f) && !f.endsWith(".d.ts"),
);

const DEFINITION = /(--[a-zA-Z0-9-]+)\s*:/g;
const defined = new Set<string>();
for (const f of tokenFiles)
  for (const m of readFileSync(f, "utf8").matchAll(DEFINITION))
    defined.add(m[1]);
// Set by the package itself: in a component's CSS or style attribute, a
// `style:--x` directive, or `style.setProperty('--x', …)`.
for (const f of componentFiles) {
  const text = readFileSync(f, "utf8");
  for (const m of text.matchAll(DEFINITION)) defined.add(m[1]);
  for (const m of text.matchAll(/style:(--[a-zA-Z0-9-]+)/g)) defined.add(m[1]);
  for (const m of text.matchAll(/setProperty\(\s*["'](--[a-zA-Z0-9-]+)/g))
    defined.add(m[1]);
}

let reads = 0;
const undefinedTokens: Record<string, string[]> = {};
// A tokens file's own reads count too: a component token aliasing an
// undefined semantic one breaks every component that uses it.
for (const f of [...componentFiles, ...tokenFiles]) {
  const name = f.split("/").pop()!;
  for (const m of readFileSync(f, "utf8").matchAll(
    /var\(\s*(--[a-zA-Z0-9-]+)\s*([,)])/g,
  )) {
    reads++;
    if (m[2] === "," || defined.has(m[1])) continue; // a fallback, or defined
    const files = (undefinedTokens[m[1]] ??= []);
    if (!files.includes(name)) files.push(name);
  }
}
for (const files of Object.values(undefinedTokens)) files.sort();

describe("tokens the components and tokens files read are defined", () => {
  it("finds the definitions and reads it is meant to police", () => {
    expect(defined.size).toBeGreaterThan(500);
    expect(reads).toBeGreaterThan(1000);
  });

  it("nothing reads an undefined token, beyond the known defects", () => {
    expect(undefinedTokens).toEqual(KNOWN);
  });
});
