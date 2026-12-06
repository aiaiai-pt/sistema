// @vitest-environment jsdom
//
// An async Combobox (`onsearch` set: the parent owns `items`) asks for its
// options when it opens. Before, `onsearch` fired only once the person typed,
// so a picker over a populated list opened on "No results found" — a false
// empty state (Atelier relationship pickers on DEV, 2026-12-06).

import { flushSync, mount, unmount } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import Combobox from "../components/Combobox.svelte";

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;

afterEach(() => {
  if (component) unmount(component);
  component = undefined;
  target?.remove();
  target = undefined;
});

function render(props: Record<string, unknown>) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(Combobox, { target, props });
  flushSync();
  return target.querySelector("input[role='combobox']") as HTMLInputElement;
}

describe("Combobox with onsearch", () => {
  it("asks for the initial options when it opens, once per opening", () => {
    const onsearch = vi.fn();
    const input = render({ label: "Place", items: [], onsearch });
    expect(onsearch).not.toHaveBeenCalled();

    input.focus();
    input.dispatchEvent(new FocusEvent("focus"));
    flushSync();
    expect(onsearch).toHaveBeenCalledTimes(1);
    expect(onsearch).toHaveBeenCalledWith("");

    flushSync();
    expect(onsearch).toHaveBeenCalledTimes(1);
  });

  it("leaves a list the parent already filled alone", () => {
    // GeoSearch pre-fills the reverse-geocoded entry and treats an empty
    // query as "clear": asking here would wipe the entry it just resolved.
    const onsearch = vi.fn();
    const input = render({ label: "Place", items: [{ value: "a", label: "A" }], onsearch });
    input.dispatchEvent(new FocusEvent("focus"));
    flushSync();
    expect(onsearch).not.toHaveBeenCalled();
  });

  it("does not ask on open when the parent filters locally", () => {
    const input = render({ label: "Place", items: [{ value: "a", label: "A" }] });
    input.dispatchEvent(new FocusEvent("focus"));
    flushSync();
    expect(target!.querySelectorAll("[role='option']").length).toBe(1);
  });
});
