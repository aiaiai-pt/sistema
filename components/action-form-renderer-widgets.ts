// #36/#37 (atelier#669 V1) — widget-first dispatch vocabulary + date-only
// serialization for ActionFormRenderer. Pure functions.
//
// The form-surface.v1 field summary carries render intent in `widget`
// (derived from the field type + legal refinements, both compilers);
// derived-action params carry the same under `ui_schema.widget`. The
// renderer dispatches on this kind and falls back to the param `type`, so
// legacy action-lane params (no widget key) render byte-identically.

import {
  decomposeGeometry,
  modeForGeometryType,
  type GeoJsonGeometry,
  type MapPickerMode,
} from "./map-geometry";

type Entity = Record<string, unknown>;

/** The render intent for a param: `widget` → `ui_schema.widget` → `type`. */
export function widgetKind(parameter: Entity): string {
  const direct = parameter.widget;
  if (typeof direct === "string" && direct) return direct;
  const uiSchema = parameter.ui_schema;
  if (uiSchema && typeof uiSchema === "object" && !Array.isArray(uiSchema)) {
    const widget = (uiSchema as Entity).widget;
    if (typeof widget === "string" && widget) return widget;
  }
  return String(parameter.type ?? "string");
}

/** Widget kinds that can never sit half-width in a two-column section —
 *  they carry their own wide UI. Mirrors the CRUD form-surface compilers'
 *  FULL_WIDTH_WIDGETS clamp (form-surface.ts / derived_crud.py). */
export const FULL_WIDTH_WIDGET_KINDS = new Set([
  "geo",
  "file",
  "json",
  "textarea",
  "geometry",
]);

/** #37 — parse the platform's date-only wire shape (YYYY-MM-DD) onto a LOCAL
 *  calendar date. Never routes through Date.parse/toISOString: a local
 *  midnight serialized via UTC shifts a day across DST/negative-offset
 *  timezones — the classic off-by-one. */
export function dateOnlyToDate(value: unknown): Date | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const [, year, month, day] = match;
  const date = new Date(Number(year), Number(month) - 1, Number(day));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** #37 — serialize a picked Date back onto YYYY-MM-DD from its LOCAL
 *  calendar parts (no time component, no timezone shift). */
