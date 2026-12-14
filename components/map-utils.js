/**
 * Shared utilities for map components.
 * Not exported from index.js — internal to map components only.
 */

import { geometryLeaves, isGeoJsonGeometry } from "./map-geometry";

/**
 * @typedef {{ tone?: 'muted' }} TileTone — `tone: 'muted'` greys the
 *   basemap (and darkens it in the dark scheme) through
 *   `--map-tiles-muted-filter`, so markers and routes carry the colour. It
 *   works with any source, including keyless OSM.
 * @typedef {{ type: 'osm' } & TileTone} OsmSource
 * @typedef {{ type: 'xyz', url: string, attributions?: string, maxZoom?: number } & TileTone} XyzSource
 * @typedef {{ type: 'stadia', layer: string, retina?: boolean, apiKey?: string } & TileTone} StadiaSource
 * @typedef {OsmSource | XyzSource | StadiaSource} TileSourceConfig
 */

/**
 * The tile layer's class. OpenLayers draws consecutive layers that share a
 * class on one canvas, so a distinct class gives the tiles a canvas of their
 * own. The map components filter that canvas with `--map-tiles-muted-filter`;
 * the markers and overlays above it stay at full colour.
 *
 * @param {TileSourceConfig} config
 * @returns {string}
 */
export function tileLayerClass(config) {
  return config?.tone === "muted" ? "ol-layer map-tiles-muted" : "ol-layer";
}

/**
 * Creates an OL tile layer from a config object.
 *
 * @param {TileSourceConfig} config
 * @returns {Promise<import('ol/layer/Tile.js').default>}
 */
export async function createTileLayer(config) {
  const { default: TileLayer } = await import("ol/layer/Tile.js");
  const className = tileLayerClass(config);

  if (config.type === "stadia") {
    const { default: StadiaMaps } = await import("ol/source/StadiaMaps.js");
    return new TileLayer({
      className,
      source: new StadiaMaps({
        layer: config.layer,
        retina: config.retina ?? true,
        apiKey: config.apiKey,
      }),
    });
  }

  if (config.type === "xyz") {
    const { default: XYZ } = await import("ol/source/XYZ.js");
    return new TileLayer({
      className,
      source: new XYZ({
        url: config.url,
        attributions: config.attributions,
        maxZoom: config.maxZoom,
        crossOrigin: "anonymous",
      }),
    });
  }

  const { default: OSM } = await import("ol/source/OSM.js");
  return new TileLayer({ className, source: new OSM() });
}

/** OpenLayers' own View max zoom, used when a source names none. */
export const OL_VIEW_MAX_ZOOM = 28;

/**
 * The deepest zoom a map's view may reach over `tileLayer`: the tile source's
 * own max zoom (OSM 19, a Stadia layer's, an xyz source's declared
 * `maxZoom`), never past OpenLayers' View default. Past the tiles' max zoom
 * OpenLayers upscales the last tiles: a few levels in, the base map is one
 * flat colour, with no streets or labels to say where a marker is.
 *
 * @param {import('ol/layer/Tile.js').default | undefined} tileLayer
 * @returns {number}
 */
export function tileMaxZoom(tileLayer) {
  const max = tileLayer?.getSource?.()?.getTileGrid?.()?.getMaxZoom?.();
  return Number.isFinite(max) ? Math.min(max, OL_VIEW_MAX_ZOOM) : OL_VIEW_MAX_ZOOM;
}

// ─── Zoom Control Names ──────────────────────────────────────────

/**
 * Names the map's OpenLayers zoom buttons. OL's default Zoom control gives
 * them only a `title` ("Zoom in" / "Zoom out", in English) over a "+" / "–"
 * glyph, so a screen reader announced the glyph. Each button gets the label
 * as its accessible name (`aria-label`) and its tooltip (`title`). Run it
 * again when the labels change; a map without a zoom control is left alone.
 *
 * @param {{ getViewport?: () => HTMLElement } | undefined} map — an OL Map
 * @param {string} zoomInLabel
 * @param {string} zoomOutLabel
 */
export function labelZoomButtons(map, zoomInLabel, zoomOutLabel) {
  const viewport = map?.getViewport?.();
  if (!viewport) return;
  for (const [selector, text] of [
    [".ol-zoom-in", zoomInLabel],
    [".ol-zoom-out", zoomOutLabel],
  ]) {
    const button = viewport.querySelector(selector);
    if (!button) continue;
    button.setAttribute("aria-label", text);
    button.setAttribute("title", text);
  }
}

// ─── Theme-Reactive Style Factory ────────────────────────────────

