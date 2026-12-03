// @vitest-environment jsdom
//
// atelier#2905 — clicking a pin opened its popup and left the hover tooltip
// up underneath it, with the pointer still on the pin: the tooltip's text
// stuck out on both sides of the popup, or showed as a second band between
// the popup and its arrow (Atelier DEV runs 202612031843 / 202612031918,
// leg 12). The click opened the popup without touching the tooltip, and
// every pointermove over the pin showed it again.
//
// Contract pinned here (the REAL MapCluster and OpenLayers map; only the
// pixel hit test is the test's, because jsdom draws nothing):
//   - opening a marker's popup hides the hover tooltip;
//   - while that popup is open, hovering that marker (or the pile it sits
//     in) keeps the tooltip hidden; other markers still get theirs;
//   - once the popup closes, the marker's tooltip comes back.

import { createRawSnippet, flushSync, mount, unmount } from "svelte";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";

vi.mock("ol/Map.js", async (importOriginal) =>
  (await import("./fixtures/map-cluster-harness")).spyMapModule(importOriginal),
);

import MapCluster from "../components/MapCluster.svelte";
import {
  hover,
  installMapShims,
  lastMap,
  resetMaps,
  singleMarker,
} from "./fixtures/map-cluster-harness";

const FIRST = {
  id: "o1",
  lon: -7.91,
  lat: 40.66,
  label: "Rua Formosa, Viseu, Portugal",
};
const SECOND = {
  id: "o2",
  lon: -7.95,
  lat: 40.7,
  label: "Mangualde, Portugal",
};

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;

beforeAll(installMapShims);
beforeEach(resetMaps);
afterEach(() => {
  if (component) unmount(component);
  component = undefined;
  target?.remove();
});

const popup = createRawSnippet((marker: () => any) => ({
  render: () => `<div class="test-popup">${marker().label}</div>`,
}));

async function render() {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(MapCluster, {
    target,
    props: {
      markers: [FIRST, SECOND],
      center: [-7.91, 40.66],
      zoom: 14,
      popup,
    },
  });
  flushSync();
  await vi.waitFor(() => expect(lastMap()).toBeTruthy(), { timeout: 3000 });
  const map = lastMap();
  // The first overlay is the hover tooltip; the second, the popup.
  const tooltip = map.getOverlays().item(0).getElement() as HTMLElement;
  return { map, tooltip };
}

function move(map: any) {
  map.dispatchEvent({ type: "pointermove", pixel: [0, 0], coordinate: [0, 0] });
  flushSync();
}

function click(map: any) {
  map.dispatchEvent({ type: "click", pixel: [0, 0], coordinate: [0, 0] });
  flushSync();
}

it("opening a marker's popup hides its hover tooltip", async () => {
  const { map, tooltip } = await render();
  hover(await singleMarker(FIRST));
  move(map);
  expect(tooltip.style.display, "hovering a pin shows its tooltip").toBe(
    "block",
  );
  expect(tooltip.textContent).toBe(FIRST.label);

  click(map);
  expect(target!.ownerDocument.querySelector(".test-popup")?.textContent).toBe(
    FIRST.label,
  );
  expect(tooltip.style.display).toBe("none");

  // The pointer is still on the pin.
  move(map);
  expect(tooltip.style.display).toBe("none");
});

it("other markers keep their tooltip while a popup is open", async () => {
  const { map, tooltip } = await render();
  hover(await singleMarker(FIRST));
  move(map);
  click(map);

  hover(await singleMarker(SECOND));
  move(map);
  expect(tooltip.style.display).toBe("block");
  expect(tooltip.textContent).toBe(SECOND.label);
});

it("the tooltip comes back once the popup closes", async () => {
  const { map, tooltip } = await render();
  hover(await singleMarker(FIRST));
  move(map);
  click(map);

  window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  flushSync();
  expect(target!.ownerDocument.querySelector(".test-popup")).toBeNull();
  move(map);
  expect(tooltip.style.display).toBe("block");
});
