// @vitest-environment jsdom
//
// A form's map field searches addresses in a Combobox. Its "No results found"
// and "Searching…" lines took no host text, so a Portuguese citizen form read
// them in English (Atelier portal, live on DEV 2026-12-08) though the host
// already gave the renderer `noResultsLabel` / `searchingLabel` for its
// reference pickers. The renderer now forwards those to every map field, and
// MapPicker hands them to its search box.

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("../components/GeoSearch.svelte", async () => ({
  default: (await import("./fixtures/GeoSearchStub.svelte")).default,
}));

import ActionFormRenderer from "../components/ActionFormRenderer.svelte";
import MapPicker from "../components/MapPicker.svelte";

type Stub = { props: Record<string, unknown> };
const g = globalThis as unknown as { __geoSearchStubs?: Stub[] };

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;

beforeEach(() => {
  g.__geoSearchStubs = [];
});

afterEach(() => {
  if (component) unmount(component);
  component = undefined;
  target?.remove();
  target = undefined;
});

function host(): HTMLElement {
  target = document.createElement("div");
  document.body.appendChild(target);
  return target;
}

const LISBON: [number, number] = [-9.1393, 38.7223];
const PARAMS = [
  {
    key: "location",
    label: "Location",
    type: "geometry",
    widget: "geometry",
    default_value: { type: "Point", coordinates: LISBON },
  },
  {
    key: "area",
    label: "Area",
    type: "geometry",
    widget: "geometry",
    ui_schema: { geometry_type: "Polygon" },
  },
  { key: "pin", label: "Pin", type: "geo" },
];

it("every map field's search box reads the host's no-results and searching text", () => {
  component = mount(ActionFormRenderer, {
    target: host(),
    props: {
      action: { key: "__create", label: "New" },
      mode: "admin-execute",
      parameters: PARAMS,
      noResultsLabel: "Sem resultados",
      searchingLabel: "A pesquisar…",
    },
  });
  flushSync();
  const stubs = g.__geoSearchStubs ?? [];
  expect(stubs.length, "one search box per map field").toBe(PARAMS.length);
  for (const stub of stubs) {
    expect(stub.props.noResultsLabel).toBe("Sem resultados");
    expect(stub.props.searchingLabel).toBe("A pesquisar…");
  }
});

it("MapPicker hands its search texts to its search box", () => {
  component = mount(MapPicker, {
    target: host(),
    props: {
      mode: "point",
      label: "Location",
      searchNoResultsLabel: "Sin resultados",
      searchingLabel: "Buscando…",
    },
  });
  flushSync();
  const [stub] = g.__geoSearchStubs ?? [];
  expect(stub.props.noResultsLabel).toBe("Sin resultados");
  expect(stub.props.searchingLabel).toBe("Buscando…");
});

it("with none given, the search box keeps its own defaults", () => {
  component = mount(MapPicker, { target: host(), props: { mode: "point", label: "Location" } });
  flushSync();
  const [stub] = g.__geoSearchStubs ?? [];
  expect(stub.props.noResultsLabel).toBeUndefined();
  expect(stub.props.searchingLabel).toBeUndefined();
});