/**
 * @typedef {object} MapStyles
 * @property {import('ol/style/Style.js').default} marker
 * @property {(color: string) => import('ol/style/Style.js').default} markerOf
 *   — the marker filled with `color` (any CSS colour expression, `var()`
 *   too), resolved against the map and cached per colour; a colour that
 *   draws nothing (empty, transparent) is the token `marker`
 * @property {import('ol/style/Style.js').default} polygon
 * @property {import('ol/style/Style.js').default} selection — the
 *   selected-marker circle (--map-selection-* tokens); used by MapPicker
 *   for drawn shapes and by clusterFeatureStyle for highlighted plain markers
 * @property {(size: number, highlighted?: boolean) => import('ol/style/Style.js').default} cluster
 * @property {(text: string, active?: boolean) => import('ol/style/Style.js').default} pin
 *   — a label drawn as the marker itself (a price, a time, a short name),
 *   from the --map-pin-* tokens; `active` uses the --map-pin-active-* set
 * @property {() => void} refresh — re-read CSS tokens, mutate styles in place
 * @property {() => number} clusterMaxRadius — the radius, px, of the largest
 *   cluster bubble at the current tokens (see clusterBubbleRadius)
 */

/**
 * Creates OL styles from DS tokens. Returns mutable style objects
 * with a refresh() method that re-reads CSS vars and updates the
 * styles in place — call after theme change, then source.changed().
 *
 * @param {Element} el
 * @returns {Promise<MapStyles>}
 */
