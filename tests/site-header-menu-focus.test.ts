// @vitest-environment jsdom
//
// atelier#1878 — SiteHeader's unified mobile menu (`.site-header-panel`,
// role=dialog aria-modal) was, when closed, only slid off-screen with
// `transform: translateX(100%)`. Its close button and every menu link stayed
// in the tab order on every page at every width: a keyboard user tabbed
// through an invisible dialog (WCAG 2.4.3 focus order, 2.4.7 focus visible).
// Opening it left focus on the toggle, and closing it dropped focus wherever.
//
// Closed, the panel is now `inert` and `visibility: hidden` (after the slide
// out). Opening moves focus to the close button, Tab stays inside while it is
// open, and every way of closing it (close button, scrim, Escape) returns
// focus to the toggle.

import { createRawSnippet, flushSync, mount, unmount } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import SiteHeader from "../components/SiteHeader.svelte";
import { injectComponentCss } from "./fixtures/component-css";

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;
let removeCss: (() => void) | undefined;

afterEach(() => {
  if (component) unmount(component);
  removeCss?.();
  target?.remove();
  component = undefined;
  removeCss = undefined;
  target = undefined;
  document.body.innerHTML = "";
});

const menu = createRawSnippet(() => ({
  render: () => `<ul><li><a href="/a">Section A</a></li><li><a href="/b">Section B</a></li></ul>`,
}));

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

function render() {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(SiteHeader, { target, props: { menu, closeLabel: "Fechar" } });
  flushSync();
  const panel = document.querySelector(".site-header-panel") as HTMLElement;
  removeCss = injectComponentCss("components/SiteHeader.svelte", panel);
  return {
    panel,
    toggle: document.querySelector(".site-header-toggle") as HTMLButtonElement,
    close: document.querySelector(".site-header-close") as HTMLButtonElement,
    scrim: document.querySelector(".site-header-scrim") as HTMLElement,
  };
}

function open(toggle: HTMLButtonElement) {
  toggle.focus();
  toggle.click();
  flushSync();
}

function key(k: string, init: KeyboardEventInit = {}) {
  const event = new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init });
  (document.activeElement ?? document.body).dispatchEvent(event);
  flushSync();
  return event;
}

// `inert` is a reflected attribute in browsers (and the SSR markup carries
// it); Svelte sets it through the property, which jsdom does not reflect.
const isInert = (el: Element) =>
  el.hasAttribute("inert") || (el as HTMLElement & { inert?: boolean }).inert === true;

function expectClosed(panel: HTMLElement) {
  expect(isInert(panel), "the closed panel is inert").toBe(true);
  expect(getComputedStyle(panel).visibility, "the closed panel is hidden").toBe("hidden");
  // Everything focusable inside sits under the inert panel: out of the tab
  // order and the accessibility tree.
  const focusable = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)];
  expect(focusable.length).toBeGreaterThan(0);
  for (const el of focusable) expect(panel.contains(el)).toBe(true);
}

describe("SiteHeader mobile menu focus", () => {
  it("should_keep_the_closed_panel_out_of_the_tab_order", () => {
    const { panel } = render();
    expectClosed(panel);
  });

  it("should_move_focus_into_the_panel_when_it_opens", () => {
    const { panel, toggle, close } = render();
    open(toggle);
    expect(isInert(panel)).toBe(false);
    expect(getComputedStyle(panel).visibility).toBe("visible");
    expect(document.activeElement).toBe(close);
  });

  it("should_return_focus_to_the_toggle_when_the_close_button_closes_it", () => {
    const { panel, toggle, close } = render();
    open(toggle);
    close.click();
    flushSync();
    expectClosed(panel);
    expect(document.activeElement).toBe(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });

  it("should_return_focus_to_the_toggle_when_escape_closes_it", () => {
    const { panel, toggle } = render();
    open(toggle);
    key("Escape");
    expectClosed(panel);
    expect(document.activeElement).toBe(toggle);
  });

  it("should_return_focus_to_the_toggle_when_the_scrim_closes_it", () => {
    const { panel, toggle, scrim } = render();
    open(toggle);
    scrim.click();
    flushSync();
    expectClosed(panel);
    expect(document.activeElement).toBe(toggle);
  });

  it("should_leave_focus_alone_on_escape_while_closed", () => {
    const { toggle } = render();
    const outside = document.createElement("button");
    document.body.appendChild(outside);
    outside.focus();
    key("Escape");
    expect(document.activeElement).toBe(outside);
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });

  it("should_keep_tab_inside_the_open_panel", () => {
    const { panel, toggle, close } = render();
    open(toggle);
    const links = [...panel.querySelectorAll<HTMLElement>("a")];
    const last = links[links.length - 1];
    last.focus();
    expect(key("Tab").defaultPrevented, "Tab from the last element wraps").toBe(true);
    expect(document.activeElement).toBe(close);
    expect(key("Tab", { shiftKey: true }).defaultPrevented, "Shift+Tab from the first wraps").toBe(true);
    expect(document.activeElement).toBe(last);
  });
});
