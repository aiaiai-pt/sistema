<!--
  @component GeoSearch

  Bidirectional geocoding input powered by Nominatim (OpenStreetMap).
  Forward: type address → get coordinates.
  Reverse: set `coords` prop → shows resolved address.
  Consumes --combobox-* tokens from components.css.

  @example Forward geocoding
  <GeoSearch onlocation={(lon, lat) => console.log(lon, lat)} />

  @example Bidirectional (MapPicker sets coords on click → address shows)
  <GeoSearch
    bind:coords={pickedCoords}
    onlocation={(lon, lat) => { mapCenter = [lon, lat]; }}
  />

  @example With viewbox bias
  <GeoSearch
    viewbox={[-9.5, 38.5, -8.8, 39.0]}
    onlocation={(lon, lat) => console.log(lon, lat)}
  />
-->
<script>
  import Combobox from './Combobox.svelte';
  import { forwardGeocode, reverseGeocode } from './geocoder.js';

  let {
    /** @type {string | undefined} */
    label = undefined,
    /** @type {string} */
    placeholder = 'Search address or place...',
    /** @type {boolean} */
    disabled = false,
    /** @type {string | undefined} */
    error = undefined,
    /** @type {string | undefined} */
    help = undefined,
    /** @type {string} */
    size = 'md',
    /** @type {string} — Nominatim-compatible search endpoint. The default is
     *  DEFAULT_GEOCODER_URL written as a literal: the published .d.ts types a
     *  prop from its default's syntax, and a constant would make it
     *  `typeof` that constant (tests/geocoder-url-host-types.test.ts). */
    providerUrl = 'https://nominatim.openstreetmap.org/search',
    /** @type {[number, number, number, number] | undefined} — [minLon, minLat, maxLon, maxLat] bias */
    viewbox = undefined,
    /** @type {((lon: number, lat: number, item: { label: string, value: string }) => void) | undefined} */
    onlocation = undefined,
    /** @type {((displayName: string, info: { source: 'reverse', coords: [number, number] } | { source: 'pick' }) => void) | undefined}
     *  — fires with the resolved address label on BOTH paths: reverse geocode
     *  (map click / coords set; `info.coords` are the reversed [lon, lat]) and
     *  forward selection (`info.source === 'pick'`). Consumers feed address
     *  fields; `info` lets them tell a person's pick from a reverse geocode. */
    onresolved = undefined,
    /** @type {[number, number] | undefined} — set externally to reverse-geocode and show address */
    coords = $bindable(undefined),
    /** @type {string} */
    class: className = '',
    ...rest
  } = $props();

  /** @type {import('./Combobox.svelte').ComboboxItem[]} */
  let items = $state([]);
  let loading = $state(false);
  let value = $state('');
  let debounceTimer = 0;
  let lastReversed = '';

  // Reverse geocode when coords change (map click or initial load)
  $effect(() => {
    if (!coords) return;
    const key = `${coords[0]},${coords[1]}`;
    if (key === lastReversed) return;
    lastReversed = key;
    lookupAddress(coords[0], coords[1]);
  });

  // The calls themselves live in ./geocoder.js (shared with PlaceField):
  // the trailing-`/search` → `/reverse` rule and address-only labels.
  async function lookupAddress(lon, lat) {
    loading = true;
    try {
      const displayName = await reverseGeocode(providerUrl, lon, lat);
      if (displayName) {
        value = `${lon},${lat}`;
        items = [{ value: `${lon},${lat}`, label: displayName }];
        onresolved?.(displayName, { source: 'reverse', coords: [lon, lat] });
      }
    } catch {
      // Reverse geocoding failed — leave search bar as-is
    } finally {
      loading = false;
    }
  }

  /** Nominatim rate limit: 1 req/sec. Debounce at 400ms. */
  function handleSearch(query) {
    clearTimeout(debounceTimer);
    if (!query || query.length < 3) {
      items = [];
      return;
    }
    loading = true;
    debounceTimer = setTimeout(() => fetchResults(query), 400);
  }

  async function fetchResults(query) {
    try {
      const hits = await forwardGeocode(providerUrl, query, { viewbox, limit: 6 });
      items = hits.map(({ value, label }) => ({ value, label }));
    } catch {
      items = [];
    } finally {
      loading = false;
    }
  }

  function handleChange(val) {
    if (!val) return;
    const [lonStr, latStr] = val.split(',');
    const lon = parseFloat(lonStr);
    const lat = parseFloat(latStr);
    if (!Number.isNaN(lon) && !Number.isNaN(lat)) {
      const selectedItem = items.find((i) => i.value === val);
      if (selectedItem?.label) onresolved?.(selectedItem.label, { source: 'pick' });
      onlocation?.(lon, lat, selectedItem ?? { label: '', value: val });
    }
  }
</script>

<Combobox
  {label}
  {placeholder}
  {disabled}
  {error}
  {help}
  {size}
  {items}
  {loading}
  bind:value
  onsearch={handleSearch}
  onchange={handleChange}
  class={className}
  {...rest}
/>
