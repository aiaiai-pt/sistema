// A component's OWN stylesheet, applied to its rendered elements under jsdom.
//
// Vitest does not load component CSS, and jsdom does no layout, but jsdom
// does cascade stylesheet rules into getComputedStyle. This compiles the
// component's source CSS with the scope class the rendered element carries
// (the runtime `svelte-…` hash), so a test can read the declared value a
// rule gives the real element. Layout itself (sizes, overlap) needs a
// browser; this pins which rule applies, and where.

import { readFileSync } from "node:fs";
import { compile } from "svelte/compiler";

export function injectComponentCss(file: string, rendered: Element): () => void {
  const scope = [...rendered.classList].find((c) => c.startsWith("svelte-"));
  if (!scope) throw new Error(`${file}: the rendered element has no svelte scope class`);
  const source = readFileSync(file, "utf8");
  const { css } = compile(source, { filename: file, css: "external", cssHash: () => scope });
  const style = document.createElement("style");
  style.textContent = css?.code ?? "";
  document.head.appendChild(style);
  return () => style.remove();
}
