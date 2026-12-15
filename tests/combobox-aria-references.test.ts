// @vitest-environment jsdom
//
// atelier#1878 — axe `aria-valid-attr-value` (critical) on the Combobox input
// of the portal's address search while its list was open: the input pointed
// `aria-activedescendant` (and, closed, `aria-controls`) at ids that were not
// in the DOM. Causes found:
//   - `aria-controls` always named the listbox, which Popover renders only
//     while open;
//   - the active option was an index into the items even while the list
//     showed "Searching…" (async search: GeoSearch keeps its last results in
//     `items` while it fetches) or after the items were replaced by a shorter
//     list, so it named an option that was not drawn;
//   - ArrowDown on an empty list made the index NaN (`(-1 + 1) % 0`), which
//     stuck: arrows never reached an option again;
//   - grouped items were drawn group by group but navigated in item order,
//     so the highlighted row jumped around;
//   - ids came from a module counter, which differs between the server
//     render and the client (`$props.id()` is stable across hydration).
//
// Every id the input references now exists whenever it is referenced.

import axe from "axe-core";
import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import Combobox from "../components/Combobox.svelte";
import GeoSearch from "../components/GeoSearch.svelte";
import ComboboxItemsHarness from "./fixtures/ComboboxItemsHarness.svelte";

beforeAll(() => {
  // jsdom has no layout: the active option's scroll into view is a no-op.
  Element.prototype.scrollIntoView ??= () => {};
});

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;

afterEach(() => {
  if (component) unmount(component);
  component = undefined;
  target?.remove();
  target = undefined;
  vi.unstubAllGlobals();
});

function mountInto(Component: any, props: Record<string, unknown>) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(Component, { target, props }) as Record<string, unknown>;
  flushSync();
  return target.querySelector("input[role='combobox']") as HTMLInputElement;
}

function key(input: HTMLInputElement, k: string) {
  input.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
  flushSync();
}

function type(input: HTMLInputElement, text: string) {
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  flushSync();
}

function open(input: HTMLInputElement) {
  input.focus();
  input.dispatchEvent(new FocusEvent("focus"));
  flushSync();
}

/** Every id the input points at is in the document. */
function expectReferencesExist(input: HTMLInputElement) {
  for (const attr of ["aria-activedescendant", "aria-controls", "aria-describedby"]) {
    const ids = input.getAttribute(attr);
    if (!ids) continue;
    for (const id of ids.split(/\s+/)) {
      expect(document.getElementById(id), `${attr}="${id}" is in the document`).not.toBeNull();
    }
  }
  const active = input.getAttribute("aria-activedescendant");
  if (active) {
    const option = document.getElementById(active)!;
    expect(option.getAttribute("role")).toBe("option");
    const listbox = document.getElementById(input.getAttribute("aria-controls") ?? "");
    expect(listbox?.contains(option), "the active option is in the controlled listbox").toBe(true);
  }
}

async function expectAxeClean(input: HTMLInputElement) {
  const results = await axe.run(document.body, {
    runOnly: { type: "rule", values: ["aria-valid-attr-value", "duplicate-id-aria"] },
  });
  expect(
    results.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.html) })),
  ).toEqual([]);
  expectReferencesExist(input);
}

const PLACES = [
  { value: "a", label: "Aveiro" },
  { value: "b", label: "Braga" },
  { value: "c", label: "Coimbra" },
];

