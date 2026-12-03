// @vitest-environment jsdom
//
// atelier#2905 (owner ruling D38) — a parameter can opt out of the
// sibling-address convention with `fill_from_map: false`.
//
// The convention: when a form declares a parameter keyed `address`, the
// address the person settles on a point map (a search pick, or the reverse
// geocode of a map click) fills it. Atelier A5 keys the statement's "address
// as the person said it" `address`, so the geocoder's text was saved as the
// person's own words, and a pin placed after typing overwrote them (DEV runs
// 202612031843 / 202612031918, legs 4, 5, 9, 16).
//
// Contract pinned here (the REAL renderer and MapPicker; GeoSearch is the
// recording stub, so the click path, a reverse geocode of NEW coords, can be
// fired without a map canvas):
//   - `fill_from_map: false` on the `address` parameter → neither a pick nor a
//     click's reverse geocode ever writes it; what the person typed stays.
//     Both shapes count: top-level (Atelier's form contract copies it there,
//     as it does `hint`) and `ui_schema.fill_from_map` (a declared action's
//     raw parameter, as the sheet declares it);
//   - no flag, or `fill_from_map: true` → fills, exactly as before.

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../components/GeoSearch.svelte", async () => ({
  default: (await import("./fixtures/GeoSearchStub.svelte")).default,
}));

import ActionFormRenderer from "../components/ActionFormRenderer.svelte";

type Stub = { props: Record<string, any> };
const g = globalThis as unknown as { __geoSearchStubs?: Stub[] };

const CLICKED: [number, number] = [-7.91, 40.66];
const GEOCODED = "Rua Formosa, Santa Cristina, 3500-134 Viseu, Portugal";
const PICKED = "Mangualde, Portugal";
const TYPED = "Rua Formosa, Viseu";

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;
let seen: Record<string, unknown>[] = [];

beforeEach(() => {
  g.__geoSearchStubs = [];
  seen = [];
});

afterEach(() => {
  if (component) {
    unmount(component);
    component = undefined;
  }
  target?.remove();
  target = undefined;
});

const pointGeometry = {
  key: "location",
  label: "Location",
  type: "geometry",
  widget: "geometry",
};
const legacyGeo = { key: "location", label: "Location", type: "geo" };
const POINT_BRANCHES: [string, Record<string, unknown>][] = [
  ["geometry (point mode)", pointGeometry],
  ["geo (legacy)", legacyGeo],
];

const address = (extra: Record<string, unknown> = {}) => ({
  key: "address",
  label: "Address",
  type: "string",
  ...extra,
});

/** The opt-out in both shapes a parameter can carry it. */
const OPT_OUT: [string, Record<string, unknown>][] = [
  ["top-level fill_from_map", { fill_from_map: false }],
  ["ui_schema.fill_from_map", { ui_schema: { fill_from_map: false } }],
];
const OPT_OUT_BRANCHES = POINT_BRANCHES.flatMap(([branch, param]) =>
  OPT_OUT.map(([shape, flag]) => [`${branch}, ${shape}`, param, flag] as const),
);

function render(parameters: Record<string, unknown>[]) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(ActionFormRenderer, {
    target,
    props: {
      action: { key: "__create", label: "New occurrence" },
      mode: "admin-execute",
      parameters,
      onchange: (payload: Record<string, unknown>) => seen.push(payload),
    },
  });
  flushSync();
  const stubs = g.__geoSearchStubs ?? [];
  expect(stubs.length, "one map field, one GeoSearch").toBe(1);
  return { t: target, search: stubs[0] };
}

function rawAddress(): unknown {
  const last = seen[seen.length - 1] as {
    form?: { raw_values?: Record<string, unknown> };
  };
  return last?.form?.raw_values?.address;
}

function fieldValue(t: HTMLElement): string {
  return (t.querySelector("input[name='address']") as HTMLInputElement).value;
}

function type(t: HTMLElement, text: string) {
  const input = t.querySelector("input[name='address']") as HTMLInputElement;
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  flushSync();
}

/** The person clicks the map: the picker's placement, then the click's
 *  reverse geocode answering, as GeoSearch reports it. */
function click(search: Stub) {
  search.props.onlocation(CLICKED[0], CLICKED[1]);
  flushSync();
  search.props.onresolved(GEOCODED, { source: "reverse", coords: CLICKED });
  flushSync();
}

function pick(search: Stub) {
  search.props.onresolved(PICKED, { source: "pick" });
  flushSync();
}

describe("fill_from_map: false — the map never writes the parameter", () => {
  it.each(OPT_OUT_BRANCHES)(
    "%s: a map click leaves an untouched address empty",
    (_name, param, flag) => {
      const { t, search } = render([param, address(flag)]);
      click(search);
      expect(fieldValue(t)).toBe("");
      expect(rawAddress() ?? "").toBe("");
    },
  );

  it.each(OPT_OUT_BRANCHES)(
    "%s: a search pick leaves an untouched address empty",
    (_name, param, flag) => {
      const { t, search } = render([param, address(flag)]);
      pick(search);
      expect(fieldValue(t)).toBe("");
      expect(rawAddress() ?? "").toBe("");
    },
  );

  it.each(OPT_OUT_BRANCHES)(
    "%s: what the person typed survives a later pin and a later pick",
    (_name, param, flag) => {
      const { t, search } = render([param, address(flag)]);
      type(t, TYPED);
      click(search);
      pick(search);
      expect(fieldValue(t)).toBe(TYPED);
      expect(rawAddress()).toBe(TYPED);
    },
  );
});

describe("the convention is unchanged without the opt-out", () => {
  it.each(POINT_BRANCHES)(
    "%s: no flag → a map click fills `address`",
    (_name, param) => {
      const { t, search } = render([param, address()]);
      click(search);
      expect(fieldValue(t)).toBe(GEOCODED);
      expect(rawAddress()).toBe(GEOCODED);
    },
  );

  it.each(POINT_BRANCHES)(
    "%s: fill_from_map: true → a search pick fills `address`",
    (_name, param) => {
      const { t, search } = render([param, address({ fill_from_map: true })]);
      pick(search);
      expect(fieldValue(t)).toBe(PICKED);
      expect(rawAddress()).toBe(PICKED);
    },
  );

  it.each(POINT_BRANCHES)(
    "%s: a ui_schema without the flag → a map click fills `address`",
    (_name, param) => {
      const { t, search } = render([param, address({ ui_schema: { hint: "As the person said it." } })]);
      click(search);
      expect(fieldValue(t)).toBe(GEOCODED);
      expect(rawAddress()).toBe(GEOCODED);
    },
  );
});
