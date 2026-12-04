// @vitest-environment jsdom
//
// atelier#2905 D41 #3 — a point-mode MapPicker follows a `value` set from
// OUTSIDE after mount. It read `value` only while mounting (after an
// `await`, so the mount effect never tracked it), so a host that moved the
// pin (the Place field showing a picked place or address, an edit form whose
// record arrives late) changed nothing on the map. Now an outside value
// redraws the pin and centres on it, and an outside `undefined` removes it.
// The person's own placement, fed back as `value` by the host, is an echo:
// it is not redrawn and does not move the view.
//
// The REAL OpenLayers map (jsdom has no canvas: nothing paints, but the
// sources and the view are real).

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fromLonLat, toLonLat } from "ol/proj.js";
import { installMapShims, lastMap, resetMaps } from "./fixtures/map-cluster-harness";

vi.mock("ol/Map.js", async (importOriginal) =>
  (await import("./fixtures/map-cluster-harness")).spyMapModule(importOriginal),
);

import Harness from "./fixtures/MapPickerValueHarness.svelte";

const PLACE: [number, number] = [-8.1972, 39.4632];
const HIT: [number, number] = [-8.21, 39.47];
const CLICK: [number, number] = [-8.185, 39.455];
const g = globalThis as unknown as { __mapPickerValue: { set(v: unknown): void } };

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;

beforeEach(() => {
  installMapShims();
  resetMaps();
});

afterEach(() => {
  if (component) unmount(component);
  component = undefined;
  target?.remove();
});

async function render(props: Record<string, unknown> = {}) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(Harness, { target, props });
  flushSync();
  await vi.waitFor(() => expect(lastMap()).toBeTruthy(), { timeout: 5000 });
  // The mount finishes in the same task as the map's construction.
  await Promise.resolve();
  flushSync();
  return lastMap();
}

function pins(map: any): [number, number][] {
  const layers = map.getLayers().getArray();
  const source = layers[layers.length - 1].getSource();
  return source
    .getFeatures()
    .map((f: any) => toLonLat(f.getGeometry().getCoordinates()) as [number, number]);
}

function centre(map: any): [number, number] {
  return toLonLat(map.getView().getCenter()) as [number, number];
}

function expectNear(actual: [number, number], expected: [number, number]) {
  expect(actual[0]).toBeCloseTo(expected[0], 6);
  expect(actual[1]).toBeCloseTo(expected[1], 6);
}

it("a value set from outside after mount draws the pin and centres on it", async () => {
  const map = await render();
  expect(pins(map)).toEqual([]);

  g.__mapPickerValue.set(PLACE);
  flushSync();
  expect(pins(map)).toHaveLength(1);
  expectNear(pins(map)[0], PLACE);
  expectNear(centre(map), PLACE);

  g.__mapPickerValue.set(HIT);
  flushSync();
  expect(pins(map)).toHaveLength(1);
  expectNear(pins(map)[0], HIT);
  expectNear(centre(map), HIT);
});

it("an outside undefined removes the pin", async () => {
  const map = await render({ initial: PLACE });
  expect(pins(map)).toHaveLength(1);
  g.__mapPickerValue.set(undefined);
  flushSync();
  expect(pins(map)).toEqual([]);
});

it("the person's own placement, fed back as value, is not redrawn and does not move the view", async () => {
  const onchange = vi.fn();
  const map = await render({ initial: PLACE, onchange });
  const before = centre(map);
  const [{ default: Draw, DrawEvent }, { default: Feature }, { default: Point }] = await Promise.all([
    import("ol/interaction/Draw.js"),
    import("ol/Feature.js"),
    import("ol/geom/Point.js"),
  ]);
  const draw = map
    .getInteractions()
    .getArray()
    .find((i: unknown) => i instanceof Draw);
  expect(draw).toBeTruthy();
  // What OpenLayers' Draw does on a click: drawstart, drawend, then the
  // feature joins the source.
  const feature = new Feature({ geometry: new Point(fromLonLat(CLICK)) });
  draw.dispatchEvent(new DrawEvent("drawstart", feature));
  draw.dispatchEvent(new DrawEvent("drawend", feature));
  const layers = map.getLayers().getArray();
  layers[layers.length - 1].getSource().addFeature(feature);
  flushSync();

  expect(onchange).toHaveBeenCalledTimes(1);
  expectNear(onchange.mock.calls[0][0], CLICK);
  expect(pins(map)).toHaveLength(1);
  expect(layers[layers.length - 1].getSource().getFeatures()[0]).toBe(feature);
  expectNear(centre(map), before);
});
