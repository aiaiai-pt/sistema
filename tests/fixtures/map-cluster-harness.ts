// Test harness for MapCluster under jsdom. jsdom has no canvas, so OpenLayers
// never renders and cannot hit-test a pixel. The spy map is the REAL
// OpenLayers Map, recorded on `globalThis.__olMaps`, whose hit test returns
// the feature a test puts in `globalThis.__olHit`. A test then dispatches
// `pointermove` / `click` on the map exactly as OpenLayers would.
//
// Use from a test file:
//   vi.mock("ol/Map.js", async (importOriginal) =>
//     (await import("./fixtures/map-cluster-harness")).spyMapModule(importOriginal));

type Harness = { __olMaps?: any[]; __olHit?: any };
const g = globalThis as unknown as Harness;

export async function spyMapModule(importOriginal: () => Promise<any>) {
  const Real = (await importOriginal()).default;
  class SpyMap extends Real {
    constructor(options: any) {
      super(options);
      (g.__olMaps ??= []).push(this);
    }
    forEachFeatureAtPixel(_pixel: unknown, callback: (f: any) => any) {
      return g.__olHit ? callback(g.__olHit) : undefined;
    }
  }
  return { default: SpyMap };
}

/** jsdom gaps OpenLayers and the map components rely on. */
export function installMapShims() {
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
}

export function resetMaps() {
  g.__olMaps = [];
  g.__olHit = null;
}

export function lastMap(): any {
  const maps = g.__olMaps ?? [];
  return maps[maps.length - 1];
}

/** The feature under the pointer for the next hit test (null: empty map). */
export function hover(feature: any) {
  g.__olHit = feature;
}

/** A Cluster-source feature of one marker, as the cluster layer draws it. */
export async function singleMarker(
  markerData: Record<string, unknown>,
  coords = [0, 0],
) {
  const [{ default: Feature }, { default: Point }] = await Promise.all([
    import("ol/Feature.js"),
    import("ol/geom/Point.js"),
  ]);
  const member = new Feature({ geometry: new Point(coords) });
  member.set("markerData", markerData);
  const cluster = new Feature({ geometry: new Point(coords) });
  cluster.set("features", [member]);
  return cluster;
}