describe("Combobox aria references", () => {
  it("should_reference_only_rendered_ids_with_a_static_list", async () => {
    const input = mountInto(Combobox, { label: "Place", items: PLACES });
    expect(input.getAttribute("aria-expanded")).toBe("false");
    await expectAxeClean(input);

    open(input);
    key(input, "ArrowDown");
    expect(input.getAttribute("aria-activedescendant")).toBeTruthy();
    await expectAxeClean(input);

    key(input, "ArrowDown");
    key(input, "ArrowDown");
    key(input, "ArrowDown"); // wraps
    await expectAxeClean(input);

    type(input, "zzz"); // nothing matches
    key(input, "ArrowDown");
    expect(input.hasAttribute("aria-activedescendant")).toBe(false);
    await expectAxeClean(input);

    type(input, "a"); // Aveiro, Braga, Coimbra all contain an "a"
    key(input, "ArrowDown");
    const active = document.getElementById(input.getAttribute("aria-activedescendant")!)!;
    expect(active.textContent).toContain("Aveiro");
    await expectAxeClean(input);
  });

  it("should_navigate_grouped_items_in_the_order_they_are_drawn", () => {
    const input = mountInto(Combobox, {
      label: "Node",
      items: [
        { value: "a", label: "Alpha", group: "One" },
        { value: "b", label: "Beta", group: "Two" },
        { value: "c", label: "Gamma", group: "One" },
      ],
    });
    open(input);
    const seen: string[] = [];
    for (let i = 0; i < 3; i++) {
      key(input, "ArrowDown");
      seen.push(document.getElementById(input.getAttribute("aria-activedescendant")!)!.textContent!.trim());
    }
    expect(seen).toEqual(["Alpha", "Gamma", "Beta"]);
    key(input, "Enter");
    expect(input.value).toBe("Beta");
  });

  it("should_reference_only_rendered_ids_while_async_items_are_replaced", async () => {
    const six = Array.from({ length: 6 }, (_, i) => ({ value: `${i}`, label: `Rua Augusta ${i + 1}` }));
    const input = mountInto(ComboboxItemsHarness, { initial: six });
    const harness = component as unknown as {
      setItems(items: { value: string; label: string }[]): void;
      setLoading(loading: boolean): void;
    };
    open(input);
    for (let i = 0; i < 5; i++) key(input, "ArrowDown");
    await expectAxeClean(input);

    // The parent searches again: the list shows "Searching…" while the last
    // results are still its items. The active option is not drawn now.
    harness.setLoading(true);
    flushSync();
    await expectAxeClean(input);
    key(input, "ArrowDown");
    await expectAxeClean(input);

    // A shorter list arrives: the old position is past its end.
    harness.setItems(six.slice(0, 2));
    harness.setLoading(false);
    flushSync();
    await expectAxeClean(input);
    key(input, "ArrowDown");
    expect(input.getAttribute("aria-activedescendant")).toBeTruthy();
    await expectAxeClean(input);
  });

  it("should_keep_arrows_working_after_an_empty_list", () => {
    const input = mountInto(ComboboxItemsHarness, { initial: [] });
    const harness = component as unknown as { setItems(items: unknown[]): void };
    open(input);
    key(input, "ArrowDown"); // nothing to move to
    harness.setItems(PLACES); // the options arrive, no key typed
    flushSync();
    key(input, "ArrowDown");
    const active = input.getAttribute("aria-activedescendant");
    expect(active).toBeTruthy();
    expect(document.getElementById(active!)!.textContent).toContain("Aveiro");
  });

  it("should_reference_only_rendered_ids_in_the_real_address_search", async () => {
    const results = Array.from({ length: 3 }, (_, i) => ({
      lon: String(-9 - i / 100),
      lat: "38.7",
      display_name: `Rua Augusta ${i + 1}, Lisboa`,
    }));
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => results })));
    const input = mountInto(GeoSearch, { label: "Address" });
    await expectAxeClean(input);
    open(input);
    type(input, "rua augusta");
    // Combobox (300 ms) and GeoSearch (400 ms) debounce, then the fetch.
    await vi.waitFor(() => expect(target!.querySelectorAll(".combobox-item").length).toBe(3), {
      timeout: 3000,
    });
    key(input, "ArrowDown");
    key(input, "ArrowDown");
    expect(input.getAttribute("aria-activedescendant")).toBeTruthy();
    await expectAxeClean(input);
  });
});
