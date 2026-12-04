// @vitest-environment jsdom
//
// atelier#2838 batch 5 (RC12, every map) — no Sistema map zooms past what its
// tiles serve.
//
// MapCluster's View had no maxZoom, so OpenLayers' default (28) let a person
// zoom 9 levels past the OSM tiles' 19: the upscaled base map turned one flat
// colour (B13-02, "zoomedAt {zoom: 28, maxZoom: 28}"). MapDisplay, MapPicker
// and MapHeatmap built their Views the same way. Each is now capped at the
// tile source's own max zoom (`tileMaxZoom`), never widened past 28.
//
// The REAL components and OpenLayers map; `ol/View.js` is spied only to read
// back the View each component builds (jsdom draws nothing).

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

const ol = vi.hoisted(() => ({ views: [] as any[] }));

vi.mock("ol/View.js", async (importOriginal) => {
  const real = (await importOriginal()) as { default: new (o: any) => any };
  class SpiedView extends real.default {
    constructor(options: Record<string, unknown>) {
      super(options);
      ol.views.push(this);
    }
  }
  return { default: SpiedView };
});

import MapDisplay from "../components/MapDisplay.svelte";
import MapPicker from "../components/MapPicker.svelte";
import MapHeatmap from "../components/MapHeatmap.svelte";

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;

beforeAll(() => {
  // jsdom gaps OpenLayers and watchTheme rely on.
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
  // jsdom has no 2D canvas; OpenLayers' Heatmap layer paints its colour
  // gradient on one when it is built. A context that draws nothing is enough:
  // the View, not the pixels, is under test.
  const proto = HTMLCanvasElement.prototype as any;
  const realGetContext = proto.getContext;
  proto.getContext = function (type: string, ...rest: unknown[]) {
    const real = realGetContext?.call(this, type, ...rest);
    if (real || type !== "2d") return real;
    return new Proxy(
      { canvas: this },
      {
        get: (obj: any, key) =>
          key in obj
            ? obj[key]
            : key === "createLinearGradient"
              ? () => ({ addColorStop() {} })
              : key === "getImageData"
                ? (_x: number, _y: number, w = 1, h = 1) => ({
                    data: new Uint8ClampedArray(Math.max(1, w * h) * 4),
                  })
                : () => {},
        set: (obj: any, key, value) => {
          obj[key] = value;
          return true;
        },
      },
    );
  };
});

afterEach(() => {
  if (component) unmount(component);
  component = undefined;
  target?.remove();
  target = undefined;
  ol.views.length = 0;
});

const LISBON: [number, number] = [-9.1393, 38.7223];
const XYZ_17 = { type: "xyz", url: "https://tiles.example/{z}/{x}/{y}.png", maxZoom: 17 };

const MAPS: [string, any, Record<string, unknown>][] = [
  ["MapDisplay", MapDisplay, { center: LISBON, zoom: 14, marker: LISBON }],
  ["MapPicker", MapPicker, { center: LISBON, zoom: 14, search: false }],
  ["MapHeatmap", MapHeatmap, { center: LISBON, zoom: 14, points: [] }],
];

/** The max zoom of the View the component built. */
async function viewMaxZoom(Component: any, props: Record<string, unknown>) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(Component, { target, props: { height: "400px", ...props } });
  flushSync();
  await vi.waitFor(() => expect(ol.views.length).toBeGreaterThan(0), { timeout: 3000 });
  return ol.views.at(-1).getMaxZoom();
}

describe.each(MAPS)("%s zoom cap", (_name, Component, props) => {
  it("stops at the OSM tiles' max zoom (19), not OpenLayers' 28", async () => {
    expect(await viewMaxZoom(Component, props)).toBe(19);
  });

  it("stops at an xyz source's declared maxZoom", async () => {
    expect(await viewMaxZoom(Component, { ...props, tileSource: XYZ_17 })).toBe(17);
  });
});
