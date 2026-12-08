import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root = join(__dirname, "..");

describe("Gate 2 brand-theme semantic tokens & cascade layers", () => {
  it("publishes canonical @layer order in tokens/layers.css", () => {
    const layers = readFileSync(join(root, "tokens/layers.css"), "utf-8");
    expect(layers).toContain(
      "@layer ds-primitives, ds-semantic, ds-components, brand-archetype, tenant-tokens, host-product;",
    );
  });

  it("declares all empirically proven brand palette, typography, and geometry tokens in semantic.css", () => {
    const semantic = readFileSync(join(root, "tokens/semantic.css"), "utf-8");
    const required = [
      "--color-brand-primary:",
      "--color-brand-primary-text:",
      "--color-on-brand-primary:",
      "--color-brand-secondary:",
      "--color-surface-tinted:",
      "--color-surface-brand-solid:",
      "--color-on-brand-solid:",
      "--color-surface-dark-anchor:",
      "--color-on-dark-anchor:",
      "--color-chrome-mobile-bg:",
      "--color-chrome-mobile-fg:",
      "--color-hairline:",
      "--font-display:",
      "--font-heading:",
      "--font-serif:",
      "--button-text-transform:",
      "--radius-action:",
      "--radius-card:",
      "--radius-media:",
      "--radius-pill:",
      "--card-shadow:",
      "--card-media-aspect:",
      "--hero-min-height:",
      "--brand-band-padding-y:",
    ];
    for (const token of required) {
      expect(semantic, `missing ${token}`).toContain(token);
    }
  });

  it("wires mobile wrapping and header tokens on SiteHeader.svelte", () => {
    const header = readFileSync(join(root, "components/SiteHeader.svelte"), "utf-8");
    expect(header).toContain("var(--header-bg");
    expect(header).toContain("min-height: var(--nav-service-height)");
    expect(header).toContain("flex-wrap: wrap");
  });
});
