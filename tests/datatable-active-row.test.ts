// @vitest-environment jsdom
//
// DataTable active row + row hover callback.
// active_row_key: controlled prop that marks one row as active.
// on_row_hover: fires with the row on pointer/focus enter, null on leave.

import { mount, unmount, flushSync } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DataTable from "../components/DataTable.svelte";

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;
afterEach(() => {
  if (component) unmount(component);
  target?.remove();
  component = undefined;
  target = undefined;
});

const COLS = [
  { key: "name", label: "Name" },
  { key: "status", label: "Status" },
];
const ROWS = [
  { id: "1", name: "Alpha", status: "active" },
  { id: "2", name: "Beta", status: "paused" },
  { id: "3", name: "Gamma", status: "error" },
];

function render(props: Record<string, unknown> = {}) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(DataTable, {
    target,
    props: { columns: COLS, rows: ROWS, ...props },
  }) as Record<string, unknown>;
  flushSync();
  return target;
}

function dataRows(t: HTMLElement): HTMLElement[] {
  return [...t.querySelectorAll("tr.table-row")] as HTMLElement[];
}

// ─── active_row_key ──────────────────────────────────────────────

describe("active_row_key", () => {
  it("active row gets table-row-active class and aria-current", () => {
    const t = render({ active_row_key: "2" });
    const rows = dataRows(t);
    expect(rows[0].classList.contains("table-row-active")).toBe(false);
    expect(rows[1].classList.contains("table-row-active")).toBe(true);
    expect(rows[2].classList.contains("table-row-active")).toBe(false);
    expect(rows[1].getAttribute("aria-current")).toBe("true");
    expect(rows[0].hasAttribute("aria-current")).toBe(false);
  });

  it("changing active_row_key moves the class and aria-current", () => {
    const t = render({ active_row_key: "1" });
    let rows = dataRows(t);
    expect(rows[0].classList.contains("table-row-active")).toBe(true);
    expect(rows[0].getAttribute("aria-current")).toBe("true");

    // Re-render with a different active row — Svelte reactive update
    if (component) unmount(component);
    component = mount(DataTable, {
      target: t,
      props: { columns: COLS, rows: ROWS, active_row_key: "3" },
    }) as Record<string, unknown>;
    flushSync();
    rows = dataRows(t);
    expect(rows[0].classList.contains("table-row-active")).toBe(false);
    expect(rows[2].classList.contains("table-row-active")).toBe(true);
    expect(rows[2].getAttribute("aria-current")).toBe("true");
  });

  it("absent active_row_key: no row has the class or aria-current", () => {
    const t = render({});
    const rows = dataRows(t);
    for (const row of rows) {
      expect(row.classList.contains("table-row-active")).toBe(false);
      expect(row.hasAttribute("aria-current")).toBe(false);
    }
  });

  it("null active_row_key: same as absent", () => {
    const t = render({ active_row_key: null });
    const rows = dataRows(t);
    for (const row of rows) {
      expect(row.classList.contains("table-row-active")).toBe(false);
      expect(row.hasAttribute("aria-current")).toBe(false);
    }
  });

  it("active + selected coexist: both classes are present", () => {
    const t = render({
      active_row_key: "2",
      selectable: true,
      selected_rows: new Set(["2"]),
    });
    const rows = dataRows(t);
    expect(rows[1].classList.contains("table-row-active")).toBe(true);
    expect(rows[1].classList.contains("table-row-selected")).toBe(true);
    expect(rows[1].getAttribute("aria-current")).toBe("true");
  });

  it("active row does not change selected_rows", () => {
    const selected = new Set<string>();
    const t = render({
      active_row_key: "2",
      selectable: true,
      selected_rows: selected,
    });
    expect(selected.size).toBe(0);
  });
});

// ─── on_row_hover ────────────────────────────────────────────────

