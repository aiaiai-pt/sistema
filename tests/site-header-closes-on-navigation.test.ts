// @vitest-environment jsdom
//
// atelier#1885 — SiteHeader's unified mobile menu stayed open after a link in
// it was followed. In a SPA host (SvelteKit client navigation) the page
// changes under the still-open dialog: the person lands on the new page behind
// a scrim, with focus inside the menu.
//
// A primary click on an `a[href]` in the panel now closes the menu and hands
// focus back to the toggle (never left inside the hidden, inert panel). The
// host's own handlers still run. Clicks that do not navigate this page keep
// the menu open: a modified click (new tab / window), a link opened in another
// browsing context (`target="_blank"`), a download, a click the host
// cancelled, and a click on anything that is not a link.

import { createRawSnippet, flushSync, mount, unmount } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import SiteHeader from "../components/SiteHeader.svelte";

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;
let stopNavigation: ((e: Event) => void) | undefined;

afterEach(() => {
  if (component) unmount(component);
  if (stopNavigation) document.removeEventListener("click", stopNavigation);
  target?.remove();
  component = undefined;
  target = undefined;
  stopNavigation = undefined;
  document.body.innerHTML = "";
});

const hostClick = vi.fn();

const menu = createRawSnippet(() => ({
  render: () =>
    `<div>` +
    `<h2 class="heading">Sections</h2>` +
    `<a class="plain" href="/a"><span class="inner">Section A</span></a>` +
    `<a class="blank" href="/b" target="_blank">Section B</a>` +
    `<a class="download" href="/c.pdf" download>Report</a>` +
    `<a class="cancelled" href="/d">Section D</a>` +
    `</div>`,
  setup: (node: Element) => {
    node.querySelector(".plain")?.addEventListener("click", hostClick);
    node.querySelector(".cancelled")?.addEventListener("click", (e) => e.preventDefault());
  },
}));

function render() {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(SiteHeader, { target, props: { menu } });
  flushSync();
  // jsdom does not navigate: cancel the default after the header has seen
  // the click (a document listener runs last), as a SPA router would.
  stopNavigation = (e) => e.preventDefault();
  document.addEventListener("click", stopNavigation);
  const toggle = document.querySelector(".site-header-toggle") as HTMLButtonElement;
  const panel = document.querySelector(".site-header-panel") as HTMLElement;
  toggle.focus();
  toggle.click();
  flushSync();
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  return { toggle, panel };
}

function click(el: Element, init: MouseEventInit = {}) {
  (el as HTMLElement).focus?.();
  el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0, ...init }));
  flushSync();
}

const isOpen = (toggle: HTMLButtonElement, panel: HTMLElement) =>
  toggle.getAttribute("aria-expanded") === "true" && panel.classList.contains("open");

describe("SiteHeader mobile menu, link activation", () => {
  it("should_close_and_return_focus_to_the_toggle_when_a_link_is_followed", () => {
    hostClick.mockClear();
    const { toggle, panel } = render();
    // The click lands on the link's child, as a real tap on its text does.
    click(panel.querySelector(".inner")!);
    expect(isOpen(toggle, panel)).toBe(false);
    expect(document.activeElement).toBe(toggle);
    expect(panel.contains(document.activeElement)).toBe(false);
    expect(hostClick, "the host's own handler still fires").toHaveBeenCalledTimes(1);
  });

  it("should_stay_open_on_a_modified_click", () => {
    const { toggle, panel } = render();
    for (const mod of ["ctrlKey", "metaKey", "shiftKey", "altKey"] as const) {
      click(panel.querySelector(".plain")!, { [mod]: true });
      expect(isOpen(toggle, panel), mod).toBe(true);
    }
  });

  it("should_stay_open_for_a_new_tab_link_a_download_or_a_cancelled_click", () => {
    const { toggle, panel } = render();
    for (const cls of [".blank", ".download", ".cancelled"]) {
      click(panel.querySelector(cls)!);
      expect(isOpen(toggle, panel), cls).toBe(true);
    }
  });

  it("should_stay_open_on_a_click_that_is_not_on_a_link", () => {
    const { toggle, panel } = render();
    click(panel.querySelector(".heading")!);
    expect(isOpen(toggle, panel)).toBe(true);
  });
});