export async function createMapStyles(el) {
  const [
    { default: Style },
    { default: CircleStyle },
    { default: Fill },
    { default: Stroke },
    { default: Text },
    { default: Icon },
  ] = await Promise.all([
    import("ol/style/Style.js"),
    import("ol/style/Circle.js"),
    import("ol/style/Fill.js"),
    import("ol/style/Stroke.js"),
    import("ol/style/Text.js"),
    import("ol/style/Icon.js"),
  ]);

  // Mutable fill/stroke refs — mutated in-place on refresh()
  const markerFillObj = new Fill({ color: "" });
  const markerStrokeObj = new Stroke({ color: "", width: 0 });
  const polyFillObj = new Fill({ color: "" });
  const polyStrokeObj = new Stroke({ color: "", width: 0 });
  const selFillObj = new Fill({ color: "" });
  const selStrokeObj = new Stroke({ color: "", width: 0 });

  let markerRadiusVal = 8;
  let clusterBaseRadiusVal = 16;
  let clusterFillColor = "";
  let clusterTextColor = "";
  let clusterFontStr = "";

  const marker = new Style({
    image: new CircleStyle({
      radius: 8,
      fill: markerFillObj,
      stroke: markerStrokeObj,
    }),
  });

  const polygon = new Style({
    fill: polyFillObj,
    stroke: polyStrokeObj,
  });

  // MapPicker shape modes: the selected drawn shape (and its vertices).
  const selection = new Style({
    fill: selFillObj,
    stroke: selStrokeObj,
    image: new CircleStyle({ radius: 8, fill: selFillObj, stroke: selStrokeObj }),
  });

  /** @type {Map<string, import('ol/style/Style.js').default>} */
  const clusterCache = new Map();
  /** @type {Map<string, import('ol/style/Style.js').default>} */
  const pinCache = new Map();
  /** @type {Map<string, import('ol/style/Style.js').default>} */
  const markerColorCache = new Map();
  /** @type {Record<string, any>} — pin tokens, read in readTokens() */
  let pinTokens = {};

  function readTokens() {
    markerFillObj.setColor(cssVar(el, "--map-marker-fill", "#ff6b35"));
    markerStrokeObj.setColor(cssVar(el, "--map-marker-stroke", "#fff"));
    markerStrokeObj.setWidth(cssPx(el, "--map-marker-stroke-width", 2));
    markerRadiusVal = cssPx(el, "--map-marker-radius", 8);
    polyFillObj.setColor(
      cssVar(el, "--map-polygon-fill", "rgba(255,107,53,0.2)"),
    );
    polyStrokeObj.setColor(cssVar(el, "--map-polygon-stroke", "#ff6b35"));
    polyStrokeObj.setWidth(cssPx(el, "--map-polygon-stroke-width", 2));
    selFillObj.setColor(
      cssVar(el, "--map-selection-fill", "rgba(44,40,37,0.2)"),
    );
    selStrokeObj.setColor(cssVar(el, "--map-selection-stroke", "#2c2825"));
    selStrokeObj.setWidth(cssPx(el, "--map-selection-stroke-width", 2));
    clusterBaseRadiusVal = cssPx(el, "--map-cluster-radius", 16);
    clusterFillColor = cssVar(el, "--map-cluster-fill", "#ff6b35");
    clusterTextColor = cssVar(el, "--map-cluster-text-fill", "#fff");
    const font = cssVar(el, "--map-cluster-font", "monospace");
    const fontSize = cssVar(el, "--map-cluster-font-size", "12px");
    clusterFontStr = `600 ${fontSize} ${font}`;
    pinTokens = {
      bg: resolveColor(el, cssVar(el, "--map-pin-bg", "#fff")),
      text: resolveColor(el, cssVar(el, "--map-pin-text", "#2c2825")),
      border: resolveColor(el, cssVar(el, "--map-pin-border-color", "#999")),
      activeBg: resolveColor(el, cssVar(el, "--map-pin-active-bg", "#2c2825")),
      activeText: resolveColor(el, cssVar(el, "--map-pin-active-text", "#fff")),
      activeBorder: resolveColor(
        el,
        cssVar(el, "--map-pin-active-border-color", "#2c2825"),
      ),
      borderWidth: cssPx(el, "--map-pin-border-width", 1),
      radius: cssPx(el, "--map-pin-radius", 999),
      paddingX: cssPx(el, "--map-pin-padding-x", 8),
      paddingY: cssPx(el, "--map-pin-padding-y", 4),
      fontSize: cssPx(el, "--map-pin-font-size", 12),
      font: `${cssVar(el, "--map-pin-font-weight", "600")} ${cssPx(el, "--map-pin-font-size", 12)}px ${cssVar(el, "--map-pin-font", "sans-serif")}`,
    };

    // Rebuild marker image with new radius (CircleStyle radius is immutable)
    marker.setImage(
      new CircleStyle({
        radius: markerRadiusVal,
        fill: markerFillObj,
        stroke: markerStrokeObj,
      }),
    );
    selection.setImage(
      new CircleStyle({
        radius: markerRadiusVal,
        fill: selStrokeObj.getColor() ? new Fill({ color: selStrokeObj.getColor() }) : selFillObj,
        stroke: markerStrokeObj,
      }),
    );
  }

  // Initial read
  readTokens();

  /** @param {number} size @param {boolean} [highlighted] */
  function cluster(size, highlighted = false) {
    const key = highlighted ? `ch-${size}` : `c-${size}`;
    let cached = clusterCache.get(key);
    if (cached) return cached;

    if (size === 1) {
      clusterCache.set(key, marker);
      return marker;
    }

    const style = new Style({
      image: new CircleStyle({
        radius: clusterBubbleRadius(clusterBaseRadiusVal, size),
        fill: new Fill({ color: clusterFillColor }),
        stroke: highlighted ? new Stroke({ color: selStrokeObj.getColor(), width: selStrokeObj.getWidth() }) : undefined,
      }),
      text: new Text({
        text: String(size),
        fill: new Fill({ color: clusterTextColor }),
        font: clusterFontStr,
      }),
    });

    clusterCache.set(key, style);
    return style;
  }

  /**
   * A pill with the text inside, drawn on a canvas at the device's pixel
   * ratio and used as the marker image, so it hit-tests, clusters and
   * themes like any marker.
   *
   * @param {string} text
   * @param {boolean} [active]
   */
  function pin(text, active = false) {
    const key = `${active ? "a" : "n"}|${text}`;
    const cached = pinCache.get(key);
    if (cached) return cached;

    const t = pinTokens;
    const ratio = window.devicePixelRatio || 1;
    const canvas = document.createElement("canvas");
    const measure = canvas.getContext("2d");
    if (!measure) return marker;
    measure.font = t.font;
    const width = Math.ceil(
      measure.measureText(text).width + 2 * (t.paddingX + t.borderWidth),
    );
    const height = Math.ceil(t.fontSize + 2 * (t.paddingY + t.borderWidth));
    canvas.width = width * ratio;
    canvas.height = height * ratio;

    const ctx = /** @type {CanvasRenderingContext2D} */ (
      canvas.getContext("2d")
    );
    ctx.scale(ratio, ratio);
    const inset = t.borderWidth / 2;
    ctx.beginPath();
    ctx.roundRect(
      inset,
      inset,
      width - t.borderWidth,
      height - t.borderWidth,
      Math.min(t.radius, height / 2),
    );
    ctx.fillStyle = active ? t.activeBg : t.bg;
    ctx.fill();
    if (t.borderWidth > 0) {
      ctx.lineWidth = t.borderWidth;
      ctx.strokeStyle = active ? t.activeBorder : t.border;
      ctx.stroke();
    }
    ctx.font = t.font;
    ctx.fillStyle = active ? t.activeText : t.text;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, width / 2, height / 2);

    const style = new Style({
      image: new Icon({ img: canvas, scale: 1 / ratio }),
      // Active pins draw above the rest; pins above plain markers.
      zIndex: active ? 2 : 1,
    });
    pinCache.set(key, style);
    return style;
  }

  /**
   * A plain marker filled with the marker's own colour (atelier#2905: a
   * state's colour, matching its badge), with the token marker's ring and
   * radius. Resolved here, so `var(--color-info)` follows the theme.
   *
   * @param {string} color
   */
  function markerOf(color) {
    const key = String(color ?? "").trim();
    if (!key) return marker;
    const cached = markerColorCache.get(key);
    if (cached) return cached;
    const fill = resolveColor(el, key);
    const style = drawsNothing(fill)
      ? marker
      : new Style({
          image: new CircleStyle({
            radius: markerRadiusVal,
            fill: new Fill({ color: fill }),
            stroke: markerStrokeObj,
          }),
        });
    markerColorCache.set(key, style);
    return style;
  }

  function refresh() {
    readTokens();
    clusterCache.clear(); // cluster styles must be rebuilt with new colors
    pinCache.clear();
    markerColorCache.clear();
  }

  return {
    marker,
    markerOf,
    polygon,
    selection,
    cluster,
    pin,
    refresh,
    clusterMaxRadius: () => clusterBubbleRadius(clusterBaseRadiusVal, Infinity),
  };
}

