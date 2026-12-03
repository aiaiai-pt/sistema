// @vitest-environment jsdom
//
// atelier#2905 — MapCluster drew every plain marker with ONE shared style
// filled from --map-marker-fill and never read a marker's `color`. Atelier
// sends each occurrence's state colour per marker (`var(--color-info)` for
// "new"), yet the "New" pin was the accent while the same occurrence's "New"
// badge on the list is blue (DEV runs 202612031843 / 202612031918, leg 12).
//
// Contract pinned here:
//   - a plain marker with a `color` (any CSS colour expression, var() too) is
//     filled with that colour, resolved against the map and cached per colour;
//   - no colour, or one that resolves to nothing visible, keeps the token
//     marker; a pin (`pin` text) and a cluster of many are unchanged;
//   - a theme change re-resolves (the cache is dropped on refresh).

import { flushSync, mount, unmount } from "svelte";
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
import {
  clusterFeatureStyle,
  createMapStyles,
} from "../components/map-utils.js";
import {
  installMapShims,
  lastMap,
  resetMaps,
  singleMarker,
} from "./fixtures/map-cluster-harness";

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

beforeAll(installMapShims);

describe("clusterFeatureStyle — a marker's colour", () => {
  it("fills a plain marker with its colour", () => {
    const feature = clusterOf({
      id: "a",
      lon: 0,
      lat: 0,
      color: "var(--color-info)",
    });
    expect(clusterFeatureStyle(feature, fakeStyles)).toBe(
      "marker var(--color-info)",
    );
  });

  it("keeps the token marker without a colour", () => {
    expect(
      clusterFeatureStyle(clusterOf({ id: "a", lon: 0, lat: 0 }), fakeStyles),
    ).toBe("marker");
    expect(
      clusterFeatureStyle(
        clusterOf({ id: "a", lon: 0, lat: 0, color: "  " }),
        fakeStyles,
      ),
    ).toBe("marker");
  });

  it("leaves pins and clusters of many as they were", () => {
    expect(
      clusterFeatureStyle(
        clusterOf({ id: "a", lon: 0, lat: 0, pin: "€1", color: "red" }),
        fakeStyles,
      ),
    ).toBe("pin €1");
    expect(
      clusterFeatureStyle(
        clusterOf(
          { id: "a", lon: 0, lat: 0, color: "red" },
          { id: "b", lon: 0, lat: 0, color: "blue" },
        ),
        fakeStyles,
      ),
    ).toBe("cluster 2");
  });
});

describe("createMapStyles().markerOf — resolved and cached per colour", () => {
  let el: HTMLElement;
  beforeEach(() => {
    el = document.createElement("div");
    document.body.appendChild(el);
  });
  afterEach(() => el.remove());

  const fillOf = (style: any) => style.getImage().getFill().getColor();

  it("draws the marker in the given colour, once per colour", async () => {
    const styles: any = await createMapStyles(el);
    const info = styles.markerOf("rgb(37, 99, 235)");
    expect(fillOf(info)).toBe("rgb(37, 99, 235)");
    expect(styles.markerOf("rgb(37, 99, 235)")).toBe(info);
    const warning = styles.markerOf("rgb(217, 119, 6)");
    expect(warning).not.toBe(info);
    expect(fillOf(warning)).toBe("rgb(217, 119, 6)");
    // The shared token marker is untouched.
    expect(fillOf(styles.marker)).not.toBe("rgb(37, 99, 235)");
    // Same ring as the token marker.
    expect(info.getImage().getStroke()).toBe(
      styles.marker.getImage().getStroke(),
    );
    expect(info.getImage().getRadius()).toBe(
      styles.marker.getImage().getRadius(),
    );
  });

  it("falls back to the token marker for a colour that draws nothing", async () => {
    const styles: any = await createMapStyles(el);
    expect(styles.markerOf("")).toBe(styles.marker);
    expect(styles.markerOf("transparent")).toBe(styles.marker);
    expect(styles.markerOf("rgba(0, 0, 0, 0)")).toBe(styles.marker);
  });

  it("re-resolves after a theme refresh", async () => {
    const styles: any = await createMapStyles(el);
    const before = styles.markerOf("rgb(37, 99, 235)");
    styles.refresh();
    expect(styles.markerOf("rgb(37, 99, 235)")).not.toBe(before);
  });
});

describe("MapCluster draws each marker in its colour", () => {
  let target: HTMLElement | undefined;
  let component: Record<string, unknown> | undefined;
  beforeEach(resetMaps);
  afterEach(() => {
    if (component) unmount(component);
    component = undefined;
    target?.remove();
  });

  it("the cluster layer fills a coloured marker with its colour", async () => {
    target = document.createElement("div");
    document.body.appendChild(target);
    const markers = [
      {
        id: "o1",
        lon: -7.91,
        lat: 40.66,
        label: "Occurrence 1",
        color: "rgb(37, 99, 235)",
      },
      { id: "o2", lon: -7.92, lat: 40.67, label: "Occurrence 2" },
    ];
    component = mount(MapCluster, {
      target,
      props: { markers, center: [-7.91, 40.66], zoom: 14 },
    });
    flushSync();
    await vi.waitFor(() => expect(lastMap()).toBeTruthy(), { timeout: 3000 });
    const layer = lastMap()
      .getLayers()
      .getArray()
      .find((l: any) => l.getSource?.()?.getDistance);
    expect(layer, "the cluster layer").toBeTruthy();
    const style = layer.getStyleFunction();
    const colored = style(await singleMarker(markers[0]), 1);
    const plain = style(await singleMarker(markers[1]), 1);
    expect(colored.getImage().getFill().getColor()).toBe("rgb(37, 99, 235)");
    expect(plain.getImage().getFill().getColor()).not.toBe("rgb(37, 99, 235)");
  });
});
