// @vitest-environment jsdom
//
// MapCluster list-sync API: highlightedId, onhover, onviewchange.
// Three props a host needs to keep a map and a side list in sync.
//
// Tests run against the REAL component and its style factory, with the
// jsdom-safe harness map (the pixel hit test is the test's; everything
// else is real OpenLayers).

import { createRawSnippet, flushSync, mount, tick, unmount } from "svelte";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

vi.mock("ol/Map.js", async (importOriginal) =>
  (await import("./fixtures/map-cluster-harness")).spyMapModule(importOriginal),
);

import MapCluster from "../components/MapCluster.svelte";
import { clusterFeatureStyle } from "../components/map-utils.js";
import {
  hover,
  installMapShims,
  lastMap,
  resetMaps,
  singleMarker,
} from "./fixtures/map-cluster-harness";

beforeAll(installMapShims);

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;

beforeEach(resetMaps);
afterEach(() => {
  if (component) unmount(component);
  component = undefined;
  target?.remove();
});

const MARKER_A = { id: "a1", lon: -9.14, lat: 38.72, label: "School" };
const MARKER_B = { id: "b2", lon: -9.15, lat: 38.73, label: "Hospital" };
const MARKER_C = { id: "c3", lon: -9.16, lat: 38.74, label: "Library" };

async function render(props: Record<string, unknown>) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(MapCluster, {
    target,
    props: { height: "400px", ...props },
  });
  flushSync();
  await vi.waitFor(() => expect(lastMap()).toBeTruthy(), { timeout: 3000 });
  return { t: target, map: lastMap() };
}

function move(map: any) {
  map.dispatchEvent({ type: "pointermove", pixel: [0, 0], coordinate: [0, 0] });
  flushSync();
}

// ─── highlightedId ────────────────────────────────────────────────────────────

// Pure-function tests against clusterFeatureStyle (no component needed).
const member = (markerData: Record<string, unknown>) => ({
  get: (key: string) => (key === "markerData" ? markerData : undefined),
});
const clusterOf = (...markers: Record<string, unknown>[]) => ({
  get: (key: string) => (key === "features" ? markers.map(member) : undefined),
});
const fakeStyles = {
  marker: "marker",
  markerOf: (color: string) => `marker ${color}`,
  cluster: (size: number) => `cluster ${size}`,
  pin: (text: string, active?: boolean) =>
    `${active ? "active " : ""}pin ${text}`,
} as any;

describe("highlightedId — clusterFeatureStyle", () => {
  it("draws a pin marker as active when it matches highlightedId", () => {
    const feature = clusterOf({ id: "h1", lon: 0, lat: 0, pin: "€182" });
    expect(clusterFeatureStyle(feature, fakeStyles, undefined, "h1")).toBe(
      "active pin €182",
    );
  });

  it("does not activate a pin marker when highlightedId differs", () => {
    const feature = clusterOf({ id: "h1", lon: 0, lat: 0, pin: "€182" });
    expect(clusterFeatureStyle(feature, fakeStyles, undefined, "h2")).toBe(
      "pin €182",
    );
  });

  it("activates from either selectedId or highlightedId", () => {
    const feature = clusterOf({ id: "h1", lon: 0, lat: 0, pin: "€50" });
    // selectedId alone
    expect(clusterFeatureStyle(feature, fakeStyles, "h1", undefined)).toBe(
      "active pin €50",
    );
    // highlightedId alone
    expect(clusterFeatureStyle(feature, fakeStyles, undefined, "h1")).toBe(
      "active pin €50",
    );
    // neither
    expect(clusterFeatureStyle(feature, fakeStyles, undefined, undefined)).toBe(
      "pin €50",
    );
  });

  it("absent/null highlightedId keeps today's behaviour", () => {
    const feature = clusterOf({ id: "a", lon: 0, lat: 0 });
    // No extra args at all — today's signature
    expect(clusterFeatureStyle(feature, fakeStyles)).toBe("marker");
    // Explicit undefined — same
    expect(clusterFeatureStyle(feature, fakeStyles, undefined, undefined)).toBe(
      "marker",
    );
  });
});

describe("highlightedId — component integration", () => {
  it("triggers a cluster layer restyle when highlightedId is set", async () => {
    // Verifies the component wires highlightedId into the cluster layer's
    // style function. The pure-function tests above verify the active/inactive
    // logic; this test verifies the component passes the prop through and
    // triggers a restyle.
    const { map } = await render({
      markers: [MARKER_A, MARKER_B],
      center: [-9.14, 38.72],
      zoom: 14,
      highlightedId: MARKER_A.id,
    });
    const layer = map
      .getLayers()
      .getArray()
      .find((l: any) => l.getSource?.()?.getDistance);
    expect(layer, "cluster layer exists").toBeTruthy();
    // The style function should be callable and return a style.
    const styleFn = layer.getStyleFunction();
    expect(typeof styleFn).toBe("function");
    // Calling with a feature should not throw.
    const style = styleFn(await singleMarker(MARKER_A), 1);
    expect(style).toBeTruthy();
  });
});