describe("on_row_hover", () => {
  it("fires with row object on pointerenter", () => {
    const on_row_hover = vi.fn();
    const t = render({ on_row_hover });
    const rows = dataRows(t);
    rows[1].dispatchEvent(new PointerEvent("pointerenter", { bubbles: true }));
    flushSync();
    expect(on_row_hover).toHaveBeenCalledTimes(1);
    expect(on_row_hover).toHaveBeenCalledWith(ROWS[1]);
  });

  it("fires null on pointerleave from the tbody", () => {
    const on_row_hover = vi.fn();
    const t = render({ on_row_hover });
    const rows = dataRows(t);
    rows[0].dispatchEvent(new PointerEvent("pointerenter", { bubbles: true }));
    flushSync();
    rows[0].dispatchEvent(new PointerEvent("pointerleave", { bubbles: true }));
    flushSync();
    expect(on_row_hover).toHaveBeenCalledTimes(2);
    expect(on_row_hover).toHaveBeenLastCalledWith(null);
  });

  it("fires at most once per row (no duplicate on intra-row cell moves)", () => {
    const on_row_hover = vi.fn();
    const t = render({ on_row_hover });
    const rows = dataRows(t);
    // Enter the row
    rows[0].dispatchEvent(new PointerEvent("pointerenter", { bubbles: true }));
    flushSync();
    // Another enter on the same row (cell boundary)
    rows[0].dispatchEvent(new PointerEvent("pointerenter", { bubbles: true }));
    flushSync();
    expect(on_row_hover).toHaveBeenCalledTimes(1);
  });

  it("moving from row A to row B fires B, not null+B", () => {
    const on_row_hover = vi.fn();
    const t = render({ on_row_hover });
    const rows = dataRows(t);
    rows[0].dispatchEvent(new PointerEvent("pointerenter", { bubbles: true }));
    flushSync();
    rows[1].dispatchEvent(new PointerEvent("pointerenter", { bubbles: true }));
    flushSync();
    // Should fire A then B — no null between consecutive rows
    expect(on_row_hover).toHaveBeenCalledTimes(2);
    expect(on_row_hover.mock.calls[0][0]).toBe(ROWS[0]);
    expect(on_row_hover.mock.calls[1][0]).toBe(ROWS[1]);
  });

  it("fires on focusin with the row", () => {
    const on_row_hover = vi.fn();
    const t = render({ on_row_hover });
    const rows = dataRows(t);
    rows[1].dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    flushSync();
    expect(on_row_hover).toHaveBeenCalledTimes(1);
    expect(on_row_hover).toHaveBeenCalledWith(ROWS[1]);
  });

  it("fires null on focusout", () => {
    const on_row_hover = vi.fn();
    const t = render({ on_row_hover });
    const rows = dataRows(t);
    rows[1].dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
    flushSync();
    rows[1].dispatchEvent(
      new FocusEvent("focusout", { bubbles: true, relatedTarget: null }),
    );
    flushSync();
    expect(on_row_hover).toHaveBeenCalledTimes(2);
    expect(on_row_hover).toHaveBeenLastCalledWith(null);
  });

  it("absent on_row_hover does not break pointer events", () => {
    const t = render({});
    const rows = dataRows(t);
    expect(() => {
      rows[0].dispatchEvent(
        new PointerEvent("pointerenter", { bubbles: true }),
      );
      rows[0].dispatchEvent(
        new PointerEvent("pointerleave", { bubbles: true }),
      );
      flushSync();
    }).not.toThrow();
  });

  it("does not interfere with on_row_click", () => {
    const on_row_click = vi.fn();
    const on_row_hover = vi.fn();
    const t = render({ on_row_click, on_row_hover });
    const rows = dataRows(t);
    rows[0].dispatchEvent(new PointerEvent("pointerenter", { bubbles: true }));
    flushSync();
    rows[0].click();
    flushSync();
    expect(on_row_hover).toHaveBeenCalledTimes(1);
    expect(on_row_click).toHaveBeenCalledTimes(1);
    expect(on_row_click).toHaveBeenCalledWith(ROWS[0]);
  });
});

// ─── card mode ───────────────────────────────────────────────────

describe("card mode", () => {
  beforeEach(() => {
    // Simulate matchMedia matching below the breakpoint
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query: string) => ({
        matches: true,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("active_row_key applies in card mode", () => {
    const t = render({ active_row_key: "2", responsive: true });
    const wrap = t.querySelector(".table-wrap");
    expect(wrap?.classList.contains("is-card")).toBe(true);
    const rows = dataRows(t);
    expect(rows[1].classList.contains("table-row-active")).toBe(true);
    expect(rows[1].getAttribute("aria-current")).toBe("true");
  });

  it("on_row_hover fires in card mode", () => {
    const on_row_hover = vi.fn();
    const t = render({ on_row_hover, responsive: true });
    const rows = dataRows(t);
    rows[0].dispatchEvent(new PointerEvent("pointerenter", { bubbles: true }));
    flushSync();
    expect(on_row_hover).toHaveBeenCalledWith(ROWS[0]);
  });
});
