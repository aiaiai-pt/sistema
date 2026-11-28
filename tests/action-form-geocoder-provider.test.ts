// @vitest-environment jsdom
//
// atelier#2905 Inc5 (D21) — the consumer's geocoder reaches every map picker
// the renderer draws. Without it, GeoSearch inside MapPicker falls back to its
// default provider (public Nominatim) and the browser geocodes against a third
// party. `searchProviderUrl` is forwarded VERBATIM to the MapPicker of the
// point geometry widget, the shape-mode geometry widget and the `geo` param;
// absent, nothing is passed and MapPicker keeps its own default.

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../components/MapPicker.svelte", async () => ({
  default: (await import("./fixtures/MapPickerStub.svelte")).default,
}));

import ActionFormRenderer from "../components/ActionFormRenderer.svelte";

type Stub = { props: Record<string, any> };
const g = globalThis as unknown as { __mapPickerStubs?: Stub[] };

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;

beforeEach(() => {
  g.__mapPickerStubs = [];
});

afterEach(() => {
  if (component) {
    unmount(component);
    component = undefined;
  }
  target?.remove();
  target = undefined;
});

const PARAMETERS = [
  { key: "point", label: "Point", type: "geometry", widget: "geometry" },
  {
    key: "area",
    label: "Area",
    type: "geometry",
    widget: "geometry",
    geometry_type: "Polygon",
  },
  { key: "where", label: "Where", type: "geo" },
];

function render(extra: Record<string, unknown>) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(ActionFormRenderer, {
    target,
    props: {
      action: { key: "__create", label: "Create" },
      mode: "admin-execute",
      parameters: PARAMETERS,
      ...extra,
    },
  });
  flushSync();
}

describe("searchProviderUrl reaches every MapPicker", () => {
  it("is forwarded to the point, shape and geo pickers", () => {
    render({ searchProviderUrl: "/api/geocoder/search" });
    const stubs = g.__mapPickerStubs ?? [];
    expect(stubs.map((s) => s.props.mode ?? "point")).toEqual([
      "point",
      "polygon",
      "point",
    ]);
    for (const stub of stubs) {
      expect(stub.props.searchProviderUrl).toBe("/api/geocoder/search");
    }
  });

  it("absent, the pickers receive none and keep MapPicker's own default", () => {
    render({});
    const stubs = g.__mapPickerStubs ?? [];
    expect(stubs).toHaveLength(3);
    for (const stub of stubs) {
      expect(stub.props.searchProviderUrl).toBeUndefined();
    }
  });
});