// ─── Read-only geometry (MapDisplay `geometry`, atelier#2838) ────

/**
 * Build what MapDisplay draws for ANY GeoJSON geometry: one projected
 * (EPSG:3857) OpenLayers feature per leaf geometry — a GeometryCollection is
 * flattened recursively — plus the extent to fit the view to. A geometry
 * whose extent is a single point (a Point, or a collection of one point)
 * returns `center` instead, so the consumer's zoom is kept. Invalid → null.
 *
 * @param {unknown} geometry
 * @returns {Promise<{ features: any[], extent: number[], center: number[] | null } | null>}
 */
export async function buildGeometryFeatures(geometry) {
  if (!isGeoJsonGeometry(geometry)) return null;
  const [{ default: GeoJSON }, { default: Feature }, { createEmpty, extend, getWidth, getHeight, getCenter }] =
    await Promise.all([
      import("ol/format/GeoJSON.js"),
      import("ol/Feature.js"),
      import("ol/extent.js"),
    ]);
  const format = new GeoJSON();
  const features = geometryLeaves(geometry).map(
    (leaf) =>
      new Feature({
        geometry: format.readGeometry(leaf, {
          dataProjection: "EPSG:4326",
          featureProjection: "EPSG:3857",
        }),
      }),
  );
  const extent = createEmpty();
  for (const f of features) extend(extent, f.getGeometry().getExtent());
  const center = getWidth(extent) === 0 && getHeight(extent) === 0 ? getCenter(extent) : null;
  return { features, extent, center };
}

// ─── Theme Watcher ───────────────────────────────────────────────

/**
 * Watches for theme changes (data-theme attribute, class changes on <html>,
 * OS prefers-color-scheme). Calls onchange when a theme switch is detected.
 * Returns a dispose function.
 *
 * @param {() => void} onchange
 * @returns {() => void} dispose
 */
export function watchTheme(onchange) {
  const mo = new MutationObserver(() => onchange());
  mo.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "data-scheme", "data-contrast", "class"],
  });

  const mql = window.matchMedia("(prefers-color-scheme: dark)");
  const handler = () => onchange();
  mql.addEventListener("change", handler);

  return () => {
    mo.disconnect();
    mql.removeEventListener("change", handler);
  };
}

// ─── Error Rendering ─────────────────────────────────────────────

/**
 * Renders a visible error state inside a map container.
 *
 * @param {HTMLElement} el
 * @param {string} component
 * @param {Error} error
 */
export function renderMapError(el, component, error) {
  const msg = error.message || String(error);
  const isModuleError =
    msg.includes("Failed to fetch") ||
    msg.includes("Module not found") ||
    msg.includes("Cannot find module");

  el.innerHTML = "";
  const errorEl = document.createElement("div");
  errorEl.setAttribute("role", "alert");
  errorEl.style.cssText = `
    display: flex; flex-direction: column; align-items: center; justify-content: center;
    height: 100%; min-height: 120px; padding: 24px; text-align: center;
    font-family: var(--type-body-sm-font, sans-serif); font-size: var(--type-body-sm-size, 13px);
    color: var(--color-text-muted, #888); background: var(--color-surface-secondary, #f5f5f5);
    border-radius: inherit;
  `;

  const title = document.createElement("strong");
  title.style.cssText = `
    display: block; margin-bottom: 4px;
    font-family: var(--type-label-font, monospace); font-size: var(--type-label-size, 11px);
    letter-spacing: 0.05em; color: var(--color-destructive, #c00);
  `;
  title.textContent = `${component} FAILED`;

  const detail = document.createElement("span");
  detail.textContent = isModuleError
    ? "OpenLayers (ol) is not installed. Add it to your dependencies."
    : msg;

  errorEl.appendChild(title);
  errorEl.appendChild(detail);
  el.appendChild(errorEl);

  console.error(`[${component}]`, error);
}

// ─── CSS Helpers ─────────────────────────────────────────────────

/**
 * @param {Element} el
 * @param {string} prop
 * @param {string} fallback
 * @returns {string}
 */
export function cssVar(el, prop, fallback) {
  const val = getComputedStyle(el).getPropertyValue(prop).trim();
  return val || fallback;
}

/**
 * Resolves a CSS custom property to a pixel number via probe element.
 *
 * @param {Element} el
 * @param {string} prop
 * @param {number} fallback
 * @returns {number}
 */
