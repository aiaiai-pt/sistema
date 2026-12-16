<!--
  @component MapCluster

  Map with clustered markers, hover tooltips, and click-to-select.
  OpenLayers with built-in Cluster source and OL Overlay for tooltips.
  Styles cached via shared style factory for render performance.
  Consumes --map-* tokens from components.css.

  @example
  <MapCluster
    markers={[{ id: '1', lon: -9.14, lat: 38.74, label: 'HQ' }]}
    onclick={(marker) => goto(`/equipment/${marker.id}`)}
  />

  A marker with `pin` text is drawn as a labelled pin (a price, a time) from
  the --map-pin-* tokens; `active: true` uses the active pin style, and the
  marker whose popup is open is drawn active too.

  A click on a cluster zooms toward it. A cluster that zooming cannot split (a
  pile of markers at one place, or any cluster at max zoom) opens a chooser
  listing every member by `label` (else `id`); the pick opens its `popup`, or
  fires `onclick` without one. `pileLabel(count)` names the chooser.

  @example
  <MapCluster
    markers={[{ id: 'h1', lon: -9.14, lat: 38.71, label: 'Hotel Lis', pin: '€182', active: true }]}
    tileSource={{ type: 'osm', tone: 'muted' }}
    {popup}
  />
-->
<script module>
  let _mapClusterUid = 0;
</script>