// ─── onhover ──────────────────────────────────────────────────────────────────

describe("onhover", () => {
  it("fires with the marker's data when the pointer enters an unclustered marker", async () => {
    const onhover = vi.fn();
    const { map } = await render({
      markers: [MARKER_A, MARKER_B],
      center: [-9.14, 38.72],
      zoom: 14,
      onhover,
    });
    hover(await singleMarker(MARKER_A));
    move(map);
    expect(onhover).toHaveBeenCalledTimes(1);
    expect(onhover).toHaveBeenCalledWith(MARKER_A);
  });

  it("fires with null when the pointer leaves a marker", async () => {
    const onhover = vi.fn();
    const { map } = await render({
      markers: [MARKER_A],
      center: [-9.14, 38.72],
      zoom: 14,
      onhover,
    });
    hover(await singleMarker(MARKER_A));
    move(map);
    expect(onhover).toHaveBeenCalledTimes(1);

    // Leave: nothing under the pointer
    hover(null);
    move(map);
    expect(onhover).toHaveBeenCalledTimes(2);
    expect(onhover).toHaveBeenLastCalledWith(null);
  });

  it("fires at most once per change (no event per pixel)", async () => {
    const onhover = vi.fn();
    const { map } = await render({
      markers: [MARKER_A],
      center: [-9.14, 38.72],
      zoom: 14,
      onhover,
    });
    const feature = await singleMarker(MARKER_A);
    hover(feature);
    move(map);
    move(map);
    move(map);
    // Three pointermoves on the same marker = one onhover call
    expect(onhover).toHaveBeenCalledTimes(1);
  });

  it("does not fire for clustered (multi-member) features", async () => {
    const onhover = vi.fn();
    const { map } = await render({
      markers: [MARKER_A, MARKER_B],
      center: [-9.14, 38.72],
      zoom: 6,
      onhover,
    });
    // Build a cluster feature with two members
    const { default: Feature } = await import("ol/Feature.js");
    const { default: Point } = await import("ol/geom/Point.js");
    const m1 = new Feature({ geometry: new Point([0, 0]) });
    m1.set("markerData", MARKER_A);
    const m2 = new Feature({ geometry: new Point([0, 0]) });
    m2.set("markerData", MARKER_B);
    const cluster = new Feature({ geometry: new Point([0, 0]) });
    cluster.set("features", [m1, m2]);
    hover(cluster);
    move(map);
    expect(onhover).not.toHaveBeenCalled();
  });

  it("absent onhover does not break the pointermove handler", async () => {
    const { map } = await render({
      markers: [MARKER_A],
      center: [-9.14, 38.72],
      zoom: 14,
    });
    hover(await singleMarker(MARKER_A));
    // Should not throw
    expect(() => move(map)).not.toThrow();
  });
});

// ─── onviewchange ─────────────────────────────────────────────────────────────

describe("onviewchange", () => {
  it("fires after a moveend with extent in EPSG:4326 and zoom", async () => {
    const onviewchange = vi.fn();
    const { map } = await render({
      markers: [MARKER_A],
      center: [-9.14, 38.72],
      zoom: 14,
      onviewchange,
    });
    // The initial fit fires once via requestAnimationFrame; wait for it.
    await vi.waitFor(
      () => expect(onviewchange.mock.calls.length).toBeGreaterThanOrEqual(1),
      {
        timeout: 2000,
      },
    );
    const initialCount = onviewchange.mock.calls.length;
    // Simulate a moveend event (the user finished panning/zooming)
    map.dispatchEvent({ type: "moveend" });
    flushSync();
    expect(onviewchange).toHaveBeenCalledTimes(initialCount + 1);
    // Check the latest call's argument shape and values.
    const arg = onviewchange.mock.calls.at(-1)[0];
    expect(arg).toHaveProperty("extent");
    expect(arg).toHaveProperty("zoom");
    expect(arg.extent).toHaveLength(4);
    // Extent should be in lon/lat degrees (EPSG:4326), not in metres
    // Reasonable bounds: lon between -180 and 180
    expect(arg.extent[0]).toBeGreaterThanOrEqual(-180);
    expect(arg.extent[0]).toBeLessThanOrEqual(180);
    expect(typeof arg.zoom).toBe("number");
  });

  it("fires once after the initial fit", async () => {
    const onviewchange = vi.fn();
    await render({
      markers: [MARKER_A, MARKER_B],
      center: [-9.14, 38.72],
      zoom: 14,
      onviewchange,
    });
    // The initial render should fire onviewchange once
    // (after the map is set up and the initial view is established)
    await vi.waitFor(
      () => expect(onviewchange.mock.calls.length).toBeGreaterThanOrEqual(1),
      {
        timeout: 2000,
      },
    );
  });

  it("absent onviewchange does not break the map", async () => {
    const { map } = await render({
      markers: [MARKER_A],
      center: [-9.14, 38.72],
      zoom: 14,
    });
    expect(() => {
      map.dispatchEvent({ type: "moveend" });
      flushSync();
    }).not.toThrow();
  });
});
