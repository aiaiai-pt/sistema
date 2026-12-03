// @vitest-environment jsdom
//
// atelier#2905 — with more items than fit, the sidebar's nav (a flex column
// with overflow-y: auto) shrank its items to their text's height before it
// scrolled: rows at a ~19 px pitch instead of ~32 px, the active highlight
// ~16 px tall (Atelier DEV runs 202612031843 / 202612031918, leg 14 with the
// ADMIN group open). An item and a section header keep their height and the
// nav scrolls: neither may shrink as a flex item.
//
// jsdom does no layout; this pins the rule on the rendered elements (their
// own compiled stylesheets). The height itself is measured in a browser.

import { flushSync, mount, unmount } from "svelte";
import { afterEach, expect, it } from "vitest";
import Harness from "./fixtures/SidebarOverflowHarness.svelte";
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
  const items = [...target.querySelectorAll<HTMLElement>("[data-testid='item']")];
  const sections = [...target.querySelectorAll<HTMLElement>("[data-testid='section']")];
  cleanups.push(injectComponentCss("components/SidebarItem.svelte", items[0]));
  cleanups.push(injectComponentCss("components/SidebarSection.svelte", sections[0]));
  return { items, sections };
}

it("an item keeps its height in an overflowing nav (it never flex-shrinks)", () => {
  const { items } = render();
  expect(items).toHaveLength(7);
  for (const item of items) {
    const style = getComputedStyle(item);
    expect(style.height, "the item's own height").toBe("var(--nav-item-height)");
    expect(style.flexShrink, item.textContent ?? "").toBe("0");
  }
});

it("a section header keeps its height in an overflowing nav", () => {
  const { sections } = render();
  expect(sections).toHaveLength(2);
  for (const section of sections) {
    expect(getComputedStyle(section).flexShrink, section.textContent ?? "").toBe("0");
  }
});
