<!--
  @component PlaceField

  One "Place" field over three values: a known place (`place`, an id), a new
  place's point (`point`, [lon, lat]) and the address as the person said it
  (`address`). atelier#2905 D41 #3.

  One input searches two groups: the known places (`searchPlaces`, from 2
  characters) and the geocoder's addresses (`geocoderUrl`, from 3 characters,
  400 ms after the list's own debounce). The two never wait on each other, and
  a failed places search shows a note in its group while addresses and the
  map keep working. A point map under the input takes a pin.

  The write rule: at most one of `place` and `point` is set. Picking a known
  place clears `point`; picking an address or dropping a pin clears `place`.
  `address` is the person's own words: only their typing writes it, never a
  pick, a pin or a geocode. The typed text stays in the input across picks.
  A line under the input names the current choice, with a Clear button.

  Controlled: `value` is the current triple; every change arrives through
  `onchange(next, cause)`, cause one of "place" | "address-hit" | "pin" |
  "clear" | "type". Consumes --combobox-*, --map-* and --input-* tokens.

  @example
  <PlaceField
    label="Place"
    placesGroupLabel="Places"
    {value}
    searchPlaces={(q) => searchNear(q)}
    geocoderUrl="/bff/geocoder/search"
    onchange={(next) => (value = next)}
  />
-->
<script module>
  let _placeFieldUid = 0;

  /** @type {Required<PlaceFieldLabels>} */
  const DEFAULT_LABELS = {
    placeholder: 'Address or place, as the person said it',
    addressesGroupLabel: 'Addresses',
    placesUnavailableLabel: 'Places could not be searched. Addresses and the map still work.',
    chosenPlaceLabel: (name) => `Place: ${name}`,
    chosenAddressLabel: (label) => `New place at ${label}`,
    chosenPinLabel: 'New place at the pin',
    clearChoiceLabel: 'Clear',
  };

  /** @type {PlaceFieldValue} */
  const EMPTY = { place: null, point: null, address: null };
</script>

