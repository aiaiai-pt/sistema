// @vitest-environment jsdom
//
// atelier#1878 — MapPicker rendered its address search (GeoSearch → Combobox)
// without a label: the input was named only by its placeholder, which
// disappears as soon as a person types (WCAG 3.3.2, 1.3.1; Atelier portal
// accessibility audit). MapPicker now gives the search box a visible
// `<label for>`, `searchLabel`, default "Search address".
//
// The REAL GeoSearch and Combobox (no geocoder call: no initial coords).

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeAll, expect, it } from "vitest";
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

function searchInput(props: Record<string, unknown>) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(MapPicker, { target, props: { mode: "point", label: "Location", ...props } });
  flushSync();
  const input = target.querySelector("input[role='combobox']") as HTMLInputElement;
  expect(input).not.toBeNull();
  return input;
}

const labelText = (input: HTMLInputElement) =>
  [...(input.labels ?? [])].map((l) => l.textContent?.trim());

it("should_label_the_address_search_in_english_by_default", () => {
  expect(labelText(searchInput({}))).toEqual(["Search address"]);
});

it("should_label_the_address_search_with_the_host_label", () => {
  const input = searchInput({ searchLabel: "Pesquisar morada", searchPlaceholder: "Rua, nº, localidade" });
  expect(labelText(input)).toEqual(["Pesquisar morada"]);
  // The placeholder stays a hint, not the name.
  expect(input.placeholder).toBe("Rua, nº, localidade");
});

it("should_label_every_form_map_search_with_the_renderer_host_label", async () => {
  const { default: ActionFormRenderer } = await import("../components/ActionFormRenderer.svelte");
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(ActionFormRenderer, {
    target,
    props: {
      action: { key: "__create", label: "New" },
      mode: "admin-execute",
      parameters: [
        { key: "location", label: "Location", type: "geometry", widget: "geometry" },
        { key: "area", label: "Area", type: "geometry", widget: "geometry", ui_schema: { geometry_type: "Polygon" } },
        { key: "pin", label: "Pin", type: "geo" },
      ],
      mapSearchLabel: "Pesquisar morada",
    },
  });
  flushSync();
  const inputs = [...target.querySelectorAll<HTMLInputElement>("input[role='combobox']")];
  expect(inputs.length, "one search box per map field").toBe(3);
  for (const input of inputs) expect(labelText(input)).toEqual(["Pesquisar morada"]);
});
