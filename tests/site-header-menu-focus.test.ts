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

describe("SiteHeader mobile menu focus, review follow-ups", () => {
  function renderWith(markup: string) {
    target = document.createElement("div");
    document.body.appendChild(target);
    const custom = createRawSnippet(() => ({ render: () => markup }));
    component = mount(SiteHeader, { target, props: { menu: custom } });
    flushSync();
    return {
      panel: document.querySelector(".site-header-panel") as HTMLElement,
      toggle: document.querySelector(".site-header-toggle") as HTMLButtonElement,
      close: document.querySelector(".site-header-close") as HTMLButtonElement,
      header: document.querySelector("header.site-header") as HTMLElement,
    };
  }

  it("should_wrap_tab_from_the_last_reachable_element_past_unreachable_matches", () => {
    const { toggle, close, panel } = renderWith(
      `<div><a href="/a">A</a><a href="/b" id="last-real">B</a>` +
        `<button disabled>Off</button><span tabindex="-1">x</span>` +
        `<a href="/hidden" id="hidden-link">Hidden</a></div>`,
    );
    // jsdom has no layout: this link reports itself undrawn, as
    // checkVisibility() does for display:none in a browser.
    (panel.querySelector("#hidden-link") as HTMLElement & { checkVisibility: () => boolean })
      .checkVisibility = () => false;
    open(toggle);
    (panel.querySelector("#last-real") as HTMLElement).focus();
    expect(key("Tab").defaultPrevented, "Tab from the last reachable link wraps").toBe(true);
    expect(document.activeElement).toBe(close);
    expect(key("Tab", { shiftKey: true }).defaultPrevented).toBe(true);
    expect(document.activeElement!.id).toBe("last-real");
  });

  it("should_count_a_summary_as_reachable", () => {
    const { toggle, close, panel } = renderWith(
      `<div><a href="/a">A</a><details><summary id="more">More</summary><a href="/c">C</a></details></div>`,
    );
    // Closed <details>: its link is not drawn.
    (panel.querySelector("details a") as HTMLElement & { checkVisibility: () => boolean })
      .checkVisibility = () => false;
    open(toggle);
    (panel.querySelector("#more") as HTMLElement).focus();
    expect(key("Tab").defaultPrevented, "the summary is the last stop").toBe(true);
    expect(document.activeElement).toBe(close);
  });

  it("should_focus_the_banner_when_the_menu_closes_with_its_toggle_hidden", () => {
    // Opened on a phone, closed after the window widened past the
    // breakpoint: the toggle is display:none and refuses focus.
    const { toggle, header } = renderWith(`<a href="/a">A</a>`);
    open(toggle);
    toggle.focus = () => {};
    key("Escape");
    expect(document.activeElement).toBe(header);
    expect(header.getAttribute("tabindex")).toBe("-1");
    // Focusable only for the hand-off.
    header.blur();
    expect(header.hasAttribute("tabindex")).toBe(false);
  });
});

// 0.79.1 — jsdom runs no transitions, so the tests above saw the opened panel
// visible at once and focus land on the close button, while a browser did not:
// 0.79.0's `.site-header-panel.open` inherited the closed rule's transition, so
// `visibility` eased from hidden for --duration-normal, and the panel was still
// hidden in the frame where the close button is focused, so focus() was dropped
// (atelier portal e2e focus-walk). What the browser does with the cascade is
// pinned here: opened, the visibility transition takes no time; closed, it
// waits out the slide, so closing still slides out before the panel hides.
type Transition = { property: string; duration: string; delay: string };

function transitions(el: Element): Transition[] {
  const value = getComputedStyle(el).getPropertyValue("transition");
  return value
    .split(/,(?![^(]*\))/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const tokens = part.split(/\s+(?![^(]*\))/);
      const times = tokens.filter((t) => /^-?[\d.]+m?s$|^var\(--duration/.test(t));
      return { property: tokens[0], duration: times[0] ?? "0s", delay: times[1] ?? "0s" };
    });
}

const isZero = (t: string) => /^-?0+(\.0+)?m?s$/.test(t);

describe("SiteHeader mobile menu visibility transition (0.79.1)", () => {
  it("should_make_the_opened_panel_visible_without_a_transition", () => {
    const { panel, toggle } = render();
    open(toggle);
    const visibility = transitions(panel).filter((t) => t.property === "visibility");
    expect(visibility, "the open rule names visibility in its transition").toHaveLength(1);
    expect(isZero(visibility[0].duration), `visibility duration ${visibility[0].duration}`).toBe(true);
    expect(isZero(visibility[0].delay), `visibility delay ${visibility[0].delay}`).toBe(true);
  });

  it("should_keep_the_closing_panel_visible_until_the_slide_out_ends", () => {
    const { panel } = render();
    const visibility = transitions(panel).find((t) => t.property === "visibility");
    const transform = transitions(panel).find((t) => t.property === "transform");
    expect(visibility && transform, "the closed rule transitions transform and visibility").toBeTruthy();
    // Hidden only once the slide has played: a delay (or a duration) as long as the slide's.
    const waits = isZero(visibility!.duration) ? visibility!.delay : visibility!.duration;
    expect(waits).toBe(transform!.duration);
  });
});
