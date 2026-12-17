// @vitest-environment jsdom
//
// atelier#1885 — a required or invalid Combobox / MapPicker must say so on the
// control a person operates, as Input and Select do (`aria-required="true"`,
// `aria-invalid="true"`), so a screen reader announces "required" / "invalid
// entry" on the field and not only through the visual asterisk and the
// disconnected error line (WCAG 1.3.1, 3.3.1, 4.1.2).
//
// Combobox: the `role="combobox"` input (aria-invalid since 0.81.0,
// aria-required since 0.82.0 — pinned here).
// MapPicker: it had no `required` prop and set neither attribute. The map
// canvas is `role="application"`, where ARIA allows `aria-invalid` (global)
// but not `aria-required` (axe `aria-allowed-attr`), so the address search
// box — a `role="combobox"` textbox, the keyboard way to place the pin —
// carries both, and the canvas carries `aria-invalid`. The search box takes no
// native `required`: a pin placed by a map click leaves it empty, and the
// browser would then block the host form's submit.
// ActionFormRenderer passes `required` and the field error through to both.
//
// The REAL GeoSearch and Combobox (no geocoder call: no initial coords).

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import ActionFormRenderer from "../components/ActionFormRenderer.svelte";
import Combobox from "../components/Combobox.svelte";
import MapPicker from "../components/MapPicker.svelte";

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;

beforeAll(() => {
  // jsdom gaps OpenLayers and watchTheme rely on.
  (globalThis as any).ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
});

afterEach(() => {
  if (component) unmount(component);
  component = undefined;
  target?.remove();
  target = undefined;
});

function render(Component: any, props: Record<string, unknown>) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(Component, { target, props });
  flushSync();
  return target;
}

const searchBox = (root: HTMLElement) =>
  root.querySelector("input[role='combobox']") as HTMLInputElement;
const canvas = (root: HTMLElement) =>
  root.querySelector("[role='application']") as HTMLElement;

describe("Combobox", () => {
  const items = [{ value: "a", label: "A" }];

  it("should_mark_the_input_required_and_invalid", () => {
    const input = searchBox(render(Combobox, { label: "Owner", items, required: true, error: "Pick one" }));
    expect(input.getAttribute("aria-required")).toBe("true");
    expect(input.getAttribute("aria-invalid")).toBe("true");
  });

  it("should_leave_an_optional_valid_input_unmarked", () => {
    const input = searchBox(render(Combobox, { label: "Owner", items }));
    expect(input.hasAttribute("aria-required")).toBe(false);
    expect(input.hasAttribute("aria-invalid")).toBe(false);
  });
});

describe("MapPicker", () => {
  it("should_mark_the_address_search_required_without_native_required", () => {
    const root = render(MapPicker, { mode: "point", label: "Location", required: true });
    const input = searchBox(root);
    expect(input.getAttribute("aria-required")).toBe("true");
    expect(input.required, "no native required: a map click leaves the box empty").toBe(false);
    expect(input.hasAttribute("aria-invalid")).toBe(false);
    // ARIA does not allow aria-required on role=application.
    expect(canvas(root).hasAttribute("aria-required")).toBe(false);
    expect(canvas(root).hasAttribute("aria-invalid")).toBe(false);
    // The visible label carries the same asterisk as Input / Select.
    expect(root.querySelector(".map-picker-label .required-mark")?.textContent).toBe("*");
  });

  it("should_mark_the_search_and_the_map_invalid_on_error", () => {
    const root = render(MapPicker, { mode: "point", label: "Location", error: "Outside the municipality" });
    expect(searchBox(root).getAttribute("aria-invalid")).toBe("true");
    expect(canvas(root).getAttribute("aria-invalid")).toBe("true");
    // Not required: neither the attribute nor the asterisk.
    expect(searchBox(root).hasAttribute("aria-required")).toBe(false);
    expect(root.querySelector(".required-mark")).toBeNull();
  });

  it("should_mark_a_shape_map_without_search_invalid", () => {
    const root = render(MapPicker, { mode: "polygon", label: "Area", search: false, error: "Draw the area" });
    expect(canvas(root).getAttribute("aria-invalid")).toBe("true");
  });
});

describe("ActionFormRenderer", () => {
  const ACTION = { key: "__create", label: "New" };

  it("should_pass_required_and_the_error_to_every_map_field", () => {
    const root = render(ActionFormRenderer, {
      action: ACTION,
      mode: "admin-execute",
      parameters: [
        { key: "location", label: "Location", type: "geometry", widget: "geometry", required: true },
        { key: "area", label: "Area", type: "geometry", widget: "geometry", required: true, ui_schema: { geometry_type: "Polygon" } },
        { key: "pin", label: "Pin", type: "geo", required: true },
      ],
      fieldErrors: { location: "Required", area: "Required", pin: "Required" },
    });
    const inputs = [...root.querySelectorAll<HTMLInputElement>("input[role='combobox']")];
    expect(inputs.length, "one search box per map field").toBe(3);
    for (const input of inputs) {
      expect(input.getAttribute("aria-required")).toBe("true");
      expect(input.getAttribute("aria-invalid")).toBe("true");
    }
    const maps = [...root.querySelectorAll<HTMLElement>("[role='application']")];
    expect(maps.length).toBe(3);
    for (const map of maps) expect(map.getAttribute("aria-invalid")).toBe("true");
  });

  it("should_pass_required_and_the_error_to_the_relationship_combobox", () => {
    const root = render(ActionFormRenderer, {
      action: ACTION,
      mode: "admin-execute",
      parameters: [
        {
          key: "rel:organization",
          label: "Organization",
          type: "relationship",
          required: true,
          relationship: { relCode: "organization", targetTypeCode: "organization", cardinality: "many_to_one" },
        },
      ],
      searchEntities: vi.fn().mockResolvedValue([]),
      fieldErrors: { "rel:organization": "Organization is required" },
    });
    const input = searchBox(root);
    expect(input.getAttribute("aria-required")).toBe("true");
    expect(input.getAttribute("aria-invalid")).toBe("true");
  });
});