export function cssPx(el, prop, fallback) {
  const raw = getComputedStyle(el).getPropertyValue(prop).trim();
  if (!raw) return fallback;

  const probe = document.createElement("div");
  probe.style.cssText = `position:absolute;visibility:hidden;width:${raw}`;
  el.appendChild(probe);
  const px = probe.offsetWidth;
  el.removeChild(probe);
  return px || fallback;
}

/**
 * Resolves any CSS color expression (hex, rgb, color-mix, var refs)
 * to a concrete rgb()/rgba() string via a probe element.
 * Required because getComputedStyle doesn't resolve color-mix() on
 * custom properties — only on applied styles like backgroundColor.
 *
 * @param {Element} el
 * @param {string} value — raw CSS color expression
 * @returns {string} — resolved rgb()/rgba() string
 */
function resolveColor(el, value) {
  const probe = document.createElement("div");
  probe.style.cssText = `position:absolute;visibility:hidden;background-color:${value}`;
  el.appendChild(probe);
  const resolved = getComputedStyle(probe).backgroundColor;
  el.removeChild(probe);
  return resolved || value;
}

/**
 * Whether a resolved colour draws nothing: empty, `transparent`, or zero
 * alpha (what an undefined `var()` resolves to as a background).
 *
 * @param {string} color
 * @returns {boolean}
 */
function drawsNothing(color) {
  const c = String(color ?? "").replace(/\s+/g, "").toLowerCase();
  return !c || c === "transparent" || /^rgba\(\d+,\d+,\d+,0(\.0+)?\)$/.test(c);
}

/**
 * Extracts RGB components from a resolved color string.
 * Handles rgb(r, g, b) and rgba(r, g, b, a) formats.
 *
 * @param {string} color
 * @returns {{ r: number, g: number, b: number }}
 */
function parseRgb(color) {
  const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (match) return { r: +match[1], g: +match[2], b: +match[3] };
  return { r: 254, g: 228, b: 142 };
}

/**
 * Reads heatmap gradient stops from CSS custom properties.
 * Resolves color-mix() and other CSS color expressions to concrete
 * rgb values that OL's canvas gradient can consume.
 *
 * @param {Element} el
 * @returns {string[]}
 */
export function getHeatmapGradient(el) {
  const styles = getComputedStyle(el);
  const rawStops = [
    styles.getPropertyValue("--map-heatmap-stop-1").trim(),
    styles.getPropertyValue("--map-heatmap-stop-2").trim(),
    styles.getPropertyValue("--map-heatmap-stop-3").trim(),
    styles.getPropertyValue("--map-heatmap-stop-4").trim(),
  ].filter(Boolean);

  if (rawStops.length >= 2) {
    const stops = rawStops.map((s) => resolveColor(el, s));
    const { r, g, b } = parseRgb(stops[0]);
    return [`rgba(${r}, ${g}, ${b}, 0)`, ...stops];
  }

  return ["rgba(251, 227, 142, 0)", "#fbe38e", "#fb923c", "#e85a28", "#ae2a1e"];
}

// ─── Overlay Layers (#187 D-c) ───────────────────────────────────

/**
 * @typedef {object} OverlayLayerStyle
 * Flat style subset applied to a whole overlay layer. Colors are CSS color
 * strings (they come from layer DATA — geolayers GeoStyler styles — not
 * from design tokens; absent values fall back to the DS-tokened defaults).
 * @property {string} [pointColor]
 * @property {number} [pointRadius]
 * @property {string} [strokeColor]
 * @property {number} [strokeWidth]
 * @property {string} [fillColor]
 *
 * @typedef {object} OverlayLayerDef
 * One ordered overlay rendered between the tile layer and the component's
 * own interactive vector layer. v1 is GeoJSON-only — the platform's citizen
 * data plane serves GeoJSON (`/{app}/public/layers/{id}/features`); WMS/tile
 * overlays arrive with the per-tenant raster principal (spec open question).
 * @property {string} [id]
 * @property {'geojson'} [type]
 * @property {object} [data] — inline GeoJSON (Feature/FeatureCollection)
 * @property {string} [url] — fetched when `data` is absent
 * @property {OverlayLayerStyle | object} [style] — flat style or GeoStyler
 *   JSON (best-effort subset via `geoStylerToFlat`)
 * @property {boolean} [visible]
 */

/**
 * Best-effort GeoStyler → flat style. Reads the first symbolizer of the
 * first rule — enough for the platform's single-rule layer styles. Unknown
 * shapes return {} so the DS-tokened defaults apply.
 *
 * @param {any} style
 * @returns {OverlayLayerStyle}
 */
