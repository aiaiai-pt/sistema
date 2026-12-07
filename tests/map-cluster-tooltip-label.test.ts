// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { flushSync, mount, unmount } from "svelte";

vi.mock("ol/Map.js", async (importOriginal) =>
  (await import("./fixtures/map-cluster-harness")).spyMapModule(importOriginal),
);

import MapCluster from "../components/MapCluster.svelte";
import { hover, installMapShims, lastMap, resetMaps } from "./fixtures/map-cluster-harness";
// @ts-expect-error — plain JS module without declarations.
import { clusterTooltipLabel } from "../components/map-utils.js";

// A tiny OL-Feature stand-in: only `.get(key)` is exercised by the helper.
const feat = (props: Record<string, unknown>) => ({ get: (k: string) => props[k] });
const cluster = (n: number) => feat({ features: Array.from({ length: n }, () => feat({})) });

describe("clusterTooltipLabel — the hover label of a cluster of markers", () => {
  it("names the count in English by default", () => {
    expect(clusterTooltipLabel(cluster(3))).toBe("3 items");
  });

  it("names the count in the host's language when given a count label", () => {
    expect(clusterTooltipLabel(cluster(3), (count: number) => `${count} registos`)).toBe(
      "3 registos",
    );
  });

  it("a single marker still reads its own label, not the count label", () => {
    const one = feat({ features: [feat({ markerData: { label: "HQ" } })] });
    expect(clusterTooltipLabel(one, (count: number) => `${count} registos`)).toBe("HQ");
  });
});

describe("MapCluster clusterLabel", () => {
  let target: HTMLElement | undefined;
  let component: Record<string, unknown> | undefined;
  beforeAll(installMapShims);
  beforeEach(resetMaps);
  afterEach(() => {
    if (component) unmount(component);
    component = undefined;
    target?.remove();
  });

  async function tooltipOver(props: Record<string, unknown>) {
    target = document.createElement("div");
    document.body.appendChild(target);
    component = mount(MapCluster, {
      target,
      props: { height: "400px", markers: [], center: [-9.14, 38.72], zoom: 14, ...props },
    });
    flushSync();
    await vi.waitFor(() => expect(lastMap()).toBeTruthy(), { timeout: 3000 });
    const [{ default: Feature }, { default: Point }] = await Promise.all([
      import("ol/Feature.js"),
      import("ol/geom/Point.js"),
    ]);
    const members = [1, 2, 3].map(() => new Feature({ geometry: new Point([0, 0]) }));
    const three = new Feature({ geometry: new Point([0, 0]) });
    three.set("features", members);
    hover(three);
    lastMap().dispatchEvent({ type: "pointermove", pixel: [0, 0], coordinate: [0, 0] });
    flushSync();
    return [...target.querySelectorAll<HTMLElement>("div")].find(
      (d) => d.style.pointerEvents === "none" && d.style.whiteSpace === "nowrap",
    );
  }

  it("the hover tooltip of a cluster reads the host's label", async () => {
    const tooltip = await tooltipOver({ clusterLabel: (n: number) => `${n} registos` });
    expect(tooltip?.textContent).toBe("3 registos");
    expect(tooltip?.style.display).toBe("block");
  });

  it("and the English default without one", async () => {
    const tooltip = await tooltipOver({});
    expect(tooltip?.textContent).toBe("3 items");
  });
});
