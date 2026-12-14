// @vitest-environment jsdom
//
// A table needs an accessible name of its own. Attributes spread onto
// DataTable land on its wrapper div, so `caption` names the <table> itself
// (the same prop EChart uses for its data table).
//
// atelier#1878 — the name was an `aria-label` on the <table>, with no
// <caption> element: a table's caption is its native name, read out with it
// and listed by screen readers' table navigation (WCAG 1.3.1; Atelier portal
// accessibility audit). `caption` now renders a <caption>, the table's first
// child, visually hidden unless `captionVisible`. The text is hidden on an
// inner span, not the caption box itself: clipping a display:table-caption
// box leaks visibly in some engines (see EChart). No aria-label, so the
// table is not named twice.

import { mount, unmount } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import DataTable from "../components/DataTable.svelte";
import { injectComponentCss } from "./fixtures/component-css";

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;
let removeCss: (() => void) | undefined;
afterEach(() => {
  if (component) unmount(component);
  removeCss?.();
  target?.remove();
  component = undefined;
  target = undefined;
  removeCss = undefined;
});

const render = (props: Record<string, unknown>) => {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(DataTable, { target, props: { columns: [{ key: "name", label: "Place" }], rows: [{ id: "1", name: "Sydney" }], ...props } }) as Record<string, unknown>;
  const table = target.querySelector("table")!;
  removeCss = injectComponentCss("components/DataTable.svelte", table);
  return table;
};

/** Visually hidden: clipped to nothing, out of the flow. */
const isVisuallyHidden = (el: Element) => {
  const s = getComputedStyle(el);
  return s.position === "absolute" && s.overflow === "hidden" && (s.clipPath === "inset(50%)" || s.clip !== "auto");
};

describe("DataTable caption", () => {
  it("should_name_the_table_with_a_caption_element", () => {
    const table = render({ caption: "Usual weather by place" });
    const caption = table.querySelector("caption");
    expect(caption, "a <caption> element").not.toBeNull();
    expect(table.firstElementChild, "the caption is the table's first child").toBe(caption);
    expect(caption!.textContent!.trim()).toBe("Usual weather by place");
    // Named once, by the caption.
    expect(table.hasAttribute("aria-label")).toBe(false);
  });

  it("should_hide_the_caption_visually_by_default", () => {
    const caption = render({ caption: "Usual weather by place" }).querySelector("caption")!;
    const text = caption.querySelector("span")!;
    expect(text.textContent).toBe("Usual weather by place");
    expect(isVisuallyHidden(text), "the caption text is visually hidden").toBe(true);
    expect(isVisuallyHidden(caption), "the caption box itself is not clipped").toBe(false);
  });

  it("should_show_the_caption_when_captionVisible", () => {
    const caption = render({ caption: "Usual weather by place", captionVisible: true }).querySelector("caption")!;
    expect(caption.textContent!.trim()).toBe("Usual weather by place");
    for (const el of [caption, ...caption.querySelectorAll("*")]) {
      expect(isVisuallyHidden(el)).toBe(false);
    }
  });

  it("should_leave_the_table_unnamed_without_a_caption", () => {
    const table = render({});
    expect(table.querySelector("caption")).toBeNull();
    expect(table.hasAttribute("aria-label")).toBe(false);
  });
});
