// @vitest-environment jsdom
//
// atelier#2838 — the REAL MapCluster around a stand-in OpenLayers map.
//
// jsdom cannot draw on the OpenLayers canvas, so `ol/Map.js` is replaced by a
// map that records its handlers and returns the feature a test puts under the
// pointer. Everything else is real: the component, its styles, the OL Cluster
// source (spied for the options it is built with) and the popup overlay.

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ol = vi.hoisted(() => ({
  clusterOptions: [] as Record<string, unknown>[],
  maps: [] as any[],
}));

vi.mock("ol/Map.js", () => {
  class FakeView {
    zoom: number;
    maxZoom = 28;
    animations: Record<string, unknown>[] = [];
    constructor(options: { zoom?: number }) {
      this.zoom = options.zoom ?? 6;
    }
    getZoom() {
      return this.zoom;
    }
    getMaxZoom() {
      return this.maxZoom;
    }
    getResolution() {
      return 1;
    }
    animate(options: Record<string, unknown>) {
      this.animations.push(options);
    }
    fit() {}
  }
  class FakeMap {
    handlers: Record<string, (evt: unknown) => void> = {};
    underPointer: unknown = null;
    view: FakeView;
    constructor(options: { view: { getZoom: () => number } }) {
      this.view = new FakeView({ zoom: options.view.getZoom() });
      ol.maps.push(this);
    }
    on(type: string, handler: (evt: unknown) => void) {
      this.handlers[type] = handler;
    }
    getView() {
      return this.view;
    }
    getSize() {
      return [800, 600];
    }
    getLayers() {
      return { insertAt() {} };
    }
    removeLayer() {}
    setTarget() {}
    forEachFeatureAtPixel(_pixel: unknown, callback: (f: unknown) => unknown) {
      return this.underPointer ? callback(this.underPointer) : undefined;
    }
    /** A person's click on whatever the test put under the pointer. */
    click(feature: unknown) {
      this.underPointer = feature;
      this.handlers.click?.({ pixel: [0, 0], coordinate: [0, 0] });
      flushSync();
    }
  }
  return { default: FakeMap };
});

vi.mock("ol/source/Cluster.js", async (importOriginal) => {
  const real = (await importOriginal()) as { default: new (o: any) => any };
  class SpiedCluster extends real.default {
    constructor(options: Record<string, unknown>) {
      super(options);
      ol.clusterOptions.push(options);
    }
  }
  return { default: SpiedCluster };
});

import MapCluster from "../components/MapCluster.svelte";

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;

beforeEach(() => {
  // watchTheme follows prefers-color-scheme; jsdom has no matchMedia.
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches: false,
        media: query,
        addEventListener() {},
        removeEventListener() {},
      }) as unknown as MediaQueryList,
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  if (component) unmount(component);
  component = undefined;
  target?.remove();
  target = undefined;
  ol.clusterOptions.length = 0;
  ol.maps.length = 0;
});

const LISBON = { lon: -9.1393, lat: 38.7223 };

async function render(props: Record<string, unknown>) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(MapCluster, {
    target,
    props: { height: "400px", ...props },
  });
  flushSync();
  await vi.waitFor(() => expect(ol.maps.length).toBe(1), { timeout: 3000 });
  return { t: target, map: ol.maps[0] };
}

describe("MapCluster spacing", () => {
  it("builds its Cluster source so the largest bubbles cannot overlap", async () => {
    // No tokens load in jsdom, so --map-cluster-radius falls back to 16 px:
    // the largest bubble is 36 px, two of them need 72 px.
    await render({ markers: [{ id: "a", ...LISBON }] });
    expect(ol.clusterOptions).toHaveLength(1);
    expect(ol.clusterOptions[0]).toMatchObject({
      distance: 72,
      minDistance: 72,
    });
  });

  it("keeps a wider distance the consumer asks for", async () => {
    await render({ markers: [{ id: "a", ...LISBON }], distance: 120 });
    expect(ol.clusterOptions[0]).toMatchObject({
      distance: 120,
      minDistance: 96,
    });
  });
});

