// Nominatim-compatible geocoding, shared by GeoSearch and PlaceField
// (atelier#2905 D41 #3). Pure: no component state, no timers. Callers own the
// debounce (Nominatim's usage policy allows 1 request per second; both
// callers wait 400 ms after typing stops) and what a failure shows.

/**
 * Public Nominatim: the default when a host sets no geocoder. Declared as a
 * `string`, not its literal value, so a host's own URL type-checks wherever
 * this type is used.
 * @type {string}
 */
export const DEFAULT_GEOCODER_URL =
  "https://nominatim.openstreetmap.org/search";

/**
 * @typedef {{ value: string, label: string, point: [number, number] }} GeocodeHit
 * `value` is "lon,lat" as the geocoder wrote them; `label` is the address
 * alone; `point` is [lon, lat] as numbers.
 */

/**
 * The reverse endpoint beside a `/search` URL. Only the URL's LAST path
 * segment is the endpoint: a route like /bff/search_app/…/search, or a host
 * named search.example, keeps its earlier "search".
 * @param {string} providerUrl
 * @returns {string}
 */
export function reverseGeocoderUrl(providerUrl) {
  return providerUrl.replace(/\/search(\/?)$/, "/reverse$1");
}

/**
 * Forward geocode: an address or place name to up to `limit` hits.
 * `viewbox` ([minLon, minLat, maxLon, maxLat]) biases the ranking; it never
 * restricts it (`bounded=0`). A refused request (not ok) answers []; a
 * network or parse failure rejects.
 * @param {string} providerUrl a Nominatim-compatible `/search` URL
 * @param {string} q
 * @param {{ viewbox?: [number, number, number, number], limit?: number }} [options]
 * @returns {Promise<GeocodeHit[]>}
 */
export async function forwardGeocode(
  providerUrl,
  q,
  { viewbox = undefined, limit = 6 } = {},
) {
  const params = new URLSearchParams({
    q,
    format: "json",
    limit: String(limit),
    addressdetails: "1",
  });
  if (viewbox) {
    params.set("viewbox", viewbox.join(","));
    params.set("bounded", "0"); // bias, not restrict
  }
  const resp = await fetch(`${providerUrl}?${params}`, {
    headers: { Accept: "application/json" },
  });
  if (!resp.ok) return [];
  /** @type {Array<{ lat: string, lon: string, display_name: string }>} */
  const results = await resp.json();
  // Each hit is its address alone. The raw OSM `type`/`class`
  // ('pedestrian', 'city') is an untranslated enum value (atelier#2905).
  return results.map((r) => ({
    value: `${r.lon},${r.lat}`,
    label: r.display_name,
    point: /** @type {[number, number]} */ ([
      parseFloat(r.lon),
      parseFloat(r.lat),
    ]),
  }));
}

/**
 * Reverse geocode: a point to its address, or null when the geocoder names
 * none or refuses. A network or parse failure rejects.
 * @param {string} providerUrl a Nominatim-compatible `/search` URL (the
 *   reverse endpoint is derived from it)
 * @param {number} lon
 * @param {number} lat
 * @returns {Promise<string | null>}
 */
export async function reverseGeocode(providerUrl, lon, lat) {
  const resp = await fetch(
    `${reverseGeocoderUrl(providerUrl)}?lon=${lon}&lat=${lat}&format=json`,
    {
      headers: { Accept: "application/json" },
    },
  );
  if (!resp.ok) return null;
  const result = await resp.json();
  return result?.display_name ? String(result.display_name) : null;
}