export function geoStylerToFlat(style) {
  if (!style || typeof style !== "object") return {};
  if (!Array.isArray(style.rules))
    return /** @type {OverlayLayerStyle} */ (style);
  const sym = style.rules?.[0]?.symbolizers?.[0];
  if (!sym || typeof sym !== "object") return {};
  /** @type {OverlayLayerStyle} */
  const flat = {};
  if (sym.kind === "Mark" || sym.kind === "Icon") {
    if (typeof sym.color === "string") flat.pointColor = sym.color;
    if (typeof sym.radius === "number") flat.pointRadius = sym.radius;
    if (typeof sym.strokeColor === "string") flat.strokeColor = sym.strokeColor;
    if (typeof sym.strokeWidth === "number") flat.strokeWidth = sym.strokeWidth;
  } else if (sym.kind === "Line") {
    if (typeof sym.color === "string") flat.strokeColor = sym.color;
    if (typeof sym.width === "number") flat.strokeWidth = sym.width;
  } else if (sym.kind === "Fill") {
    if (typeof sym.color === "string") flat.fillColor = sym.color;
    if (typeof sym.outlineColor === "string")
      flat.strokeColor = sym.outlineColor;
    if (typeof sym.outlineWidth === "number")
      flat.strokeWidth = sym.outlineWidth;
  }
  return flat;
}

/**
 * Builds OL vector layers for `layers` overlay defs, ordered as given.
 * URL-sourced layers load asynchronously into their source; a fetch failure
 * leaves that overlay empty and logs a warning (the map still renders).
 *
 * @param {OverlayLayerDef[]} defs
 * @param {import('./map-utils.js').MapStyles} styles — DS default styles
 * @returns {Promise<import('ol/layer/Vector.js').default[]>}
 */
export async function createOverlayLayers(defs, styles) {
  if (!Array.isArray(defs) || defs.length === 0) return [];

  const [
    { default: VectorLayer },
    { default: VectorSource },
    { default: GeoJSON },
    { default: Style },
    { default: CircleStyle },
    { default: Fill },
    { default: Stroke },
  ] = await Promise.all([
    import("ol/layer/Vector.js"),
    import("ol/source/Vector.js"),
    import("ol/format/GeoJSON.js"),
    import("ol/style/Style.js"),
    import("ol/style/Circle.js"),
    import("ol/style/Fill.js"),
    import("ol/style/Stroke.js"),
  ]);

  const format = new GeoJSON({ featureProjection: "EPSG:3857" });

  /** @param {OverlayLayerDef} def */
  function buildStyleFn(def) {
    const flat = geoStylerToFlat(def.style);
    const hasCustom = Object.keys(flat).length > 0;
    if (!hasCustom) {
      return (/** @type {any} */ feature) => {
        const type = feature.getGeometry()?.getType();
        return type === "Point" || type === "MultiPoint"
          ? styles.marker
          : styles.polygon;
      };
    }
    const stroke = new Stroke({
      color: flat.strokeColor ?? flat.pointColor ?? "#3366cc",
      width: flat.strokeWidth ?? 2,
    });
    const fill = new Fill({
      color: flat.fillColor ?? "rgba(51,102,204,0.15)",
    });
    const point = new Style({
      image: new CircleStyle({
        radius: flat.pointRadius ?? 6,
        fill: new Fill({
          color: flat.pointColor ?? flat.strokeColor ?? "#3366cc",
        }),
        stroke,
      }),
    });
    const shape = new Style({ fill, stroke });
    return (/** @type {any} */ feature) => {
      const type = feature.getGeometry()?.getType();
      return type === "Point" || type === "MultiPoint" ? point : shape;
    };
  }

  return defs
    .filter((def) => def && def.visible !== false)
    .map((def) => {
      const source = new VectorSource();
      if (def.data) {
        source.addFeatures(format.readFeatures(def.data));
      } else if (def.url) {
        fetch(def.url)
          .then((r) => {
            if (!r.ok) throw new Error(`HTTP ${r.status}`);
            return r.json();
          })
          .then((geojson) => source.addFeatures(format.readFeatures(geojson)))
          .catch((err) =>
            console.warn(
              `[map] overlay layer ${def.id ?? def.url} failed to load:`,
              err,
            ),
          );
      }
      return new VectorLayer({ source, style: buildStyleFn(def) });
    });
}

// ─── Clustered marker style ──────────────────────────────────────

/** How many px a cluster bubble grows past `--map-cluster-radius`: one per
 *  member, up to this many. */
export const CLUSTER_RADIUS_GROWTH = 20;

/**
 * The radius, px, of the bubble drawn for a cluster of `size` markers:
 * the `--map-cluster-radius` token plus one px per member, capped at
 * CLUSTER_RADIUS_GROWTH.
 *
 * @param {number} baseRadius — `--map-cluster-radius`, px
 * @param {number} size — the cluster's member count
 * @returns {number}
 */
export function clusterBubbleRadius(baseRadius, size) {
  return baseRadius + Math.min(size, CLUSTER_RADIUS_GROWTH);
}

