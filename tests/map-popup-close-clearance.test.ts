// @vitest-environment jsdom
//
// atelier#2905 — MapPopup positions its close button absolutely at the
// top inline-end corner, and its content reserved no room for it: the "×"
// was drawn over the last letter of the title ("Portugal", the "l" under the
// ×) or butted against it (Atelier DEV runs 202612031843 / 202612031918,
// leg 12). With a close button, the content keeps clear of it on the
// inline-end side; without one, it keeps its full width.
//
// jsdom does no layout; this pins the rule on the rendered elements (the
// component's own compiled stylesheet). The overlap itself is measured in a
// browser.

import { createRawSnippet, flushSync, mount, unmount } from "svelte";
import { afterEach, expect, it } from "vitest";
import MapPopup from "../components/MapPopup.svelte";
import { injectComponentCss } from "./fixtures/component-css";

let target: HTMLElement | undefined;
let app: Record<string, unknown> | undefined;
let removeCss: (() => void) | undefined;

afterEach(() => {
  if (app) unmount(app);
  target?.remove();
  removeCss?.();
  app = undefined;
  target = undefined;
  removeCss = undefined;
});

const children = createRawSnippet(() => ({
  render: () =>
    `<strong class="title">Rua Formosa, Santa Cristina, 3500-134 Viseu, Portugal</strong>`,
}));

function render(props: Record<string, unknown>) {
  target = document.createElement("div");
  document.body.appendChild(target);
  app = mount(MapPopup, { target, props: { visible: true, children, ...props } }) as Record<
    string,
    unknown
  >;
  flushSync();
  const popup = target.querySelector(".map-popup") as HTMLElement;
  removeCss = injectComponentCss("components/MapPopup.svelte", popup);
  return {
    content: target.querySelector(".map-popup-content") as HTMLElement,
    close: target.querySelector(".map-popup-close") as HTMLElement | null,
  };
}

const reserve = (el: HTMLElement) =>
  getComputedStyle(el).getPropertyValue("padding-inline-end").trim();

it("with a close button, the content keeps clear of the button", () => {
  const { content, close } = render({ onclose: () => {} });
  expect(close, "the close button renders").not.toBeNull();
  const button = getComputedStyle(close!);
  const width = button.width;
  const logical = button.getPropertyValue("inset-inline-end").trim();
  const inset = logical && logical !== "auto" ? logical : button.right;
  expect(width, "the button's width token").toMatch(/^var\(--/);
  expect(inset, "the button's inset token").toMatch(/^var\(--/);
  // The content's inline-end room is the button's width plus its inset.
  expect(reserve(content)).toBe(`calc(${width} + ${inset})`);
  // Reserved on the inline-end side, so the button must sit there too (RTL).
  expect(logical, "the button sits at the inline end").toBe(inset);
});

it("without a close button, the content keeps its full width", () => {
  const { content, close } = render({});
  expect(close).toBeNull();
  expect(reserve(content)).toMatch(/^(0(px)?)?$/);
});
