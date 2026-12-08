// The package's PUBLISHED declarations, and a host's compiler against them.
//
// A consumer never type-checks the components' source: it reads the `.d.ts`
// that `build:types` (svelte-package) emits at publish time. Those are
// generated, gitignored and never built in CI. This emits them with the same
// generator svelte-package calls (svelte2tsx `emitDts`, resolved from
// @sveltejs/package itself), so a test can type-check host modules against
// exactly what a host installs.
//
// The generator types each prop from its DEFAULT's syntax and ignores the
// prop's own JSDoc: a string literal gives `string`, an identifier `typeof`
// it, `undefined` gives `any`, and a prop with NO default is REQUIRED.

import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import ts from "typescript";

const ROOT = join(import.meta.dirname, "..", "..");
const fromRoot = createRequire(join(ROOT, "package.json"));
const fromPackager = createRequire(
  fromRoot.resolve("@sveltejs/package/package.json"),
);

/** Emit components/'s declarations into a fresh directory; returns it. */
export async function emitPublishedTypes(): Promise<string> {
  const { emitDts } = fromPackager("svelte2tsx");
  // Under node_modules so the emitted files resolve `svelte` and `ol` the way
  // they do in a consumer's install.
  const out = mkdtempSync(join(ROOT, "node_modules", ".host-types-"));
  await emitDts({
    libRoot: join(ROOT, "components"),
    svelteShimsPath: fromPackager.resolve("svelte2tsx/svelte-shims-v4.d.ts"),
    declarationDir: out,
    tsconfig: join(ROOT, "tsconfig.json"),
  });
  return out;
}

export function removePublishedTypes(out: string): void {
  if (out) rmSync(out, { recursive: true, force: true });
}

/**
 * Type-check each host module (name → source) beside the emitted
 * declarations, in one strict program; returns each module's own errors.
 * A module imports the package root as `./index.js`.
 */
export function hostErrors(
  out: string,
  hosts: Record<string, string>,
): Map<string, string[]> {
  const files = new Map<string, string>();
  const errors = new Map<string, string[]>();
  for (const [name, source] of Object.entries(hosts)) {
    const file = join(out, `host-${name}.ts`);
    writeFileSync(file, source);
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
  return errors;
}
