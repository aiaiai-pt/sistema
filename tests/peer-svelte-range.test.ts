// atelier#1878 — Combobox and SealChip use `$props.id()`, which Svelte added
// in 5.20, while the peer range said `^5.0.0`: a host on 5.0–5.19 met the
// range and failed to compile them. The peer range's floor follows the
// runes the components use.

import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

const ROOT = resolve(import.meta.dirname, "..");
const pkg = JSON.parse(readFileSync(resolve(ROOT, "package.json"), "utf8"));
const lock = JSON.parse(readFileSync(resolve(ROOT, "package-lock.json"), "utf8"));

/** The minor of a `^5.x.y` range. */
const floorMinor = (range: string) => {
  const m = /^\^5\.(\d+)\.\d+$/.exec(range);
  expect(m, `"${range}" is a ^5.x.y range`).not.toBeNull();
  return Number(m![1]);
};

const usesPropsId = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = resolve(dir, e.name);
    if (e.isDirectory()) return usesPropsId(path);
    return e.name.endsWith(".svelte") && readFileSync(path, "utf8").includes("$props.id()") ? [path] : [];
  });

it("should_require_svelte_5_20_while_a_component_uses_props_id", () => {
  expect(usesPropsId(resolve(ROOT, "components")).length).toBeGreaterThan(0);
  expect(floorMinor(pkg.peerDependencies.svelte)).toBeGreaterThanOrEqual(20);
  // The lockfile's copy of the root manifest agrees.
  expect(lock.packages[""].peerDependencies.svelte).toBe(pkg.peerDependencies.svelte);
});
