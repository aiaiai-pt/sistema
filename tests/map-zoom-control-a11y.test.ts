// @vitest-environment jsdom
//
// atelier#1878 — every DS map kept OpenLayers' default Zoom control: two
// buttons whose accessible name was their glyph ("+" / "–", OL sets only a
// `title`), in English tooltips a host could not change, drawn at 1.375em
// (about 20.6 CSS px, under WCAG 2.5.8's 24×24 minimum target) (Atelier
// portal accessibility audit).
//
// Each map (MapPicker, MapDisplay, MapCluster, MapHeatmap) now names the
// buttons `zoomInLabel` / `zoomOutLabel` (aria-label and tooltip, default
// "Zoom in" / "Zoom out", following the props when they change) and sizes
// them to `--map-control-size`. jsdom does no layout: the size is pinned as
// the rule the component's own stylesheet gives the buttons.

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import MapCluster from "../components/MapCluster.svelte";
import MapDisplay from "../components/MapDisplay.svelte";
import MapHeatmap from "../components/MapHeatmap.svelte";
import MapPicker from "../components/MapPicker.svelte";
import { injectComponentCss } from "./fixtures/component-css";

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;
let removeCss: (() => void) | undefined;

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
  // jsdom has no canvas: MapHeatmap's layer builds its colour ramp on a 2D
  // context at construction. A no-op context lets the map mount; nothing is
  // drawn either way.
  const noop = () => {};
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get: (t, k) =>
      k in t
        ? t[k]
        : k === "createLinearGradient"
          ? () => ({ addColorStop: noop })
          : k === "getImageData"
            ? () => ({ data: new Uint8ClampedArray(256 * 4) })
            : noop,
    set: (t, k, v) => ((t[k] = v), true),
  });
  HTMLCanvasElement.prototype.getContext = (() => ctx) as any;
});

afterEach(() => {
  if (component) unmount(component);
  removeCss?.();
  target?.remove();
  component = undefined;
  removeCss = undefined;
  target = undefined;
});

const MAPS = [
  ["MapPicker", MapPicker, "components/MapPicker.svelte", { mode: "point", search: false }],
  ["MapDisplay", MapDisplay, "components/MapDisplay.svelte", { center: [-7.91, 40.66], zoom: 14 }],
  ["MapCluster", MapCluster, "components/MapCluster.svelte", { markers: [] }],
  ["MapHeatmap", MapHeatmap, "components/MapHeatmap.svelte", { points: [] }],
] as const;

async function render(Component: any, props: Record<string, unknown>) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(Component, { target, props }) as Record<string, unknown>;
  flushSync();
  await vi.waitFor(() => expect(target!.querySelector(".ol-zoom-in")).not.toBeNull(), {
    timeout: 3000,
  });
  return {
    zoomIn: target.querySelector(".ol-zoom-in") as HTMLButtonElement,
    zoomOut: target.querySelector(".ol-zoom-out") as HTMLButtonElement,
  };
}

describe.each(MAPS)("%s zoom control", (_name, Component, file, props) => {
  it("should_name_the_zoom_buttons_in_english_by_default", async () => {
    const { zoomIn, zoomOut } = await render(Component, { ...props });
    await vi.waitFor(() => expect(zoomIn.getAttribute("aria-label")).toBe("Zoom in"));
    expect(zoomOut.getAttribute("aria-label")).toBe("Zoom out");
  });

  it("should_name_the_zoom_buttons_with_the_host_labels", async () => {
    const { zoomIn, zoomOut } = await render(Component, {
      ...props,
      zoomInLabel: "Aproximar",
      zoomOutLabel: "Afastar",
    });
    await vi.waitFor(() => expect(zoomIn.getAttribute("aria-label")).toBe("Aproximar"));
    expect(zoomOut.getAttribute("aria-label")).toBe("Afastar");
    // The tooltip says the same, not OL's English default.
    expect(zoomIn.title).toBe("Aproximar");
    expect(zoomOut.title).toBe("Afastar");
  });

  it("should_size_the_zoom_buttons_to_the_map_control_token", async () => {
    const { zoomIn, zoomOut } = await render(Component, { ...props });
    const scoped = target!.querySelector("[class*='svelte-']") as HTMLElement;
    removeCss = injectComponentCss(file, scoped);
    for (const button of [zoomIn, zoomOut]) {
      const style = getComputedStyle(button);
      expect(style.width).toBe("var(--map-control-size)");
      expect(style.height).toBe("var(--map-control-size)");
    }
  });
});

it("should_name_every_form_map_zoom_button_with_the_renderer_host_labels", async () => {
  const { default: ActionFormRenderer } = await import("../components/ActionFormRenderer.svelte");
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(ActionFormRenderer, {
    target,
    props: {
      action: { key: "__create", label: "New" },
      mode: "admin-execute",
      parameters: [
        { key: "location", label: "Location", type: "geometry", widget: "geometry" },
        { key: "area", label: "Area", type: "geometry", widget: "geometry", ui_schema: { geometry_type: "Polygon" } },
        { key: "pin", label: "Pin", type: "geo" },
      ],
      mapZoomInLabel: "Aproximar",
      mapZoomOutLabel: "Afastar",
    },
  }) as Record<string, unknown>;
  flushSync();
  await vi.waitFor(
    () => {
      const ins = [...target!.querySelectorAll(".ol-zoom-in")];
      expect(ins.length, "a zoom control per map field").toBe(3);
      for (const b of ins) expect(b.getAttribute("aria-label")).toBe("Aproximar");
    },
    { timeout: 3000 },
  );
  for (const b of target!.querySelectorAll(".ol-zoom-out")) expect(b.getAttribute("aria-label")).toBe("Afastar");
});