/**
 * The OpenLayers Cluster source's `distance` and `minDistance` for a map
 * whose largest bubble has radius `maxRadius`, chosen so that no two bubbles
 * can overlap.
 *
 * OpenLayers seeds each cluster at a marker no other cluster took and
 * gathers the markers within `distance` px of it on either axis, so two
 * seeds are always more than `distance` apart. It then draws the bubble
 * between the members' centroid and the seed: at the seed when
 * `minDistance` equals `distance`, at the centroid when it is 0. A centroid
 * lies within `distance` of its seed, so a bubble sits at most
 * (1 - minDistance / distance) x distance from its seed, and two bubbles are
 * more than 2 x minDistance - distance apart. That must cover two of the
 * largest bubbles (2 x maxRadius):
 *
 * - `distance` is at least 2 x maxRadius (a wider request is kept);
 * - `minDistance` is maxRadius + distance / 2, capped at `distance` (at the
 *   floor the bubble sits on its seed; wider, it keeps some of the centroid).
 *
 * @param {number} distance — the clustering distance the consumer asked for, px
 * @param {number} maxRadius — the largest bubble's radius, px
 * @returns {{ distance: number, minDistance: number }}
 */
export function clusterSpacing(distance, maxRadius) {
  const spaced = Math.max(Number(distance) || 0, 2 * maxRadius);
  return { distance: spaced, minDistance: Math.min(spaced, maxRadius + spaced / 2) };
}

/**
 * Decide how one feature of the cluster layer is drawn.
 *
 * A cluster of one is its marker: a pin with the marker's `pin` text when it
 * has one (active when the marker says `active` or is the one whose popup is
 * open), otherwise the plain marker dot, filled with the marker's `color`
 * when it has one. A cluster of many shows its count. When `highlightedId`
 * matches a member, single markers get the `selection` style and clusters get
 * a selection-stroke ring.
 *
 * @param {{ get: (key: string) => any }} feature — a Cluster-source feature
 * @param {Pick<MapStyles, 'marker' | 'markerOf' | 'cluster' | 'pin' | 'selection'>} styles
 * @param {string | number | null | undefined} [selectedId] — id of the
 *   marker whose popup is open
 * @param {string | number | null | undefined} [highlightedId] — id of the
 *   externally highlighted marker (e.g. from a list hover)
 * @returns {import('ol/style/Style.js').default}
 */
export function clusterFeatureStyle(feature, styles, selectedId, highlightedId) {
  const members = feature.get("features");
  if (!members?.length) return styles.marker;
  const highlighted = highlightedId != null && members.some((f) => f.get("markerData")?.id === highlightedId);
  if (members.length > 1) return styles.cluster(members.length, highlighted);
  const data = members[0].get("markerData");
  const text = data?.pin == null ? "" : String(data.pin);
  if (!text) {
    if (highlighted && styles.selection) return styles.selection;
    const color = typeof data?.color === "string" ? data.color.trim() : "";
    return color ? styles.markerOf(color) : styles.marker;
  }
  const active =
    data.active === true || (selectedId != null && data.id === selectedId) || highlighted;
  return styles.pin(text, active);
}

// ─── Popup framing ───────────────────────────────────────────────

/**
 * Where to centre the view so a marker and the popup above it are centred
 * together: the marker sits below the middle by half the popup's height, so
 * a card taller than half the map is not cut off at the top. The shift is
 * capped so the marker stays `margin` pixels inside the bottom edge.
 *
 * @param {number[]} coords — marker coordinate in view projection (y grows north)
 * @param {number} popupHeight — popup element height, px
 * @param {number} mapHeight — map viewport height, px
 * @param {number} resolution — view resolution, map units per px
 * @param {number} [margin] — px kept between marker and bottom edge
 * @returns {number[]}
 */
export function popupCenter(coords, popupHeight, mapHeight, resolution, margin = 24) {
  const shift = Math.max(0, Math.min(popupHeight / 2, mapHeight / 2 - margin));
  return [coords[0], coords[1] + shift * resolution];
}

// ─── Cluster click ───────────────────────────────────────────────

/**
 * What a click on a cluster of many does.
 *
 * A cluster zooms in 2 levels toward its members, so the person can pick one.
 * When zooming cannot split it, it opens a chooser that lists every member:
 * a pile at one place (members less than 1 m apart, e.g. two assets in one
 * room), at any zoom, and any cluster at max zoom, where a zoom does nothing.
 * Never "the first member": the others would be unreachable from the map.
 *
 * @param {number[][]} coords — the members' coordinates, view projection (m)
 * @param {number} currentZoom
 * @param {number} maxZoom
 * @returns {{ kind: 'zoom', zoom: number } | { kind: 'choose' }}
 */
export function clusterClickPlan(coords, currentZoom, maxZoom) {
  const lons = coords.map((c) => c[0]);
  const lats = coords.map((c) => c[1]);
  const spread = Math.max(...lons) - Math.min(...lons) + (Math.max(...lats) - Math.min(...lats));
  const stacked = spread < 1; // metres in web-mercator units
  if (stacked || currentZoom >= maxZoom - 0.5) return { kind: 'choose' };
  return { kind: 'zoom', zoom: Math.min(currentZoom + 2, maxZoom) };
}

// ─── Hover tooltip label ─────────────────────────────────────────

