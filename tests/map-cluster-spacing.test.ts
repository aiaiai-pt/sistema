// atelier#2838 (D7:dashboard-map:overlapping-clusters) — cluster bubbles
// must never overlap.
//
// MapCluster drew each bubble with radius `--map-cluster-radius` + min(count,
// 20) (up to 36 px at the 16 px token: a 72 px disc) but clustered at 40 px
// and placed each bubble at its members' centroid. Two clusters 40 to 72 px
// apart, or two whose centroids drift towards each other, overlapped: on the
// Atelier dashboard counts merged into one blob and a '3' sat half covered.
//
// This drives the REAL OpenLayers Cluster source with the options MapCluster
// builds (`clusterSpacing`) and measures every pair of bubbles it would draw
// (`clusterBubbleRadius`), in pixels (resolution 1: one map unit per px).

import { describe, expect, test } from "vitest";
import Cluster from "ol/source/Cluster.js";
import VectorSource from "ol/source/Vector.js";
import Feature from "ol/Feature.js";
import Point from "ol/geom/Point.js";
import { get as getProjection } from "ol/proj.js";

import {
  CLUSTER_RADIUS_GROWTH,
  clusterBubbleRadius,
  clusterSpacing,
} from "../components/map-utils.js";

/** `--map-cluster-radius` at the shipped token (`--space-md`). */
const BASE = 16;
const MAX_RADIUS = clusterBubbleRadius(BASE, Infinity);

type Px = [number, number];

/** The bubbles OpenLayers clusters `points` into, as [x, y, radius]. */
function bubbles(points: Px[], distance: number): [number, number, number][] {
  const source = new VectorSource({
    features: points.map((p) => new Feature({ geometry: new Point(p) })),
  });
  const cluster = new Cluster({
    ...clusterSpacing(distance, MAX_RADIUS),
    source,
  });
  cluster.loadFeatures([-1e7, -1e7, 1e7, 1e7], 1, getProjection("EPSG:3857")!);
  return cluster.getFeatures().map((f) => {
    const [x, y] = (f.getGeometry() as Point).getCoordinates();
    const size = (f.get("features") as unknown[]).length;
    const radius = size > 1 ? clusterBubbleRadius(BASE, size) : 0;
    return [x, y, radius];
  });
}

/** Every pair of many-member bubbles that overlap, with their gap. */
function overlaps(drawn: [number, number, number][]) {
  const found: string[] = [];
  for (let i = 0; i < drawn.length; i++) {
    for (let j = i + 1; j < drawn.length; j++) {
      const [x1, y1, r1] = drawn[i];
      const [x2, y2, r2] = drawn[j];
      if (!r1 || !r2) continue;
      const gap = Math.hypot(x2 - x1, y2 - y1);
      if (gap < r1 + r2) {
        found.push(
          `(${x1.toFixed(1)},${y1.toFixed(1)}) r${r1} ~ (${x2.toFixed(1)},${y2.toFixed(1)}) r${r2}: ${gap.toFixed(1)} px apart`,
        );
      }
    }
  }
  return found;
}

const many = (n: number, at: Px): Px[] => Array.from({ length: n }, () => at);

/** A small deterministic PRNG (mulberry32), so a failing layout replays. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Clumps of markers scattered over a 600 x 400 px map. */
function clumps(seed: number): Px[] {
  const next = rng(seed);
  const points: Px[] = [];
  const count = 3 + Math.floor(next() * 12);
  for (let c = 0; c < count; c++) {
    const cx = next() * 600;
    const cy = next() * 400;
    const size = 1 + Math.floor(next() * 30);
    for (let k = 0; k < size; k++) {
      points.push([cx + (next() - 0.5) * 30, cy + (next() - 0.5) * 30]);
    }
  }
  return points;
}

describe("cluster bubbles never overlap", () => {
  test("should_size_the_largest_bubble_from_the_token_plus_the_growth_cap", () => {
    expect(MAX_RADIUS).toBe(BASE + CLUSTER_RADIUS_GROWTH);
    expect(clusterBubbleRadius(BASE, 3)).toBe(BASE + 3);
  });

  test("should_not_overlap_two_full_clusters_50_px_apart_at_the_default_distance", () => {
    // The dashboard's case: MapCluster's default distance (40) and two piles
    // of 25 that each draw a 36 px bubble.
    const drawn = bubbles([...many(25, [0, 0]), ...many(25, [50, 0])], 40);
    expect(overlaps(drawn)).toEqual([]);
  });

  test("should_not_overlap_in_random_layouts_at_any_requested_distance", () => {
    // Also the centroid case: flooring the distance at the bubble diameter
    // alone still fails here (seed 2 at distance 10, two bubbles whose
    // centroids drifted together), so the bubble must sit nearer its seed.
    for (let seed = 1; seed <= 200; seed++) {
      const points = clumps(seed);
      for (const distance of [10, 40, 72, 120]) {
        expect(
          overlaps(bubbles(points, distance)),
          `seed ${seed}, distance ${distance}`,
        ).toEqual([]);
      }
    }
  });

  test("should_keep_a_requested_distance_wider_than_the_bubbles", () => {
    expect(clusterSpacing(120, MAX_RADIUS).distance).toBe(120);
  });
});
