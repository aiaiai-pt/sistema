// @vitest-environment jsdom
//
// atelier#2905 D41 #3 — the Combobox additions the Place field needs, each
// optional and OFF by default:
//   - `freeText`: the input shows the person's own text (`query`, bindable)
//     at all times. A pick does not replace or clear it, and closing the list
//     keeps it. Off: a pick clears the query and the closed input shows the
//     picked label, as before.
//   - `groupNotes`: a muted, non-selectable line under a group's heading
//     ("Places could not be searched…"). A group with a note and no items
//     still shows, first.
//   - `describedby`: more ids for the input's aria-describedby (the Place
//     field's choice line), after the help/error line's.

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Combobox from "../components/Combobox.svelte";
import Harness from "./fixtures/ComboboxQueryHarness.svelte";

type H = { query: string; items: unknown[] };
const g = globalThis as unknown as { __comboboxHarness: H };

const ITEMS = [
  { value: "p1", label: "Rua do Carmo", group: "Places" },
  { value: "a1", label: "Rua do Carmo 14, Abrantes", group: "Addresses" },
];

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;

beforeEach(() => {
  target = document.createElement("div");
  document.body.appendChild(target);
});

afterEach(() => {
  if (component) unmount(component);
  component = undefined;
  target?.remove();
  document.body.innerHTML = "";
  vi.useRealTimers();
});

function render(C: any, props: Record<string, unknown>) {
  component = mount(C, { target: target!, props });
  flushSync();
  return target!.querySelector("input[role='combobox']") as HTMLInputElement;
}

function type(input: HTMLInputElement, text: string) {
  input.focus();
  flushSync();
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  flushSync();
}

function option(name: string): HTMLElement {
  const found = [...document.querySelectorAll("[role='option']")].find(
    (el) => el.textContent?.trim() === name,
  );
  expect(found, `option "${name}"`).toBeTruthy();
  return found as HTMLElement;
}

function pick(name: string) {
  option(name).dispatchEvent(
    new MouseEvent("mousedown", { bubbles: true, cancelable: true }),
  );
  flushSync();
}

describe("freeText off (default): unchanged", () => {
  it("a pick clears the query and the closed input shows the picked label", () => {
    const onchange = vi.fn();
    const input = render(Combobox, { items: ITEMS, onchange });
    type(input, "carmo");
    pick("Rua do Carmo");
    expect(onchange).toHaveBeenCalledWith("p1");
    expect(input.value).toBe("Rua do Carmo");
  });

  it("no groupNotes, no describedby: no note line, describedby as before", () => {
    const input = render(Combobox, { items: ITEMS, help: "Pick one" });
    type(input, "c");
    expect(document.querySelector(".combobox-note")).toBeNull();
    const hint = target!.querySelector(".combobox-help") as HTMLElement;
    expect(input.getAttribute("aria-describedby")).toBe(hint.id);
  });
});

describe("freeText", () => {
  it("the typed text stays in the input across a pick, and the bound query keeps it", () => {
    const onchange = vi.fn();
    const input = render(Harness, {
      freeText: true,
      initialItems: ITEMS,
      onchange,
    });
    type(input, "carmo");
    expect(g.__comboboxHarness.query).toBe("carmo");
    pick("Rua do Carmo 14, Abrantes");
    expect(onchange).toHaveBeenCalledWith("a1");
    expect(input.value).toBe("carmo");
    expect(g.__comboboxHarness.query).toBe("carmo");
  });

  it("closing the list keeps the text", () => {
    const input = render(Harness, { freeText: true, initialItems: ITEMS });
    type(input, "carmo");
    input.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    document.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
    );
    flushSync();
    expect(input.getAttribute("aria-expanded")).toBe("false");
    expect(input.value).toBe("carmo");
    expect(g.__comboboxHarness.query).toBe("carmo");
  });

  it("shows a query set from outside, open or closed", () => {
    const input = render(Harness, {
      freeText: true,
      initialQuery: "Rua Direita 12",
    });
    expect(input.value).toBe("Rua Direita 12");
    g.__comboboxHarness.query = "Largo do Carmo";
    flushSync();
    expect(input.value).toBe("Largo do Carmo");
  });

  it("searches on typing only: a query set from outside does not call onsearch", async () => {
    vi.useFakeTimers();
    const onsearch = vi.fn();
    const input = render(Harness, {
      freeText: true,
      initialQuery: "Rua Direita 12",
      onsearch,
    });
    vi.advanceTimersByTime(1000);
    expect(onsearch).not.toHaveBeenCalled();
    type(input, "rua do carmo");
    vi.advanceTimersByTime(299);
    expect(onsearch).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onsearch).toHaveBeenCalledWith("rua do carmo");
  });
});

describe("groupNotes", () => {
  it("a note-only group shows its heading and the note first, and is not selectable", () => {
    const onchange = vi.fn();
    const input = render(Combobox, {
      items: [ITEMS[1]],
      onsearch: () => {},
      groupNotes: {
        Places:
          "Places could not be searched. Addresses and the map still work.",
      },
      onchange,
    });
    type(input, "carmo");
    const list = document.querySelector("[role='listbox']") as HTMLElement;
    const rows = [...list.children].map((li) => li.textContent?.trim());
    expect(rows).toEqual([
      "Places",
      "Places could not be searched. Addresses and the map still work.",
      "Addresses",
      "Rua do Carmo 14, Abrantes",
    ]);
    const note = option(
      "Places could not be searched. Addresses and the map still work.",
    );
    expect(note.classList.contains("combobox-note")).toBe(true);
    expect(note.getAttribute("aria-disabled")).toBe("true");
    note.dispatchEvent(
      new MouseEvent("mousedown", { bubbles: true, cancelable: true }),
    );
    flushSync();
    expect(onchange).not.toHaveBeenCalled();
    // Arrow keys move through the items only.
    input.dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
    );
    input.dispatchEvent(
      new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
    );
    flushSync();
    expect(onchange).toHaveBeenCalledWith("a1");
  });

  it("with no items at all, the note shows instead of 'No results found'", () => {
    const input = render(Combobox, {
      items: [],
      onsearch: () => {},
      groupNotes: { Places: "Places could not be searched." },
    });
    type(input, "carmo");
    const list = document.querySelector("[role='listbox']") as HTMLElement;
    expect(list.textContent).not.toContain("No results found");
    expect(list.textContent).toContain("Places could not be searched.");
  });

  it("a group with items shows its note under the heading, before the items", () => {
    const input = render(Combobox, {
      items: ITEMS,
      onsearch: () => {},
      groupNotes: { Places: "Nearest first" },
    });
    type(input, "carmo");
    const list = document.querySelector("[role='listbox']") as HTMLElement;
    expect([...list.children].map((li) => li.textContent?.trim())).toEqual([
      "Places",
      "Nearest first",
      "Rua do Carmo",
      "Addresses",
      "Rua do Carmo 14, Abrantes",
    ]);
  });
});

describe("describedby", () => {
  it("adds its ids after the help line's", () => {
    const input = render(Combobox, {
      items: ITEMS,
      help: "Type an address",
      describedby: "choice-line",
    });
    const hint = target!.querySelector(".combobox-help") as HTMLElement;
    expect(input.getAttribute("aria-describedby")).toBe(
      `${hint.id} choice-line`,
    );
  });

  it("stands alone when there is no help line", () => {
    const input = render(Combobox, {
      items: ITEMS,
      describedby: "choice-line",
    });
    expect(input.getAttribute("aria-describedby")).toBe("choice-line");
  });
});