<script>
  import { tick } from 'svelte';
  import MapPopup from './MapPopup.svelte';
  import { fromLonLat, transformExtent } from 'ol/proj.js';
  import { boundingExtent } from 'ol/extent.js';
  import { createTileLayer, createMapStyles, createOverlayLayers, clusterClickPlan, clusterFeatureStyle, clusterSpacing, clusterTooltipLabel, popupCenter, tileMaxZoom, watchTheme, renderMapError, labelZoomButtons } from './map-utils.js';

  let {
    /** @type {{ id: string, lon: number, lat: number, label?: string, pin?: string, active?: boolean, color?: string, [key: string]: any }[]}
     *  `pin`: text drawn as the marker (a price, a time). `active`: draw
     *  that pin in the active style (chosen, saved, current). `color`: a
     *  CSS colour (a token such as `var(--color-info)`) filling that plain
     *  marker's dot, e.g. its state's colour; unset → --map-marker-fill. */
    markers = [],
    /** @type {[number, number] | undefined} — initial center [lon, lat].
     *  Omit to auto-FIT the markers' extent (the right default for "show
     *  my data" maps; explicit center wins for dashboards pinned to a
     *  region). */
    center = undefined,
    /** @type {number} */
    zoom = 6,
    /** @type {number} — cluster distance in pixels. Floored at the largest
     *  bubble's diameter (2 x (--map-cluster-radius + 20)), so bubbles never
     *  overlap; see `clusterSpacing` in map-utils.js. */
    distance = 40,
    /** @type {import('./map-utils.js').TileSourceConfig} */
    tileSource = { type: 'osm' },
    /** @type {import('./map-utils.js').OverlayLayerDef[]} — ordered GeoJSON
     *  overlays rendered between the tiles and the cluster layer. Each
     *  entry: inline `data` or a `url` (e.g. the platform's
     *  `/{app}/public/layers/{id}/features`), optional flat or GeoStyler
     *  `style`. Unbounded — render as many as the consumer configures. */
    layers = [],
    /** @type {((marker: { id: string, lon: number, lat: number, label?: string }) => void) | undefined} */
    onclick = undefined,
    /** @type {import('svelte').Snippet<[any, () => void]> | undefined} —
     *  click-popup content. When provided, clicking a single marker (or a
     *  stacked pile) opens an anchored OL Overlay rendering this snippet with
     *  `(markerData, close)` — the "ficha resumo" intermediate step before the
     *  consumer's detail link — INSTEAD of firing `onclick`. Omit for the
     *  legacy click-to-navigate behaviour. Compose with the DS `MapPopup` for
     *  the card chrome (the original `let:popup` contract, now a snippet). */
    popup = undefined,
    /** @type {(count: number) => string} — names the chooser a pile of
     *  markers at one place opens (lists every member to pick from). */
    pileLabel = (count) => `${count} items here`,
    /** @type {(count: number) => string} — the hover tooltip of a cluster of
     *  several markers, in the host's language. */
    clusterLabel = (count) => `${count} items`,
    /** @type {string} — the pile chooser's close button, in the host's
     *  language (MapPopup `closeLabel`). A `popup` snippet composes its own
     *  MapPopup and names its close button there. */
    closeLabel = 'Close',
    /** @type {string | null} — CONTROLLED. The marker with this id is drawn
     *  in the active style, whether or not it has `pin` text; a cluster
     *  containing it is visibly distinguished. `null`/absent = no highlight. */
    highlightedId = null,
    /** @type {((marker: { id: string, lon: number, lat: number, label?: string } | null) => void) | undefined}
     *  — fires with the marker's data when the pointer enters an unclustered
     *  marker, `null` when it leaves. At most once per change. */
    onhover = undefined,
    /** @type {((view: { extent: [number, number, number, number], zoom: number }) => void) | undefined}
     *  — fires after the user finishes panning/zooming (`moveend`), and once
     *  after the initial fit. Extent in EPSG:4326 lon/lat degrees. */
    onviewchange = undefined,
    /** @type {string} — accessible name and tooltip of the map's zoom-in
     *  button (localize it) */
    zoomInLabel = 'Zoom in',
    /** @type {string} — accessible name and tooltip of the map's zoom-out
     *  button (localize it) */
    zoomOutLabel = 'Zoom out',
    /** @type {string} — the map's accessible name (localize it) */
    label = 'Map with clustered markers',
    /** @type {string} */
    height = '100%',
    /** @type {string} */
    class: className = '',
    ...rest
  } = $props();

  // OpenLayers names its zoom buttons only by their "+" / "–" glyph: give
  // them the host's words, and follow the labels when they change.
  $effect(() => {
    labelZoomButtons(_map, zoomInLabel, zoomOutLabel);
  });

  /** @type {HTMLElement | undefined} */
  let container = $state();
  /** @type {HTMLElement | undefined} — the popup overlay's element (Svelte
   *  renders the snippet into it; OL positions it). */
  let popupEl = $state();
  /** @type {any} — the marker data of the open popup, or null. */
  let selected = $state(null);
  /** @type {any[] | null} — the markers of the open pile chooser, or null. */
  let pile = $state(null);
  /** @type {number[] | undefined} — where the open pile sits (view projection). */
  let _pileCoords;
  const pileHeadingId = `map-cluster-pile-${_mapClusterUid++}`;
  /** @type {any} — popup OL Overlay ref, set at mount. */
  let _popupOverlay;
  /** @type {HTMLElement | undefined} — the hover tooltip, set at mount. */
  let _tooltipEl;
  /** @type {(() => void) | undefined} — removes the pointerleave listener. */
  let _removePointerLeave;

  function hideTooltip() {
    if (_tooltipEl) _tooltipEl.style.display = 'none';
  }

  function closePopup() {
    selected = null;
    pile = null;
    _popupOverlay?.setPosition(undefined);
  }

  /**
   * Anchor the overlay at `coords` and fly TO it: animate the view so the
   * marker and its anchored card are centred together — a clear "the map
   * moved to what I tapped" gesture. Measured after the content renders, so
   * a tall card is not cut off at the top of a short map.
   * @param {number[]} coords
   */
  function showOverlayAt(coords) {
    _popupOverlay?.setPosition(coords);
    void tick().then(() => {
      const view = _map?.getView();
      const height = _map?.getSize()?.[1] ?? 0;
      if (!view) return;
      view.animate({
        center: popupCenter(coords, popupEl?.offsetHeight ?? 0, height, view.getResolution() ?? 0),
        duration: 400,
      });
    });
  }

  // `popup` opens the anchored ficha-resumo overlay; otherwise `onclick`
  // navigates (legacy). A single marker, or the member picked from a pile,
  // "selects".
  /** @param {any} data @param {number[] | undefined} coords */
  function selectMarker(data, coords) {
    if (!data) return;
    pile = null;
    if (popup) {
      selected = data;
      // The pointer is still on the pin: its hover tooltip would stay up
      // under the popup.
      hideTooltip();
      if (coords) showOverlayAt(coords);
    } else {
      _popupOverlay?.setPosition(undefined);
      onclick?.(data);
    }
  }

  /** Open the chooser for a pile zooming cannot split.
   *  @param {any[]} markers @param {number[] | undefined} coords */
  function openPile(markers, coords) {
    // The pointer is still on the pile: its "N items" tooltip would sit
    // under the chooser.
    hideTooltip();
    selected = null;
    pile = markers;
    _pileCoords = coords;
    if (coords) showOverlayAt(coords);
    void tick().then(() => {
      /** @type {HTMLElement | null | undefined} */
      const first = popupEl?.querySelector('.map-cluster-pile-item');
      first?.focus({ preventScroll: true });
    });
  }

  // Hoisted references for reactive effects
  /** @type {import('ol/Map.js').default | undefined} */
  let _map = $state();
  /** @type {any} — VectorSource */
  let _vectorSource = $state();
  /** @type {any} — Cluster source */
  let _clusterSource = $state();
  /** @type {any} — Cluster vector layer */
  let _clusterLayer = $state();

  // The marker whose popup is open, or the externally highlighted one, is
  // drawn active: restyle when either changes.
  $effect(() => {
    void selected;
    void highlightedId;
    _clusterLayer?.changed();
  });
  /** @type {any} — shared style factory (set at mount, consumed by the
   *  overlay owner effect) */
  let _styles = $state();
  /** @type {any} — Feature constructor */
  let _Feature;
  /** @type {any} — Point constructor */
  let _Point;

  // The `layers` overlays have ONE owner: this effect (same contract as
  // MapPicker's boundary). Consumers typically RESOLVE overlay defs
  // asynchronously (layer codes → url defs, after a fetch), so a
  // mount-time-only build silently drops them — the overlays must track
  // `layers` for as long as the map lives. The sequence counter drops
  // stale async builds when the defs change mid-flight.
  /** @type {any[]} */
  let _overlayLayers = [];
  let _overlaySeq = 0;
  $effect(() => {
    const defs = layers;
    const map = _map;
    const styles = _styles;
    if (!map || !styles) return;
    const seq = ++_overlaySeq;
    void (async () => {
      const built = defs?.length ? await createOverlayLayers(defs, styles) : [];
      if (seq !== _overlaySeq || _map !== map) return;
      for (const l of _overlayLayers) map.removeLayer(l);
      _overlayLayers = built;
      // Between the tiles (index 0) and the cluster layer — overlays never
      // cover the markers.
      built.forEach((l, i) => map.getLayers().insertAt(1 + i, l));
    })();
  });

  // Reactive: animate when the CALLER's center/zoom props change. Guarded
  // against the mount-time run — with no explicit `center` the view was
  // initialised to the markers' extent/mean, and animating to the prop
  // default ([0,0], null island) shoved every marker off-screen.
  let _lastCenterKey = $state("");
  $effect(() => {
    const key = center ? `${center[0]},${center[1]},${zoom}` : "";
    if (!_map || !center) return;
    if (key === _lastCenterKey) return;
    const first = _lastCenterKey === "";
    _lastCenterKey = key;
    if (first) return; // initial view already honours the props
    const view = _map.getView();
    if (!view) return;
    view.animate({ center: fromLonLat(center), zoom, duration: 300 });
  });

  // Reactive: update markers when props change
  $effect(() => {
    if (!_vectorSource || !_Feature || !_Point) return;
    const features = markers.map(m => {
      const f = new _Feature({ geometry: new _Point(fromLonLat([m.lon, m.lat])) });
      f.set('markerData', m);
      return f;
    });
    _vectorSource.clear();
    _vectorSource.addFeatures(features);
    _clusterSource?.refresh();
  });

  $effect(() => {
    if (!container) return;

    let disposed = false;
    /** @type {import('ol/Map.js').default | undefined} */
    let map;
    /** @type {(() => void) | undefined} */
    let disposeTheme;

    (async () => { try {
      const [
        { default: OlMap },
        { default: View },
        { default: VectorLayer },
        { default: VectorSource },
        { default: Cluster },
        { default: Feature },
        { default: Point },
        { default: Overlay },
      ] = await Promise.all([
        import('ol/Map.js'),
        import('ol/View.js'),
        import('ol/layer/Vector.js'),
        import('ol/source/Vector.js'),
        import('ol/source/Cluster.js'),
        import('ol/Feature.js'),
        import('ol/geom/Point.js'),
        import('ol/Overlay.js'),
      ]);

      if (disposed) return;

      const [tileLayer, styles] = await Promise.all([
        createTileLayer(tileSource),
        createMapStyles(container),
      ]);
      if (disposed) return;

      const features = markers.map(m => {
        const f = new Feature({ geometry: new Point(fromLonLat([m.lon, m.lat])) });
        f.set('markerData', m);
        return f;
      });

      const vectorSource = new VectorSource({ features });
      const clusterSource = new Cluster({
        ...clusterSpacing(distance, styles.clusterMaxRadius()),
        source: vectorSource,
      });

      // Store refs for reactive effects
      _vectorSource = vectorSource;
      _clusterSource = clusterSource;
      _styles = styles;
      _Feature = Feature;
      _Point = Point;

      const clusterLayer = new VectorLayer({
        source: clusterSource,
        style: (feature) => clusterFeatureStyle(feature, styles, selected?.id, highlightedId),
      });
      _clusterLayer = clusterLayer;

      // Tooltip overlay
      const tooltipEl = document.createElement('div');
      tooltipEl.style.cssText = `
        background: var(--map-popup-bg, #fff);
        border: var(--map-popup-border, 1px solid #ddd);
        border-radius: var(--map-popup-radius, 4px);
        padding: var(--map-popup-padding, 8px);
        box-shadow: var(--map-popup-shadow, 0 2px 8px rgba(0,0,0,0.15));
        font-family: var(--type-body-sm-font, sans-serif);
        font-size: var(--type-body-sm-size, 13px);
        color: var(--color-text, #2c2825);
        pointer-events: none;
        white-space: nowrap;
      `;
      tooltipEl.style.display = 'none';
      container.appendChild(tooltipEl);
      _tooltipEl = tooltipEl;

      const tooltipOverlay = new Overlay({
        element: tooltipEl,
        positioning: 'bottom-center',
        offset: [0, -12],
        // The hover tooltip anchors AT the feature — OL's default
        // stopEvent:true puts it in the event-stopping overlay pane, so the
        // very click the tooltip invites lands on the overlay container and
        // dies (the element's own pointer-events:none can't help; the
        // CONTAINER captures). Informational overlay → never stop events.
        stopEvent: false,
      });

      // Click-popup overlay (the "ficha resumo", or a pile's chooser): anchored
      // above the marker. `stopEvent: true` (OL default) keeps it in the
      // interactive overlay pane so the links/buttons inside are clickable.
      // Its element is the Svelte-rendered `popupEl`; Svelte owns the content,
      // OL owns the position. Only created when the map is clickable.
      const overlays = [tooltipOverlay];
      if (popupEl) {
        _popupOverlay = new Overlay({
          element: popupEl,
          positioning: 'bottom-center',
          offset: [0, -18],
          stopEvent: true,
        });
        overlays.push(_popupOverlay);
      }

      const viewCenter = center
        ? fromLonLat(center)
        : markers.length > 0
          ? fromLonLat([
              markers.reduce((s, m) => s + m.lon, 0) / markers.length,
              markers.reduce((s, m) => s + m.lat, 0) / markers.length,
            ])
          : fromLonLat([0, 0]);

      map = new OlMap({
        target: container,
        // The `layers` overlays are NOT built here — the reactive owner
        // effect above inserts them between the tiles and the cluster layer.
        layers: [tileLayer, clusterLayer],
        overlays,
        view: new View({
          center: viewCenter,
          zoom,
          // Never past what the tiles serve: deeper, the base map is a flat
          // colour (a pile's click and the +/scroll zoom stop here too).
          maxZoom: tileMaxZoom(tileLayer),
        }),
      });
      _map = map;
      // No explicit center → fit the markers' extent so every cluster is on
      // screen regardless of how the data spreads (mean-centre alone leaves
      // distant clouds outside the default zoom).
      if (!center && markers.length > 1) {
        const coords = markers.map((m) => fromLonLat([m.lon, m.lat]));
        const ext = boundingExtent(coords);
        map.getView().fit(ext, { padding: [48, 48, 48, 48], maxZoom: 15 });
      }

      /** Whether `feature` is the open popup's marker, or a pile holding it. */
      const showsOpenPopup = (feature) => {
        if (!popup || !selected) return false;
        const clustered = feature.get('features');
        return !!clustered?.some((f) => f.get('markerData')?.id === selected.id);
      };

      // Hover: show tooltip + fire onhover for single (unclustered) markers.
      /** @type {string | null} — id of the last-hovered single marker, for
       *  dedup (fire onhover at most once per change). */
      let _lastHoveredId = null;
      // OpenLayers reports pointermove only over the map. A pointer that
      // leaves the map straight from a marker sends no further move, so the
      // leave is reported here: the tooltip goes and onhover fires with null.
      const onPointerLeave = () => {
        tooltipEl.style.display = 'none';
        if (container) container.style.cursor = '';
        if (_lastHoveredId !== null) {
          _lastHoveredId = null;
          onhover?.(null);
        }
      };
      container.addEventListener('pointerleave', onPointerLeave);
      _removePointerLeave = () => container?.removeEventListener('pointerleave', onPointerLeave);
      map.on('pointermove', (evt) => {
        const feature = map?.forEachFeatureAtPixel(evt.pixel, f => f);
        if (!feature) {
          tooltipEl.style.display = 'none';
          if (container) container.style.cursor = '';
          if (_lastHoveredId !== null) {
            _lastHoveredId = null;
            onhover?.(null);
          }
          return;
        }

        if (container) container.style.cursor = 'pointer';

        // Fire onhover for single (unclustered) markers only.
        const clustered = feature.get('features');
        if (clustered?.length === 1) {
          const data = clustered[0].get('markerData');
          const id = data?.id ?? null;
          if (id !== _lastHoveredId) {
            _lastHoveredId = id;
            onhover?.(data);
          }
        } else if (_lastHoveredId !== null) {
          // Left a single marker for a cluster or non-marker feature.
          _lastHoveredId = null;
          onhover?.(null);
        }

        // The marker whose popup is open (or the pile it sits in) already
        // shows its card: a tooltip there would sit under the popup
        // (atelier#2905).
        const label = showsOpenPopup(feature) ? null : clusterTooltipLabel(feature, clusterLabel);
        if (label == null) {
          tooltipEl.style.display = 'none';
          return;
        }
        tooltipEl.textContent = label;
        tooltipEl.style.display = 'block';
        // Cluster features carry a Point geometry; raw overlay (file/WFS)
        // features can be polygons/lines, so anchor those at the pointer.
        const coords = feature.get('features') === undefined
          ? evt.coordinate
          : feature.getGeometry()?.getCoordinates();
        tooltipOverlay.setPosition(coords);
      });

      // Click handler
      if (onclick || popup) {
        map.on('click', (evt) => {
          const feature = map?.forEachFeatureAtPixel(evt.pixel, f => f);
          // Clicking empty map dismisses an open popup (no-op without one).
          if (!feature) { closePopup(); return; }

          const clustered = feature.get('features');
          if (clustered?.length === 1) {
            selectMarker(
              clustered[0].get('markerData'),
              (/** @type {any} */ (feature.getGeometry()))?.getCoordinates(),
            );
          } else if (clustered?.length > 1) {
            // A cluster zooms in toward its members so the person picks one.
            // A pile zooming cannot split (markers at one place — stacked
            // reports, assets in one room — or any cluster at max zoom) opens
            // a chooser listing EVERY member instead: never a zoom loop, never
            // "member 0" with the rest unreachable (clusterClickPlan).
            const view = map?.getView();
            const currentZoom = view?.getZoom() ?? zoom;
            const maxZoom = view?.getMaxZoom?.() ?? 19;
            const coords = clustered.map((f) => f.getGeometry()?.getCoordinates()).filter(Boolean);
            const plan = clusterClickPlan(coords, currentZoom, maxZoom);
            if (plan.kind === 'choose') {
              openPile(
                clustered.map((f) => f.get('markerData')).filter(Boolean),
                (/** @type {any} */ (feature.getGeometry()))?.getCoordinates(),
              );
              return;
            }
            view?.animate({
              center: feature.getGeometry()?.getCoordinates(),
              zoom: plan.zoom,
              duration: 300,
            });
          }
        });
      }

      // View change: fire onviewchange after pan/zoom and after the initial fit.
      // Guard: a `markers` prop update may cause a re-fit that fires moveend;
      // the host might update `markers` in response (e.g. filtering to the
      // visible extent), which must NOT cause another moveend fire — the event
      // fires only for user-initiated view changes and the initial fit.
      let _viewchangeReady = false;
      if (onviewchange) {
        const fireViewChange = () => {
          const view = map?.getView();
          if (!view) return;
          const extent3857 = view.calculateExtent(map?.getSize());
          const extent = transformExtent(extent3857, 'EPSG:3857', 'EPSG:4326');
          onviewchange({ extent: /** @type {[number,number,number,number]} */ (extent), zoom: view.getZoom() ?? 0 });
        };
        map.on('moveend', () => {
          if (_viewchangeReady) fireViewChange();
        });
        // Fire once after the initial fit / view setup, then enable for user moves.
        // Use requestAnimationFrame so the view has settled (fit is synchronous but
        // the map may not have rendered yet).
        requestAnimationFrame(() => {
          if (disposed) return;
          fireViewChange();
          _viewchangeReady = true;
        });
      }

      // A theme can change --map-cluster-radius: re-space the clusters for
      // the new bubble size.
      const respace = () => {
        const spacing = clusterSpacing(distance, styles.clusterMaxRadius());
        clusterSource.setDistance(spacing.distance);
        clusterSource.setMinDistance(spacing.minDistance);
      };
      disposeTheme = watchTheme(() => {
        styles.refresh();
        respace();
        clusterSource.changed();
      });
      // Pins are drawn on canvas with the token font. If the web font was
      // still loading, redraw them once it is ready.
      document.fonts?.ready.then(() => {
        if (disposed) return;
        styles.refresh();
        clusterSource.changed();
      });
    } catch (err) { renderMapError(container, 'MapCluster', /** @type {Error} */ (err)); } })();

    // Escape closes an open popup (keyboard dismissal).
    const onKeydown = (/** @type {KeyboardEvent} */ e) => {
      if (e.key === 'Escape') closePopup();
    };
    if (typeof window !== 'undefined') window.addEventListener('keydown', onKeydown);

    return () => {
      disposed = true;
      disposeTheme?.();
      if (typeof window !== 'undefined') window.removeEventListener('keydown', onKeydown);
      _removePointerLeave?.();
      map?.setTarget(undefined);
    };
  });
