// @vitest-environment jsdom
//
// atelier#2905 — MapDisplay built its map with `controls: []`, over default
// OSM tiles: a read-only map carried no "© OpenStreetMap contributors"
// notice (OSM's tile policy requires it) and no zoom control, while
// MapPicker, MapCluster and MapHeatmap keep OpenLayers' defaults (Atelier
// place pages, DEV runs 202612031843 / 202612031918, leg 9).
//
// The REAL MapDisplay and OpenLayers map (jsdom has no canvas, so nothing is
// drawn, but OL mounts its control elements when the map is built).

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import MapDisplay from "../components/MapDisplay.svelte";

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;

beforeAll(() => {
  // jsdom gaps OpenLayers and watchTheme rely on: OL observes its target's
  // size; watchTheme listens to the colour-scheme media query.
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
  if (component) {
    unmount(component);
    component = undefined;
  }
  target?.remove();
  target = undefined;
});

async function render(props: Record<string, unknown>) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(MapDisplay, { target, props });
  flushSync();
  await vi.waitFor(
    () => expect(target!.querySelector(".ol-viewport")).not.toBeNull(),
    {
      timeout: 3000,
    },
  );
  return target;
}

it.each([
  ["a point", { center: [-7.91, 40.66], zoom: 14, marker: [-7.91, 40.66] }],
  [
    "a geometry",
    { zoom: 14, geometry: { type: "Point", coordinates: [-7.91, 40.66] } },
  ],
])("the map of %s carries the tile attribution", async (_name, props) => {
  const t = await render(props);
  expect(t.querySelector(".ol-attribution")).not.toBeNull();
});

it("the map has zoom in / zoom out buttons", async () => {
  const t = await render({
    center: [-7.91, 40.66],
    zoom: 14,
    marker: [-7.91, 40.66],
  });
  const zoom = t.querySelector(".ol-zoom");
  expect(zoom).not.toBeNull();
  expect(zoom!.querySelector(".ol-zoom-in")).not.toBeNull();
  expect(zoom!.querySelector(".ol-zoom-out")).not.toBeNull();
});
