// atelier#2905 D41 #3 — a host's own geocoder URL must type-check.
//
// A consumer's compiler never sees the components' source. It sees the
// `.d.ts` that `build:types` (svelte-package) emits at publish time, and those
// are generated, gitignored and never built in CI, so no suite looked at them.
// 0.67.0's first build typed DEFAULT_GEOCODER_URL as its literal value, and
// GeoSearch's `providerUrl` and PlaceField's `geocoderUrl` as `typeof` it:
// every URL a host passes, `/bff/geocoder/search` included, was a type error
// (the admin's svelte-check: 0 errors → 1 with only the tarball swapped).
//
// This test emits the declarations with the same generator svelte-package
// calls (svelte2tsx `emitDts`, resolved from @sveltejs/package itself), then
// type-checks host modules against them with TypeScript, as a consumer would.
// The generator types a prop from its DEFAULT's syntax and ignores the prop's
// own JSDoc: a string literal gives `string`, an identifier `typeof` it.

import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import ts from "typescript";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const fromRoot = createRequire(join(ROOT, "package.json"));
const fromPackager = createRequire(
  fromRoot.resolve("@sveltejs/package/package.json"),
);

const PRELUDE = `
import type { ComponentProps } from "svelte";
import { DEFAULT_GEOCODER_URL, GeoSearch, PlaceField } from "./index.js";
type GeoSearchProps = ComponentProps<typeof GeoSearch>;
type PlaceFieldProps = ComponentProps<typeof PlaceField>;
declare const fromHostConfig: string;
void DEFAULT_GEOCODER_URL;
`;

/** One host module per case, each type-checked on its own diagnostics. */
const HOSTS = {
  geoSearchUrl: `
export const literal: GeoSearchProps["providerUrl"] = "/bff/geocoder/search";
export const configured: GeoSearchProps["providerUrl"] = fromHostConfig;
`,
  placeFieldUrl: `
export const literal: PlaceFieldProps["geocoderUrl"] = "/bff/geocoder/search";
export const configured: PlaceFieldProps["geocoderUrl"] = fromHostConfig;
`,
  defaultUrl: `
export const widened: string extends typeof DEFAULT_GEOCODER_URL ? true : false = true;
`,
  placeFieldValue: `
export const value: PlaceFieldProps["value"] = {
  place: "place-1",
  point: [-9.1393, 38.7223],
  address: "Rua Augusta 1, Lisboa",
};
`,
  notAString: `
export const a: GeoSearchProps["providerUrl"] = 42;
export const b: PlaceFieldProps["geocoderUrl"] = 42;
`,
} as const;

let out = "";
const errors = new Map<keyof typeof HOSTS, string[]>();

beforeAll(async () => {
  const { emitDts } = fromPackager("svelte2tsx");
  // Under node_modules so the emitted files resolve `svelte` and `ol` the way
  // they do in a consumer's install.
  out = mkdtempSync(join(ROOT, "node_modules", ".host-types-"));
  await emitDts({
    libRoot: join(ROOT, "components"),
    svelteShimsPath: fromPackager.resolve("svelte2tsx/svelte-shims-v4.d.ts"),
    declarationDir: out,
    tsconfig: join(ROOT, "tsconfig.json"),
  });

  const files = new Map<string, keyof typeof HOSTS>();
  for (const name of Object.keys(HOSTS) as (keyof typeof HOSTS)[]) {
    const file = join(out, `host-${name}.ts`);
    writeFileSync(file, PRELUDE + HOSTS[name]);
    files.set(file, name);
    errors.set(name, []);
  }
  const program = ts.createProgram([...files.keys()], {
    strict: true,
    noEmit: true,
    target: ts.ScriptTarget.ESNext,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    skipLibCheck: true,
    types: [],
  });
  for (const d of ts.getPreEmitDiagnostics(program)) {
    const name = d.file && files.get(d.file.fileName);
    if (!name) continue;
    errors
      .get(name)!
      .push(
        `TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, "\n")}`,
      );
  }
}, 120_000);

afterAll(() => {
  if (out) rmSync(out, { recursive: true, force: true });
});

describe("a host's geocoder URL, against the published declarations", () => {
  it("GeoSearch's providerUrl takes the host's URL", () => {
    expect(errors.get("geoSearchUrl")).toEqual([]);
  });

  it("PlaceField's geocoderUrl takes the host's URL", () => {
    expect(errors.get("placeFieldUrl")).toEqual([]);
  });

  it("DEFAULT_GEOCODER_URL is declared as a string, not its value", () => {
    expect(errors.get("defaultUrl")).toEqual([]);
  });

  it("PlaceField's value takes a filled place, point and address", () => {
    expect(errors.get("placeFieldValue")).toEqual([]);
  });

  // Control: the check sees real types. Were either prop `any`, a number
  // would pass and the tests above would prove nothing.
  it("still refuses a URL that is not a string", () => {
    const found = errors.get("notAString")!;
    expect(found).toHaveLength(2);
    for (const e of found)
      expect(e).toMatch(/^TS2322: Type '(42|number)' is not assignable/);
  });
});