export function dateToDateOnly(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export type GeoJsonPoint = { type: "Point"; coordinates: [number, number] };

/** #39 — hydrate the contract's GeoJSON value onto the MapPicker's
 *  [lon, lat] prop edge. Empty → no pin, no error. A non-Point (or
 *  malformed Point) fails LOUD: null coords + a named error the field
 *  renders — never a silently-empty map over real data. */
export function geoJsonPointToLonLat(value: unknown): {
  coords: [number, number] | null;
  error: string | null;
} {
  if (value === null || value === undefined || value === "") {
    return { coords: null, error: null };
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const row = value as Record<string, unknown>;
    if (row.type === "Point" && Array.isArray(row.coordinates)) {
      const [lon, lat] = row.coordinates as unknown[];
      if (typeof lon === "number" && typeof lat === "number") {
        return { coords: [lon, lat], error: null };
      }
      return {
        coords: null,
        error: "Unsupported geometry: malformed Point coordinates",
      };
    }
    return {
      coords: null,
      error: `Unsupported geometry: expected a GeoJSON Point, got ${String(row.type ?? "unknown")}`,
    };
  }
  return {
    coords: null,
    error: "Unsupported geometry: expected a GeoJSON Point",
  };
}

/** #39 — serialize a placed pin back onto the GeoJSON wire shape. */
export function lonLatToGeoJsonPoint(coords: [number, number]): GeoJsonPoint {
  return { type: "Point", coordinates: [coords[0], coords[1]] };
}

/** atelier#2838 — what the `geometry` widget renders, from the parameter's
 *  DECLARED geometry type (`geometry_type`, a GeoJSON type name):
 *  - absent (undefined / null / "") or "Point" → the #39 point picker over a
 *    GeoJSON Point (`coords` + `error` from `geoJsonPointToLonLat`);
 *  - a drawable type → that MapPicker shape mode over a GeoJSON value of
 *    EXACTLY that type (`geometry` + `error` from `decomposeGeometry`);
 *  - anything else (GeometryCollection, unknown names, wrong case) →
 *    `mode: null` + `unsupportedType`: the field renders a loud unsupported
 *    state and no picker — never a silent point. */
export type GeometryFieldPlan =
  | {
      mode: "point";
      coords: [number, number] | null;
      geometry: null;
      error: string | null;
      unsupportedType: null;
    }
  | {
      mode: Exclude<MapPickerMode, "point">;
      coords: null;
      geometry: GeoJsonGeometry | null;
      error: string | null;
      unsupportedType: null;
    }
  | {
      mode: null;
      coords: null;
      geometry: null;
      error: null;
      unsupportedType: string;
    };

export function geometryFieldPlan(
  parameter: Entity,
  value: unknown,
): GeometryFieldPlan {
  const declared = parameter.geometry_type;
  if (
    declared === undefined ||
    declared === null ||
    declared === "" ||
    declared === "Point"
  ) {
    const { coords, error } = geoJsonPointToLonLat(value);
    return {
      mode: "point",
      coords,
      geometry: null,
      error,
      unsupportedType: null,
    };
  }
  const mode = modeForGeometryType(declared);
  if (mode === null || mode === "point") {
    return {
      mode: null,
      coords: null,
      geometry: null,
      error: null,
      unsupportedType:
        typeof declared === "string" ? declared : JSON.stringify(declared),
    };
  }
  const { error } = decomposeGeometry(mode, value);
  return {
    mode,
    coords: null,
    geometry:
      error || value === "" || value == null
        ? null
        : (value as GeoJsonGeometry),
    error,
    unsupportedType: null,
  };
}

/** #46 — the map picker's INITIAL CENTRE, from its declared home:
 *  `ui_schema.map.initial_center` ([lon, lat]). A viewport hint is
 *  presentation, not a value — it lives in ui_schema so `default_value`
 *  keeps its one meaning (the initial VALUE). Malformed/absent → undefined
 *  (the picker keeps its own default). Consumers still passing a bare
 *  [lon, lat] `default_value` on a legacy geo param keep working via the
 *  renderer's fallback (deprecated; removed next minor). */
export function mapInitialCenter(parameter: {
  ui_schema?: unknown;
  [key: string]: unknown;
}): [number, number] | undefined {
  const c = uiSchemaMap(parameter)?.initial_center;
  if (
    Array.isArray(c) &&
    c.length >= 2 &&
    typeof c[0] === "number" &&
    typeof c[1] === "number"
  ) {
    return [c[0], c[1]];
  }
  return undefined;
}

/** The parameter's map presentation hints: `ui_schema.map`, or null. */
function uiSchemaMap(parameter: {
  ui_schema?: unknown;
  [key: string]: unknown;
}): Record<string, unknown> | null {
  const ui =
    parameter.ui_schema && typeof parameter.ui_schema === "object"
      ? (parameter.ui_schema as Record<string, unknown>)
      : null;
  return ui?.map && typeof ui.map === "object"
    ? (ui.map as Record<string, unknown>)
    : null;
}

/** The map picker's GEOCODER, declared per parameter:
 *  `ui_schema.map.geocoder_url`, a Nominatim-compatible `/search` URL (the
 *  picker derives reverse geocoding by swapping `/search` for `/reverse`).
 *  Absent, blank or not a string → undefined. The renderer's `geocoderUrl`
 *  prop WINS over this: which geocoder a browser may call is the host's
 *  policy (e.g. no request to a third-party geocoder), so a declaration only
 *  fills in where the host sets none. */
export function mapGeocoderUrl(parameter: {
  ui_schema?: unknown;
  [key: string]: unknown;
}): string | undefined {
  const url = uiSchemaMap(parameter)?.geocoder_url;
  return typeof url === "string" && url.trim() !== "" ? url.trim() : undefined;
}

/** Which parameter a POINT map picker's resolved address fills (search pick
 *  or the reverse geocode of the person's click), declared per parameter:
 *  `ui_schema.map.address_field`, the key of a sibling parameter (e.g. a core
 *  location's `location_full_address`). Absent, blank or not a string →
 *  `address`, the renderer's original sibling-address convention. */
export function mapAddressField(parameter: {
  ui_schema?: unknown;
  [key: string]: unknown;
}): string {
  const field = uiSchemaMap(parameter)?.address_field;
  return typeof field === "string" && field.trim() !== "" ? field.trim() : "address";
}

export type StoredFile = { name: string; url?: string };

/** #40 — normalize a file param's stored-current value (the edit form's
 *  prefill) onto {name, url?}. Accepts a bare name, a URL string (name =
 *  last path segment), or a {name?, url?} descriptor. Anything else → null
 *  (no stored file → the legacy append-mode upload field). */
export function storedFileDescriptor(value: unknown): StoredFile | null {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/^https?:\/\//i.test(trimmed)) {
      const segments = trimmed.split("?")[0].split("/").filter(Boolean);
      return { name: segments[segments.length - 1] || trimmed, url: trimmed };
    }
    return { name: trimmed };
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const row = value as Record<string, unknown>;
    const url = typeof row.url === "string" && row.url ? row.url : undefined;
    const name =
      typeof row.name === "string" && row.name
        ? row.name
        : url
          ? (url.split("?")[0].split("/").filter(Boolean).pop() ?? url)
          : null;
    if (!name) return null;
    return url ? { name, url } : { name };
  }
  return null;
}
