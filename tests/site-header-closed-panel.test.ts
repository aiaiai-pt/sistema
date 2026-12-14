// @vitest-environment jsdom
//
// SiteHeader keeps its mobile menu panel rendered while closed, parked off-canvas
// (translateX(100%)). With its shadow on the closed rule, the shadow's blur bled back
// into the viewport: a haze along the right edge of every page that has a menu, ~10 px
// under the default theme and ~50 px under base (whose --elevation-overlay blurs 50 px).
// Measured in Chrome at 1280×800, the edge pixel was 236 (default) and 230 (base)
// against a white page. The panel was also still visible to the browser while closed,
// so its close button took keyboard focus.
//
// A closed panel draws nothing: hidden, with no shadow. Open, it is visible and casts
// its shadow. Visibility rides the slide's transition, so closing still slides out.
//
// jsdom does no painting; this pins which rule applies to the rendered panel (its own
// compiled stylesheet). The pixels themselves are read in a browser.

import { flushSync, mount, unmount } from "svelte";
import { afterEach, expect, it } from "vitest";
import Harness from "./fixtures/SiteHeaderMenuHarness.svelte";
import { injectComponentCss } from "./fixtures/component-css";

let target: HTMLElement | undefined;
let app: Record<string, unknown> | undefined;
const cleanups: (() => void)[] = [];

afterEach(() => {
  if (app) unmount(app);
  target?.remove();
  app = undefined;
  target = undefined;
  cleanups.splice(0).forEach((c) => c());
});

function render() {
  target = document.createElement("div");
  document.body.appendChild(target);
  app = mount(Harness, { target }) as Record<string, unknown>;
  flushSync();
  const panel = document.querySelector<HTMLElement>(".site-header-panel");
  const toggle = document.querySelector<HTMLButtonElement>(".site-header-toggle");
  if (!panel || !toggle) throw new Error("the harness rendered no menu panel");
  cleanups.push(injectComponentCss("components/SiteHeader.svelte", panel));
  return { panel, toggle };
}

it("a closed panel is hidden and casts no shadow", () => {
  const { panel } = render();
  expect(panel.classList.contains("open")).toBe(false);
  const style = getComputedStyle(panel);
  expect(style.visibility).toBe("hidden");
  expect(["", "none"]).toContain(style.boxShadow);
});

it("an open panel is visible and casts its overlay shadow", () => {
  const { panel, toggle } = render();
  toggle.click();
  flushSync();
  expect(panel.classList.contains("open")).toBe(true);
  const style = getComputedStyle(panel);
  expect(style.visibility).toBe("visible");
  expect(style.boxShadow).toBe("var(--elevation-overlay)");
});

it("visibility rides the slide's transition, so closing still slides out", () => {
  const { panel } = render();
  const transition = getComputedStyle(panel).transition;
  expect(transition).toMatch(/transform var\(--duration-normal\)/);
  expect(transition).toMatch(/visibility var\(--duration-normal\)/);
});