<script>
  /**
   * @typedef {[number, number]} LonLat
   * @typedef {{ value: string, label: string, description?: string, point?: LonLat }} PlaceOption
   * @typedef {{ place: string | null, point: LonLat | null, address: string | null }} PlaceFieldValue
   * @typedef {'place' | 'address-hit' | 'pin' | 'clear' | 'type'} PlaceFieldCause
   * @typedef {{
   *   placeholder?: string,
   *   addressesGroupLabel?: string,
   *   placesUnavailableLabel?: string,
   *   chosenPlaceLabel?: (name: string) => string,
   *   chosenAddressLabel?: (label: string) => string,
   *   chosenPinLabel?: string,
   *   clearChoiceLabel?: string,
   * }} PlaceFieldLabels
   */

  import { untrack } from 'svelte';
  import Button from './Button.svelte';
  import Combobox from './Combobox.svelte';
  import MapPicker from './MapPicker.svelte';
  import { forwardGeocode } from './geocoder.js';
  import { boundaryToRings, pointInRings } from './map-utils.js';

  let {
    /** @type {string} — the field's label ("Place") */
    label,
    /** @type {string | undefined} — the field's one help line */
    help = undefined,
    /** @type {string | undefined} */
    error = undefined,
    /** @type {boolean} */
    disabled = false,
    /** @type {PlaceFieldValue} — controlled; see `onchange` */
    value = EMPTY,
    /** @type {string | undefined} — the stored place's label (an edit form),
     *  for the choice line; the id shows when absent */
    placeLabel = undefined,
    /** @type {string} — the known places' group heading (the place type's
     *  own name) */
    placesGroupLabel = 'Places',
    /** @type {((query: string) => Promise<PlaceOption[]>) | undefined} —
     *  the known places for a query (2+ characters). A rejection shows
     *  `placesUnavailableLabel` in the group; an empty answer, no group. An
     *  option's `point` lets the map show a picked place. Unset: no places
     *  group. */
    searchPlaces = undefined,
    /** @type {string} — a Nominatim-compatible `/search` URL. The default is
     *  DEFAULT_GEOCODER_URL written as a literal, so the published prop type
     *  is `string` (see GeoSearch's `providerUrl`). */
    geocoderUrl = 'https://nominatim.openstreetmap.org/search',
    /** @type {[number, number, number, number] | undefined} — address
     *  search bias [minLon, minLat, maxLon, maxLat] (never a restriction) */
    geocoderViewbox = undefined,
    /** @type {LonLat | undefined} — where the map opens */
    center = undefined,
    /** @type {number} */
    zoom = 12,
    /** @type {any} — forwarded to MapPicker */
    boundary = undefined,
    /** @type {any[]} — forwarded to MapPicker */
    layers = [],
    /** @type {((outside: boolean, coords: LonLat) => void) | undefined} —
     *  fired for a pin (by MapPicker) and for a picked place or address with
     *  a point, when a `boundary` is set */
    onoutofbounds = undefined,
    /** @type {PlaceFieldLabels} — the field's strings; each defaults to
     *  English */
    labels = {},
    /** @type {string} — shown while both searches are pending */
    searchingLabel = 'Searching…',
    /** @type {string} — shown when neither group has anything */
    noResultsLabel = 'No results found',
    /** @type {(next: PlaceFieldValue, cause: PlaceFieldCause) => void} */
    onchange,
    /** @type {string} */
    class: className = '',
    ...rest
  } = $props();

  const uid = `place-field-${_placeFieldUid++}`;
  const choiceId = `${uid}-choice`;

  const L = $derived({ ...DEFAULT_LABELS, ...labels });
  const current = $derived(value ?? EMPTY);

  // ── The input: the person's own words ──
  let query = $state(untrack(() => value?.address ?? ''));
  // An outside change to `address` (a form reset, a stored record) shows in
  // the input. Typing round-trips equal and is skipped.
  $effect(() => {
    const address = current.address ?? null;
    untrack(() => {
      if (address !== (query === '' ? null : query)) query = address ?? '';
    });
  });

  /** The input's text as the address: an empty text is no address. */
  function typedAddress() {
    return query === '' ? null : query;
  }

  // ── The current choice, as the person made it here ──
  /** @type {{ kind: 'place', id: string, label: string, point: LonLat | null }
   *   | { kind: 'address', label: string, point: LonLat }
   *   | null} */
  let chosen = $state(null);
  let selectedKey = $state('');

  /** @param {LonLat | null | undefined} a @param {LonLat | null | undefined} b */
  function samePoint(a, b) {
    return !!a && !!b && a[0] === b[0] && a[1] === b[1];
  }

  const choiceText = $derived.by(() => {
    if (current.place) {
      const name =
        (chosen?.kind === 'place' && chosen.id === current.place ? chosen.label : undefined) ??
        placeLabel ??
        current.place;
      return L.chosenPlaceLabel(name);
    }
    if (current.point) {
      if (chosen?.kind === 'address' && samePoint(chosen.point, current.point)) {
        return L.chosenAddressLabel(chosen.label);
      }
      return L.chosenPinLabel;
    }
    return '';
  });

  // The map shows the picked place's own point (its `point` stays null), else
  // the new place's point.
  const mapValue = $derived.by(() => {
    if (current.place) {
      return chosen?.kind === 'place' && chosen.id === current.place && chosen.point
        ? chosen.point
        : undefined;
    }
    return current.point ?? undefined;
  });

  /**
   * Every change leaves through here, so the rule holds at the emitted value:
   * at most one of `place` and `point`.
   * @param {PlaceFieldValue} next
   * @param {PlaceFieldCause} cause
   */
  function emit(next, cause) {
    // FALLBACK (owner may revise): a value that arrives with BOTH set (a
    // record saved before the Place field) is emitted with the place only.
    // The choice line and the map already show the place.
    const out = next.place && next.point ? { ...next, point: null } : next;
    onchange?.(out, cause);
  }

  /** @param {LonLat | null | undefined} point */
  function reportBounds(point) {
    if (!point || !onoutofbounds) return;
    const rings = boundaryToRings(boundary);
    if (rings.length) onoutofbounds(!pointInRings(point, rings), point);
  }

  // ── The two groups ──
  /** @type {PlaceOption[]} */
  let places = $state([]);
  let placesFailed = $state(false);
  let placesPending = $state(false);
  let placesGen = 0;
  /** @type {import('./geocoder.js').GeocodeHit[]} */
  let addresses = $state([]);
  let addressesPending = $state(false);
  let addressesGen = 0;
  let geocodeTimer = 0;

  const PLACE_KEY = 'place:';
  const ADDRESS_KEY = 'address:';

  const items = $derived([
    ...places.map((option) => ({
      value: `${PLACE_KEY}${option.value}`,
      label: option.label,
      ...(option.description ? { description: option.description } : {}),
      group: placesGroupLabel,
    })),
    ...addresses.map((hit) => ({
      value: `${ADDRESS_KEY}${hit.value}`,
      label: hit.label,
      group: L.addressesGroupLabel,
    })),
  ]);

  const groupNotes = $derived(
    placesFailed ? { [placesGroupLabel]: L.placesUnavailableLabel } : undefined,
  );
  const loading = $derived(
    (placesPending || addressesPending) && items.length === 0 && !placesFailed,
  );

  /** Typing: the text is the address at once; short text drops results that
   *  no longer apply. */
  /** @param {Event} event */
  function handleTyped(event) {
    const el = /** @type {HTMLElement} */ (event.target);
    if (!(el instanceof HTMLInputElement) || el.getAttribute('role') !== 'combobox') return;
    const text = el.value;
    if (text.length < 2 || !searchPlaces) {
      placesGen++;
      places = [];
      placesFailed = false;
      placesPending = false;
    } else {
      placesPending = true;
    }
    if (text.length < 3) {
      addressesGen++;
      clearTimeout(geocodeTimer);
      addresses = [];
      addressesPending = false;
    } else {
      addressesPending = true;
    }
    emit(
      { place: current.place, point: current.point, address: text === '' ? null : text },
      'type',
    );
  }

  /** The list's debounced search (300 ms after typing stops). */
  /** @param {string} q */
  function handleSearch(q) {
    if (searchPlaces && q.length >= 2) runPlaces(q);
    clearTimeout(geocodeTimer);
    if (q.length >= 3) {
      // Nominatim's rate rule: 1 request per second. GeoSearch's 400 ms.
      geocodeTimer = /** @type {any} */ (setTimeout(() => runAddresses(q), 400));
    }
  }

  /** @param {string} q */
  async function runPlaces(q) {
    if (!searchPlaces) return;
    const gen = ++placesGen;
    placesPending = true;
    try {
      const found = await searchPlaces(q);
      if (gen !== placesGen) return;
      places = Array.isArray(found) ? found : [];
      placesFailed = false;
    } catch {
      if (gen !== placesGen) return;
      places = [];
      placesFailed = true;
    } finally {
      if (gen === placesGen) placesPending = false;
    }
  }

  /** @param {string} q */
  async function runAddresses(q) {
    const gen = ++addressesGen;
    addressesPending = true;
    try {
      const hits = await forwardGeocode(geocoderUrl, q, { viewbox: geocoderViewbox, limit: 6 });
      if (gen === addressesGen) addresses = hits;
    } catch {
      if (gen === addressesGen) addresses = [];
    } finally {
      if (gen === addressesGen) addressesPending = false;
    }
  }

  $effect(() => () => clearTimeout(geocodeTimer));

  // ── Choices ──
  /** @param {string} key */
  function handlePick(key) {
    if (key.startsWith(PLACE_KEY)) {
      const id = key.slice(PLACE_KEY.length);
      const option = places.find((p) => p.value === id);
      if (!option) return;
      const point = Array.isArray(option.point) ? option.point : null;
      chosen = { kind: 'place', id, label: option.label, point };
      selectedKey = key;
      emit({ place: id, point: null, address: typedAddress() }, 'place');
      reportBounds(point);
    } else if (key.startsWith(ADDRESS_KEY)) {
      const hitValue = key.slice(ADDRESS_KEY.length);
      const hit = addresses.find((h) => h.value === hitValue);
      if (!hit) return;
      chosen = { kind: 'address', label: hit.label, point: hit.point };
      selectedKey = key;
      emit({ place: null, point: hit.point, address: typedAddress() }, 'address-hit');
      reportBounds(hit.point);
    }
  }

  /** A click on the map. MapPicker itself reports the boundary. */
  /** @param {LonLat} coords */
  function handlePin(coords) {
    chosen = null;
    selectedKey = '';
    emit({ place: null, point: [coords[0], coords[1]], address: current.address ?? null }, 'pin');
  }

  function clearChoice() {
    chosen = null;
    selectedKey = '';
    emit({ place: null, point: null, address: current.address ?? null }, 'clear');
  }