/**
 * Decide the hover-tooltip text for a feature under the pointer.
 *
 * Markers passed via the `markers` prop go through an OL Cluster source, so
 * each rendered feature carries a `features` collection: one entry → that
 * marker's label; many → "N items". Features served from an overlay `layers`
 * def (a file/WFS source) are added to a plain VectorSource and have NO
 * `features` collection (`undefined`) — for those, fall back to the feature's
 * own descriptive props rather than rendering the misleading "0 items".
 *
 * @param {{ get: (key: string) => any }} feature — an OL Feature (or any
 *   object exposing `.get(key)`).
 * @param {(count: number) => string} [countLabel] — names a cluster of
 *   several markers, in the host's language. Defaults to English.
 * @returns {string | null} the label to show, or null to hide the tooltip.
 */
export function clusterTooltipLabel(feature, countLabel = (count) => `${count} items`) {
  const clustered = feature.get("features");
  if (clustered === undefined) {
    const label =
      feature.get("name") ??
      feature.get("title") ??
      feature.get("label") ??
      feature.get("markerData")?.label;
    return label != null && String(label) !== "" ? String(label) : null;
  }
  if (clustered.length === 1) {
    const data = clustered[0].get("markerData");
    return data?.label ?? null;
  }
  return countLabel(clustered.length);
}

// ─── Boundary (#187 D-e prep) ────────────────────────────────────

/**
 * Normalises a boundary prop into polygon rings (lon/lat WGS84).
 * Accepts: raw ring `number[][]`, GeoJSON Polygon / MultiPolygon,
 * Feature, or FeatureCollection (first polygonal feature per entry).
 *
 * @param {any} boundary
 * @returns {number[][][]} — array of outer rings (one per polygon)
 */
export function boundaryToRings(boundary) {
  if (!boundary) return [];
  if (Array.isArray(boundary)) {
    // Raw ring: [[lon,lat], ...]
    return boundary.length >= 3 ? [boundary] : [];
  }
  if (boundary.type === "FeatureCollection") {
    return (boundary.features ?? []).flatMap((/** @type {any} */ f) =>
      boundaryToRings(f),
    );
  }
  if (boundary.type === "Feature") return boundaryToRings(boundary.geometry);
  if (boundary.type === "Polygon") {
    const ring = boundary.coordinates?.[0];
    return ring && ring.length >= 3 ? [ring] : [];
  }
  if (boundary.type === "MultiPolygon") {
    return (boundary.coordinates ?? [])
      .map((/** @type {any} */ poly) => poly?.[0])
      .filter((/** @type {any} */ r) => r && r.length >= 3);
  }
  return [];
}

/**
 * Ray-casting point-in-polygon over WGS84 rings (outer rings only — holes
 * are out of scope for the boundary gate; the BFF hard-gate is authoritative).
 *
 * @param {[number, number]} lonLat
 * @param {number[][][]} rings — from `boundaryToRings`
 * @returns {boolean} true when the point is inside ANY ring
 */
export function pointInRings(lonLat, rings) {
  const [x, y] = lonLat;
  for (const ring of rings) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      const intersects =
        yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
      if (intersects) inside = !inside;
    }
    if (inside) return true;
  }
  return false;
}

/**
 * Builds the boundary overlay layer (dashed outline, faint fill — distinct
 * from the selection polygon so "the edge of the allowed area" reads as
 * context, not content). Token-driven: --map-boundary-*.
 *
 * @param {number[][][]} rings
 * @param {Element} el — token read context
 * @returns {Promise<import('ol/layer/Vector.js').default | null>}
 */
export async function createBoundaryLayer(rings, el) {
  if (!rings.length) return null;
  const [
    { default: VectorLayer },
    { default: VectorSource },
    { default: Feature },
    { default: Polygon },
    { default: Style },
    { default: Fill },
    { default: Stroke },
    { fromLonLat },
  ] = await Promise.all([
    import("ol/layer/Vector.js"),
    import("ol/source/Vector.js"),
    import("ol/Feature.js"),
    import("ol/geom/Polygon.js"),
    import("ol/style/Style.js"),
    import("ol/style/Fill.js"),
    import("ol/style/Stroke.js"),
    import("ol/proj.js"),
  ]);

  const dash = cssPx(el, "--map-boundary-dash", 8);
  const style = new Style({
    fill: new Fill({
      color: cssVar(el, "--map-boundary-fill", "rgba(255,107,53,0.06)"),
    }),
    stroke: new Stroke({
      color: cssVar(el, "--map-boundary-stroke", "#ff6b35"),
      width: cssPx(el, "--map-boundary-stroke-width", 2),
      lineDash: [dash, dash * 0.75],
    }),
  });

  const features = rings.map(
    (ring) =>
      new Feature({
        geometry: new Polygon([ring.map((c) => fromLonLat(c))]),
      }),
  );

  return new VectorLayer({
    source: new VectorSource({ features }),
    style,
  });
}
