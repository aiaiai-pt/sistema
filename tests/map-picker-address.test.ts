// @vitest-environment jsdom
//
// MapPicker's `onaddress` is the address the PERSON settles: a search pick or
// the reverse geocode of a map click. The reverse geocode of the initial
// `value` (the pin an edit form opens with) only fills the search box and
// never reaches `onaddress`; otherwise every edit form overwrote its stored
// address on open.
//
// GeoSearch is replaced by a stub that exposes the `onresolved` MapPicker
// gives it, so the click path (a reverse geocode of NEW coords) can be fired
// directly: jsdom has no canvas, so a real map click cannot be driven. The
// real GeoSearch → MapPicker → renderer wiring is covered in
// tests/action-form-geocoder-url.test.ts.

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("../components/GeoSearch.svelte", async () => ({
  default: (await import("./fixtures/GeoSearchStub.svelte")).default,
}));

import MapPicker from "../components/MapPicker.svelte";

type Stub = { props: Record<string, any> };
const g = globalThis as unknown as { __geoSearchStubs?: Stub[] };

const STORED: [number, number] = [-9.1393, 38.7223];
const CLICKED: [number, number] = [-9.15, 38.71];

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;

beforeEach(() => {
  g.__geoSearchStubs = [];
});

afterEach(() => {
  if (component) {
    unmount(component);
    component = undefined;
  }
  target?.remove();
  target = undefined;
});

function render(props: Record<string, unknown>) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(MapPicker, { target, props: { mode: "point", label: "Location", ...props } });
  flushSync();
  const stubs = g.__geoSearchStubs ?? [];
  expect(stubs.length).toBe(1);
  return stubs[0];
}

it("seeds the search box with the initial value's coords", () => {
  const search = render({ value: STORED, onaddress: vi.fn() });
  expect(search.props.coords).toEqual(STORED);
});

it("the reverse geocode of the initial value does not fire onaddress", () => {
  const onaddress = vi.fn();
  const search = render({ value: STORED, onaddress });
  search.props.onresolved("Stored street", { source: "reverse", coords: STORED });
  expect(onaddress).not.toHaveBeenCalled();
});

it("a map click's reverse geocode fires onaddress, before or after the initial one", () => {
  const onaddress = vi.fn();
  const search = render({ value: STORED, onaddress });
  // The click lands before the initial reverse answers…
  search.props.onresolved("Clicked street", { source: "reverse", coords: CLICKED });
  expect(onaddress).toHaveBeenLastCalledWith("Clicked street");
  // …then the late initial answer is still dropped (no stale overwrite)…
  search.props.onresolved("Stored street", { source: "reverse", coords: STORED });
  expect(onaddress).toHaveBeenCalledTimes(1);
  // …and a later click back on the stored spot fills it again.
  search.props.onresolved("Stored street", { source: "reverse", coords: STORED });
  expect(onaddress).toHaveBeenCalledTimes(2);
});

it("a search pick fires onaddress, even while the initial reverse is pending", () => {
  const onaddress = vi.fn();
  const search = render({ value: STORED, onaddress });
  search.props.onresolved("Picked square", { source: "pick" });
  expect(onaddress).toHaveBeenCalledWith("Picked square");
});

it("with no initial value, every reverse geocode fires onaddress", () => {
  const onaddress = vi.fn();
  const search = render({ onaddress });
  search.props.onresolved("Clicked street", { source: "reverse", coords: STORED });
  expect(onaddress).toHaveBeenCalledWith("Clicked street");
});

it("a create form's first click still fills the address (the value it feeds back is not an initial value)", async () => {
  // DEV 2026-12-01 (Atelier A5, a5proofd): a create form opens with no value; the
  // renderer feeds the clicked point back as `value`, and 0.63.0 took that first
  // value for the mount-time one and dropped the click's own reverse geocode, so
  // the sibling `address` never filled.
  const Harness = (await import("./fixtures/MapPickerCreateHarness.svelte")).default;
  const onaddress = vi.fn();
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(Harness, { target, props: { onaddress } });
  flushSync();
  const stubs = g.__geoSearchStubs ?? [];
  const search = stubs[stubs.length - 1];
  // The person places the point (jsdom has no map, so through the picker's own
  // placement handler), then the host feeds it back as `value`, as the renderer does.
  search.props.onlocation(CLICKED[0], CLICKED[1]);
  (component as unknown as { click: (c: [number, number]) => void }).click(CLICKED);
  flushSync();
  search.props.onresolved("Rua do Clique 1, Lisboa", { source: "reverse", coords: CLICKED });
  flushSync();
  expect(onaddress).toHaveBeenCalledWith("Rua do Clique 1, Lisboa");
});