</script>

<div class="place-field {className}" {...rest}>
  <!-- The input's own `input` events bubble here: typing is the only writer
       of `address`. The choice line sits under the input, in the same block. -->
  <div class="place-field-input" oninput={handleTyped}>
    <Combobox
      {label}
      {help}
      {error}
      {disabled}
      {items}
      {loading}
      {groupNotes}
      {searchingLabel}
      {noResultsLabel}
      placeholder={L.placeholder}
      freeText
      bind:query
      value={selectedKey}
      describedby={choiceId}
      onsearch={handleSearch}
      onchange={handlePick}
    />

    <!-- The choice line. The status region stays in the document while
         empty, so the first choice is announced too. -->
    <div class="place-field-choice" class:place-field-choice-shown={!!choiceText}>
      <span id={choiceId} class="place-field-choice-text" role="status">{choiceText}</span>
      {#if choiceText}
        <Button variant="ghost" size="sm" {disabled} onclick={clearChoice}>{L.clearChoiceLabel}</Button>
      {/if}
    </div>
  </div>

  <MapPicker
    mode="point"
    search={false}
    height="var(--map-field-height)"
    value={mapValue}
    {center}
    {zoom}
    {boundary}
    {layers}
    {onoutofbounds}
    {disabled}
    onchange={handlePin}
  />
</div>

<style>
  .place-field {
    display: flex;
    flex-direction: column;
    gap: var(--input-label-gap);
    width: 100%;
  }

  .place-field-choice {
    display: flex;
    align-items: center;
    gap: var(--space-xs);
    flex-wrap: wrap;
  }

  .place-field-choice-shown {
    margin-top: var(--input-label-gap);
  }

  .place-field-choice-text {
    font-family: var(--input-help-font);
    font-size: var(--input-help-size);
    color: var(--color-text);
  }
</style>