</script>

<div data-ds="map-cluster"
  bind:this={container}
  class="map-cluster {className}"
  style:height
  role="application"
  aria-label={label}
  {...rest}
></div>

<!-- Popup overlay element. Always in the DOM on a clickable map (OL moves it
     into the overlay pane + positions it); Svelte owns its content: a pile's
     chooser, or the `popup` snippet with the selected marker + a `close`
     callback (the original `let:popup` contract). -->
{#if popup || onclick}
  <div data-ds="map-cluster" bind:this={popupEl} class="map-cluster-popup">
    {#if pile}
      <MapPopup visible onclose={closePopup} {closeLabel} class="map-cluster-pile">
        <p id={pileHeadingId} class="map-cluster-pile-heading">{pileLabel(pile.length)}</p>
        <ul class="map-cluster-pile-list" aria-labelledby={pileHeadingId}>
          {#each pile as marker}
            <li>
              <button
                type="button"
                class="map-cluster-pile-item"
                onclick={() => selectMarker(marker, _pileCoords)}
              >{marker.label ?? marker.id}</button>
            </li>
          {/each}
        </ul>
      </MapPopup>
    {:else if selected && popup}
      {@render popup(selected, closePopup)}
    {/if}
  </div>
{/if}

<style>
  /* OpenLayers' zoom buttons: at least a 24×24 target (WCAG 2.5.8), the
     glyph centred. */
  .map-cluster :global(.ol-zoom button) {
    display: flex;
    align-items: center;
    justify-content: center;
    width: var(--map-control-size);
    height: var(--map-control-size);
  }

  .map-cluster {
    width: 100%;
    border: var(--map-border);
    border-radius: var(--map-radius);
    overflow: hidden;
    position: relative;
  }

  .map-cluster :global(.ol-viewport) {
    border-radius: inherit;
  }

  /* tileSource.tone 'muted': the tile layer has its own canvas (see
     tileLayerClass), so only the basemap is filtered. */
  .map-cluster :global(.map-tiles-muted) {
    filter: var(--map-tiles-muted-filter);
  }

  /* Overlay element wrapper — OL owns its position (inline transform); this
     just lifts it above the map controls. The card chrome is the consumer's
     MapPopup. */
  .map-cluster-popup {
    z-index: 2;
  }

  /* A pile's chooser: a heading, then one row per member (--list-item-*). */
  .map-cluster-pile-heading {
    margin: 0 0 var(--space-xs);
    padding-right: var(--icon-size-md);
    font-family: var(--type-label-font);
    font-size: var(--type-label-size);
    font-weight: var(--type-label-weight);
    color: var(--color-text-secondary);
  }

  .map-cluster-pile-list {
    list-style: none;
    margin: 0;
    padding: 0;
    max-height: var(--map-pile-list-max-height);
    overflow-y: auto;
  }

  .map-cluster-pile-item {
    all: unset;
    box-sizing: border-box;
    display: block;
    width: 100%;
    padding: var(--space-xs) var(--list-item-padding-x);
    border-radius: var(--radius-sm);
    color: var(--color-text);
    cursor: pointer;
    transition: background var(--list-item-transition);
  }

  .map-cluster-pile-item:hover {
    background: var(--list-item-bg-hover);
  }

  .map-cluster-pile-item:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: calc(-1 * var(--focus-ring-offset));
  }
</style>
