// @vitest-environment jsdom
//
// atelier#2838 — the REAL MapCluster around a stand-in OpenLayers map.
//
// jsdom cannot draw on the OpenLayers canvas, so `ol/Map.js` is replaced by a
// map that records its handlers and returns the feature a test puts under the
// pointer. Everything else is real: the component, its styles, the OL Cluster
// source (spied for the options it is built with) and the popup overlay.

import { createRawSnippet, flushSync, mount, tick, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ol = vi.hoisted(() => ({
  clusterOptions: [] as Record<string, unknown>[],
  maps: [] as any[],
}));

vi.mock("ol/Map.js", () => {
  class FakeView {
    zoom: number;
    maxZoom: number;
    animations: Record<string, unknown>[] = [];
    constructor(options: { zoom?: number; maxZoom?: number }) {
      this.zoom = options.zoom ?? 6;
      this.maxZoom = options.maxZoom ?? 28;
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
    constructor(options: {
      target: HTMLElement;
      view: { getZoom: () => number; getMaxZoom: () => number };
      overlays?: { element: HTMLElement }[];
    }) {
      // The component builds a REAL OpenLayers View: keep its zoom and the
      // max zoom it was constrained to.
      this.view = new FakeView({
        zoom: options.view.getZoom(),
        maxZoom: options.view.getMaxZoom(),
      });
      // As OpenLayers does: each overlay's container goes into the map's
      // viewport, inside the target, where the person sees and clicks it.
      for (const overlay of options.overlays ?? []) {
        options.target.appendChild(overlay.element);
      }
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

import Feature from "ol/Feature.js";
import Point from "ol/geom/Point.js";
import { fromLonLat } from "ol/proj.js";
import MapCluster from "../components/MapCluster.svelte";
import { clusterClickPlan } from "../components/map-utils.js";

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


// ─── D4:dashboard-map:co-located-pile-opens-one ─────────────────────────────
//
// Assets at one place are the normal case in a register (two assets moved to
// the same room). MapCluster zoomed a pile 2 levels per click until max zoom,
// then opened member 0 only: the others could not be reached from the map.
// A pile that zooming cannot split now opens a chooser listing every member.

const PLACE = fromLonLat([LISBON.lon, LISBON.lat]);
const PUMP_A = { id: "a", ...LISBON, label: "Pump A" };
const PUMP_B = { id: "b", ...LISBON, label: "Pump B" };

/** A Cluster-source feature for `markers`, drawn at `at`. */
function clusterFeature(markers: Record<string, unknown>[], at: number[] = PLACE) {
  const members = markers.map((m) => {
    const f = new Feature({
      geometry: new Point(fromLonLat([m.lon as number, m.lat as number])),
    });
    f.set("markerData", m);
    return f;
  });
  return new Feature({ geometry: new Point(at), features: members });
}

function chooser(t: HTMLElement) {
  return t.querySelector(".map-cluster-pile");
}

function choice(t: HTMLElement, text: string): HTMLButtonElement {
  const found = [...t.querySelectorAll(".map-cluster-pile button")].find(
    (b) => b.textContent?.trim() === text,
  );
  expect(found, `choice "${text}"`).toBeTruthy();
  return found as HTMLButtonElement;
}

describe("clusterClickPlan", () => {
  const spread = [
    [0, 0],
    [500, 0],
  ];
  const stacked = [PLACE, PLACE];

  it("opens a chooser for a pile at one place, at any zoom", () => {
    expect(clusterClickPlan(stacked, 14, 28)).toEqual({ kind: "choose" });
    expect(clusterClickPlan(stacked, 27.8, 28)).toEqual({ kind: "choose" });
  });

  it("zooms into a cluster that zooming can split", () => {
    expect(clusterClickPlan(spread, 14, 28)).toEqual({ kind: "zoom", zoom: 16 });
    expect(clusterClickPlan(spread, 27, 28)).toEqual({ kind: "zoom", zoom: 28 });
  });

  it("opens a chooser at max zoom, where a zoom would do nothing", () => {
    expect(clusterClickPlan(spread, 28, 28)).toEqual({ kind: "choose" });
  });
});

describe("MapCluster co-located pile", () => {
  it("lists every member of a pile on the first click, without zooming", async () => {
    const onclick = vi.fn();
    const { t, map } = await render({ markers: [PUMP_A, PUMP_B], zoom: 14, onclick });
    map.click(clusterFeature([PUMP_A, PUMP_B]));

    expect(chooser(t), "a chooser opens").not.toBeNull();
    const names = [...t.querySelectorAll(".map-cluster-pile button")]
      .map((b) => b.textContent?.trim())
      .filter((n) => n !== "");
    expect(names).toEqual(["Pump A", "Pump B"]);
    expect(t.querySelector(".map-cluster-pile")?.textContent).toContain("2 items here");
    expect(map.view.animations.filter((a: any) => a.zoom !== undefined)).toEqual([]);
    expect(onclick).not.toHaveBeenCalled();
    // The list is named by its heading, and the keyboard lands on its first row.
    const list = t.querySelector(".map-cluster-pile ul");
    const heading = document.getElementById(list?.getAttribute("aria-labelledby") ?? "");
    expect(heading?.textContent).toBe("2 items here");
    await tick();
    expect(document.activeElement?.textContent?.trim()).toBe("Pump A");
  });

  it("opens the member the person picks, not member 0 (onclick)", async () => {
    const onclick = vi.fn();
    const { t, map } = await render({ markers: [PUMP_A, PUMP_B], zoom: 14, onclick });
    map.click(clusterFeature([PUMP_A, PUMP_B]));
    choice(t, "Pump B").click();
    flushSync();
    expect(onclick).toHaveBeenCalledTimes(1);
    expect(onclick).toHaveBeenCalledWith(PUMP_B);
    expect(chooser(t)).toBeNull();
  });

  it("opens the picked member's popup (popup snippet)", async () => {
    const popup = createRawSnippet((marker: () => { label: string }) => ({
      render: () => `<div class="probe-popup">${marker().label}</div>`,
    }));
    const { t, map } = await render({ markers: [PUMP_A, PUMP_B], zoom: 14, popup });
    map.click(clusterFeature([PUMP_A, PUMP_B]));
    choice(t, "Pump B").click();
    flushSync();
    expect(chooser(t)).toBeNull();
    expect(t.querySelector(".probe-popup")?.textContent).toBe("Pump B");
  });

  it("names the pile in the consumer's words", async () => {
    const { t, map } = await render({
      markers: [PUMP_A, PUMP_B],
      onclick: vi.fn(),
      pileLabel: (count: number) => `${count} neste local`,
    });
    map.click(clusterFeature([PUMP_A, PUMP_B]));
    expect(chooser(t)?.textContent).toContain("2 neste local");
  });

  it("names the chooser's close button in the consumer's words", async () => {
    const { t, map } = await render({
      markers: [PUMP_A, PUMP_B],
      onclick: vi.fn(),
      closeLabel: "Fechar",
    });
    map.click(clusterFeature([PUMP_A, PUMP_B]));
    expect(t.querySelector(".map-cluster-pile .map-popup-close")?.getAttribute("aria-label")).toBe(
      "Fechar",
    );
  });

  it("closes the chooser on Escape", async () => {
    const { t, map } = await render({ markers: [PUMP_A, PUMP_B], onclick: vi.fn() });
    map.click(clusterFeature([PUMP_A, PUMP_B]));
    expect(chooser(t)).not.toBeNull();
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    flushSync();
    expect(chooser(t)).toBeNull();
  });

  it("still zooms into a cluster that zooming can split", async () => {
    const far = { id: "c", lon: LISBON.lon + 0.01, lat: LISBON.lat, label: "Pump C" };
    const { t, map } = await render({ markers: [PUMP_A, far], zoom: 14, onclick: vi.fn() });
    map.click(clusterFeature([PUMP_A, far]));
    expect(chooser(t)).toBeNull();
    expect(map.view.animations.at(-1)).toMatchObject({ zoom: 16 });
  });
});

// ─── RC12 (B13-02): the view never zooms past what the tiles serve ──────────
//
// MapCluster built its View with no maxZoom, so OpenLayers' default (28) let a
// person zoom 9 levels past the OSM tiles' 19: the base map upscaled to one flat
// colour (B13-02, "zoomedAt {zoom: 28, maxZoom: 28}"). The view is capped at
// the tile source's own max zoom, never widened past OpenLayers' default.

describe("MapCluster zoom cap", () => {
  it("caps the view at the OSM tiles' max zoom (19), not OpenLayers' 28", async () => {
    const { map } = await render({ markers: [PUMP_A] });
    expect(map.view.getMaxZoom()).toBe(19);
  });

  it("caps the view at an xyz source's declared maxZoom", async () => {
    const { map } = await render({
      markers: [PUMP_A],
      tileSource: { type: "xyz", url: "https://tiles.example/{z}/{x}/{y}.png", maxZoom: 17 },
    });
    expect(map.view.getMaxZoom()).toBe(17);
  });

  it("never widens past OpenLayers' default for an xyz source with no maxZoom", async () => {
    const { map } = await render({
      markers: [PUMP_A],
      tileSource: { type: "xyz", url: "https://tiles.example/{z}/{x}/{y}.png" },
    });
    expect(map.view.getMaxZoom()).toBe(28);
  });

  it("lists a cluster's members at the tiles' max zoom instead of zooming onto a blank map", async () => {
    // Two pumps ~4 m apart: zooming could still split them, but not within
    // the zoom the tiles serve.
    const near = { id: "c", lon: LISBON.lon + 0.00005, lat: LISBON.lat, label: "Pump C" };
    const { t, map } = await render({ markers: [PUMP_A, near], zoom: 19, onclick: vi.fn() });
    map.click(clusterFeature([PUMP_A, near]));
    expect(map.view.animations.filter((a: any) => a.zoom !== undefined)).toEqual([]);
    expect(chooser(t), "a chooser opens").not.toBeNull();
  });
});
