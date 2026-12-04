// @vitest-environment jsdom
//
// atelier#2838 (D1:location-create:picked-address-not-kept) — the address a
// point picker resolves fills the field the form DECLARES, not only a
// parameter keyed `address`.
//
// The renderer's sibling-address convention filled only a parameter keyed
// exactly `address`. Atelier's core location keeps its address in
// `location_full_address`, so on "New location" the Point picker showed the
// reverse-geocoded address in its search box, the Address field stayed empty,
// and the created place read "Address -".
//
// Contract pinned here:
//   - a point picker's `ui_schema.map.address_field` names the parameter its
//     resolved address fills (geometry point mode and the legacy geo param);
//   - undeclared → `address`, exactly as before;
//   - a declared field the form does not render gets nothing (no invented
//     value), and the person can still edit the field afterwards.
//
// GeoSearch is the recording stub (tests/fixtures/GeoSearchStub.svelte): a map
// click's reverse geocode is fired through the `onresolved` MapPicker gives it,
// as in tests/map-picker-address.test.ts (jsdom has no canvas to click).

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../components/GeoSearch.svelte", async () => ({
  default: (await import("./fixtures/GeoSearchStub.svelte")).default,
}));

import ActionFormRenderer from "../components/ActionFormRenderer.svelte";
import { mapAddressField } from "../components/action-form-renderer-widgets";

type Stub = { props: Record<string, any> };
const g = globalThis as unknown as { __geoSearchStubs?: Stub[] };

const CLICKED: [number, number] = [-8.6538, 40.6405];
const RESOLVED =
  "Campo Desportivo do Seminário, Rua das Cardadeiras, Bairro do Vouga, 3800-205 Aveiro";

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;
let seen: Record<string, unknown>[] = [];

beforeEach(() => {
  g.__geoSearchStubs = [];
  seen = [];
});

afterEach(() => {
  if (component) unmount(component);
  component = undefined;
  target?.remove();
  target = undefined;
});

function render(parameters: Record<string, unknown>[]) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(ActionFormRenderer, {
    target,
    props: {
      action: { key: "__create", label: "New location" },
      mode: "admin-execute",
      parameters,
      onchange: (payload: Record<string, unknown>) => seen.push(payload),
    },
  });
  flushSync();
  const stubs = g.__geoSearchStubs ?? [];
  expect(stubs.length, "one map picker").toBe(1);
  return { t: target, search: stubs[0] };
}

/** The person clicks the map; the picker's reverse geocode answers. */
function clickResolves(search: Stub, displayName: string) {
  search.props.onresolved(displayName, { source: "reverse", coords: CLICKED });
  flushSync();
}

function rawValues(): Record<string, unknown> {
  const last = seen[seen.length - 1] as {
    form?: { raw_values?: Record<string, unknown> };
  };
  return last?.form?.raw_values ?? {};
}

const name = { key: "location_name", label: "Name", type: "string" };
const fullAddress = {
  key: "location_full_address",
  label: "Address",
  type: "string",
};
const address = { key: "address", label: "Address", type: "string" };
const declared = { map: { address_field: "location_full_address" } };

const pointGeometry = (ui_schema?: unknown) => ({
  key: "location_point",
  label: "Point",
  type: "geometry",
  widget: "geometry",
  ...(ui_schema ? { ui_schema } : {}),
});
const legacyGeo = (ui_schema?: unknown) => ({
  key: "location",
  label: "Point",
  type: "geo",
  ...(ui_schema ? { ui_schema } : {}),
});

const POINT_BRANCHES: [string, (ui?: unknown) => Record<string, unknown>][] = [
  ["geometry (point mode)", pointGeometry],
  ["geo (legacy)", legacyGeo],
];

describe("mapAddressField", () => {
  it("reads ui_schema.map.address_field", () => {
    expect(mapAddressField({ ui_schema: declared })).toBe(
      "location_full_address",
    );
  });

  it("defaults to `address` when undeclared, blank or not a string", () => {
    expect(mapAddressField({})).toBe("address");
    expect(
      mapAddressField({ ui_schema: { map: { address_field: "  " } } }),
    ).toBe("address");
    expect(mapAddressField({ ui_schema: { map: { address_field: 7 } } })).toBe(
      "address",
    );
  });
});

describe("the point picker's resolved address fills the declared field", () => {
  it.each(POINT_BRANCHES)(
    "%s: a map click fills `ui_schema.map.address_field`",
    (_branch, picker) => {
      const { t, search } = render([name, picker(declared), fullAddress]);
      clickResolves(search, RESOLVED);
      expect(rawValues().location_full_address).toBe(RESOLVED);
      const field = t.querySelector(
        "input[name='location_full_address']",
      ) as HTMLInputElement;
      expect(field.value).toBe(RESOLVED);
    },
  );

  it.each(POINT_BRANCHES)(
    "%s: the person can still edit the filled address",
    (_branch, picker) => {
      const { t, search } = render([name, picker(declared), fullAddress]);
      clickResolves(search, RESOLVED);
      const field = t.querySelector(
        "input[name='location_full_address']",
      ) as HTMLInputElement;
      field.value = "Rua das Cardadeiras 4, Aveiro";
      field.dispatchEvent(new Event("input", { bubbles: true }));
      flushSync();
      expect(rawValues().location_full_address).toBe(
        "Rua das Cardadeiras 4, Aveiro",
      );
    },
  );

  it.each(POINT_BRANCHES)(
    "%s: a declared field fills instead of `address`, never both",
    (_branch, picker) => {
      const { search } = render([picker(declared), fullAddress, address]);
      clickResolves(search, RESOLVED);
      expect(rawValues().location_full_address).toBe(RESOLVED);
      expect(rawValues().address ?? "").toBe("");
    },
  );

  it.each(POINT_BRANCHES)(
    "%s: undeclared, the address still fills a parameter keyed `address`",
    (_branch, picker) => {
      const { search } = render([picker(), address, fullAddress]);
      clickResolves(search, RESOLVED);
      expect(rawValues().address).toBe(RESOLVED);
      expect(rawValues().location_full_address ?? "").toBe("");
    },
  );

  it("a declared field the form does not render gets nothing", () => {
    const { search } = render([name, pointGeometry(declared)]);
    clickResolves(search, RESOLVED);
    expect("location_full_address" in rawValues()).toBe(false);
  });

  it.each(POINT_BRANCHES)(
    "%s: a declared field that opts out (fill_from_map: false) is never written",
    (_branch, picker) => {
      // 0.66.0's opt-out (atelier#2905 D38) holds for the declared field too.
      const ownWords = { ...fullAddress, fill_from_map: false };
      const { search } = render([picker(declared), ownWords]);
      clickResolves(search, RESOLVED);
      expect(rawValues().location_full_address ?? "").toBe("");
    },
  );
});
