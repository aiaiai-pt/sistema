// @vitest-environment jsdom
//
// atelier#2838 RC6 (B3-01) — a form map's address search speaks the host's
// language.
//
// MapPicker rendered its GeoSearch with the placeholder hard-coded as
// "Search address or place...", and ActionFormRenderer had no way to pass
// one: the Atelier console's Portuguese "Ponto" field read "Search address or
// place..." though the catalog holds the Portuguese string.
//
// Contract pinned here (the REAL renderer, MapPicker and GeoSearch, with
// `fetch` stubbed):
//   - MapPicker `searchPlaceholder` is its GeoSearch box's placeholder;
//   - ActionFormRenderer `mapSearchPlaceholder` reaches the MapPicker of every
//     map branch (a `geometry` param in point mode, in a shape mode, and a
//     legacy `geo` param);
//   - unset → today's English, unchanged.

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ActionFormRenderer from "../components/ActionFormRenderer.svelte";
import MapPicker from "../components/MapPicker.svelte";

const PT = "Pesquisar morada ou local...";
const DEFAULT = "Search address or place...";
const LISBON: [number, number] = [-9.1393, 38.7223];
const SQUARE = [
  [
    [-9.14, 38.72],
    [-9.13, 38.72],
    [-9.13, 38.73],
    [-9.14, 38.73],
    [-9.14, 38.72],
  ],
];

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;

beforeEach(() => {
  // The point branches reverse-geocode the pin they open with.
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({
      ok: true,
      json: async () => ({
        display_name: "Rua Augusta 1, Lisboa",
        type: "house",
      }),
    })),
  );
});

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
  component = mount(Component, { target, props });
  flushSync();
  return target;
}

/** The placeholder the person sees in the map's address search box. */
function searchPlaceholder(t: HTMLElement): string | null {
  const input = t.querySelector("input[role='combobox']");
  expect(input, "the map's search box renders").not.toBeNull();
  return input!.getAttribute("placeholder");
}

const BRANCHES: [string, Record<string, unknown>][] = [
  [
    "geometry (point mode)",
    {
      key: "point",
      label: "Ponto",
      type: "geometry",
      widget: "geometry",
      default_value: { type: "Point", coordinates: LISBON },
    },
  ],
  [
    "geometry (shape mode)",
    {
      key: "area",
      label: "Área",
      type: "geometry",
      widget: "geometry",
      geometry_type: "Polygon",
      default_value: { type: "Polygon", coordinates: SQUARE },
    },
  ],
  [
    "geo (legacy)",
    { key: "point", label: "Ponto", type: "geo", default_value: LISBON },
  ],
];

function renderForm(
  parameter: Record<string, unknown>,
  props: Record<string, unknown> = {},
) {
  return mountInto(ActionFormRenderer, {
    action: { key: "__create", label: "Novo local" },
    mode: "admin-execute",
    parameters: [parameter],
    ...props,
  });
}

describe("MapPicker searchPlaceholder", () => {
  it("is the search box's placeholder", () => {
    expect(
      searchPlaceholder(mountInto(MapPicker, { searchPlaceholder: PT })),
    ).toBe(PT);
  });

  it("keeps today's English when unset", () => {
    expect(searchPlaceholder(mountInto(MapPicker, {}))).toBe(DEFAULT);
  });
});

describe("ActionFormRenderer mapSearchPlaceholder", () => {
  for (const [branch, parameter] of BRANCHES) {
    it(`reaches the map's search box: ${branch}`, () => {
      expect(
        searchPlaceholder(renderForm(parameter, { mapSearchPlaceholder: PT })),
      ).toBe(PT);
    });

    it(`keeps today's English when the host sets none: ${branch}`, () => {
      expect(searchPlaceholder(renderForm(parameter))).toBe(DEFAULT);
    });
  }
});
