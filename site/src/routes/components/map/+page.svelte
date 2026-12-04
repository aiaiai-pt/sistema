<script lang="ts">
	import PageHeader from '$lib/components/PageHeader.svelte';
	import TokenRef from '$lib/components/TokenRef.svelte';
	import MapDisplay from '$ui/MapDisplay.svelte';
	import MapPicker from '$ui/MapPicker.svelte';
	import MapCluster from '$ui/MapCluster.svelte';
	import MapHeatmap from '$ui/MapHeatmap.svelte';
	import MapPopup from '$ui/MapPopup.svelte';
	import PlaceField from '$ui/PlaceField.svelte';
	import 'ol/ol.css';

	let pickedPoint = $state<[number, number] | undefined>(undefined);

	// PlaceField (atelier#2905 D41 #3): one field over a known place, a new
	// place's point and the address as the person said it.
	type LonLat = [number, number];
	type PlaceValue = { place: string | null; point: LonLat | null; address: string | null };
	const knownPlaces: { value: string; label: string; point: LonLat }[] = [
		{ value: 'loc-1', label: 'Escola Básica Luís de Camões', point: [-9.139, 38.722] },
		{ value: 'loc-2', label: 'Centro de Saúde Alameda', point: [-9.15, 38.737] },
		{ value: 'loc-3', label: 'Biblioteca Municipal', point: [-9.133, 38.713] },
		{ value: 'loc-4', label: 'Mercado Municipal', point: [-9.16, 38.728] },
	];
	// A host's place search (the admin's is the estate search, nearest the
	// pin first). Here: a filter over four places.
	const searchKnownPlaces = async (query: string) => {
		const needle = query.toLowerCase();
		return knownPlaces.filter((place) => place.label.toLowerCase().includes(needle));
	};
	const placesDown = async (): Promise<never> => {
		throw new Error('place search unavailable');
	};
	const lisbonViewbox: [number, number, number, number] = [-9.23, 38.69, -9.09, 38.8];
	let placeValue = $state<PlaceValue>({ place: null, point: null, address: null });
	let placeCause = $state('');
	let degradedValue = $state<PlaceValue>({ place: null, point: null, address: null });
	// MapDisplay `geometry` (atelier#2838): any GeoJSON geometry, drawn in
	// full. A stored location may be a GeometryCollection wrapping a Point.
	const displayGeometries = [
		{
			label: 'GEOMETRYCOLLECTION [POINT]',
			geometry: { type: 'GeometryCollection', geometries: [{ type: 'Point', coordinates: [-9.139, 38.722] }] },
		},
		{
			label: 'MULTIPOLYGON',
			geometry: {
				type: 'MultiPolygon',
				coordinates: [
					[[[-9.152, 38.724], [-9.146, 38.724], [-9.146, 38.729], [-9.152, 38.729], [-9.152, 38.724]]],
					[[[-9.141, 38.731], [-9.135, 38.731], [-9.135, 38.736], [-9.141, 38.736], [-9.141, 38.731]]],
				],
			},
		},
		{
			label: 'MULTILINESTRING',
			geometry: {
				type: 'MultiLineString',
				coordinates: [
					[[-9.155, 38.720], [-9.145, 38.728], [-9.138, 38.733]],
					[[-9.150, 38.736], [-9.140, 38.722]],
				],
			},
		},
		{
			label: 'GEOMETRYCOLLECTION (MIXED)',
			geometry: {
				type: 'GeometryCollection',
				geometries: [
					{ type: 'Polygon', coordinates: [[[-9.150, 38.725], [-9.142, 38.725], [-9.142, 38.731], [-9.150, 38.731], [-9.150, 38.725]]] },
					{ type: 'LineString', coordinates: [[-9.155, 38.720], [-9.136, 38.735]] },
					{ type: 'MultiPoint', coordinates: [[-9.153, 38.733], [-9.138, 38.722]] },
				],
			},
		},
	];
	// Shape modes (atelier#2838): each emits a GeoJSON geometry of exactly
	// its type through `geometry` / `ongeometry`.
	let pickedPolygon = $state<unknown>(null);
	let pickedArea = $state<unknown>({
		type: 'MultiPolygon',
		coordinates: [
			[[[-9.152, 38.724], [-9.146, 38.724], [-9.146, 38.729], [-9.152, 38.729], [-9.152, 38.724]]],
			[[[-9.141, 38.731], [-9.135, 38.731], [-9.135, 38.736], [-9.141, 38.736], [-9.141, 38.731]]],
		],
	});
	let pickedStops = $state<unknown>(null);
	let pickedRoute = $state<unknown>(null);
	const geometrySummary = (g: unknown) => {
		if (!g || typeof g !== 'object') return 'null';
		const { type, coordinates } = g as { type: string; coordinates: unknown[] };
		return type.startsWith('Multi') ? `${type} · ${coordinates.length} members` : type;
	};
	let boundaryPoint = $state<[number, number] | undefined>(undefined);
	let boundaryError = $state<string | undefined>(undefined);

	// Tenant boundary (#187) — square around the demo area.
	const demoBoundary = {
		type: 'Polygon',
		coordinates: [[
			[-9.165, 38.712], [-9.125, 38.712], [-9.125, 38.745], [-9.165, 38.745], [-9.165, 38.712],
		]],
	};

	// Overlay layers: inline GeoJSON (an entity feed would pass `url:` to
	// the platform's /{app}/public/layers/{id}/features endpoint instead).
	const demoLayers = [
		{
			id: 'green-spaces',
			type: 'geojson' as const,
			data: {
				type: 'FeatureCollection',
				features: [
					{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[
						[-9.158, 38.726], [-9.150, 38.726], [-9.150, 38.732], [-9.158, 38.732], [-9.158, 38.726],
					]] }, properties: {} },
				],
			},
			style: { fillColor: 'rgba(46,125,50,0.25)', strokeColor: '#2e7d32', strokeWidth: 2 },
		},
		{
			id: 'water-points',
			type: 'geojson' as const,
			data: {
				type: 'FeatureCollection',
				features: [
					{ type: 'Feature', geometry: { type: 'Point', coordinates: [-9.142, 38.728] }, properties: {} },
					{ type: 'Feature', geometry: { type: 'Point', coordinates: [-9.149, 38.734] }, properties: {} },
					{ type: 'Feature', geometry: { type: 'Point', coordinates: [-9.136, 38.724] }, properties: {} },
				],
			},
			// GeoStyler shape — what geolayers stores; mapped best-effort.
			style: { rules: [{ symbolizers: [{ kind: 'Mark', wellKnownName: 'circle', color: '#0277bd', radius: 6 }] }] },
		},
	];

	// Lisbon area markers
	const markers = [
		{ id: '1', lon: -9.139, lat: 38.722, label: 'Escola Básica Luís de Camões' },
		{ id: '2', lon: -9.150, lat: 38.737, label: 'Centro de Saúde Alameda' },
		{ id: '3', lon: -9.133, lat: 38.713, label: 'Biblioteca Municipal' },
		{ id: '4', lon: -9.145, lat: 38.748, label: 'Pavilhão Desportivo' },
		{ id: '5', lon: -9.160, lat: 38.728, label: 'Mercado Municipal' },
		{ id: '6', lon: -9.125, lat: 38.740, label: 'Parque Infantil Norte' },
		{ id: '7', lon: -9.172, lat: 38.715, label: 'Estação de Tratamento' },
		{ id: '8', lon: -9.148, lat: 38.705, label: 'Complexo Desportivo' },
		{ id: '9', lon: -9.135, lat: 38.750, label: 'Centro Cultural' },
		{ id: '10', lon: -9.165, lat: 38.742, label: 'Sede da Junta de Freguesia' },
		{ id: '11', lon: -9.142, lat: 38.718, label: 'Posto de Abastecimento' },
		{ id: '12', lon: -9.155, lat: 38.730, label: 'Centro de Dia' },
	];

	// Priced places: `pin` is drawn as the marker, `active` marks the chosen one.
	const pricedPlaces = [
		{ id: 'p1', lon: -9.1365, lat: 38.7139, label: 'Guesthouse in Baixa', pin: '€128' },
		{ id: 'p2', lon: -9.1302, lat: 38.7118, label: 'Rooms in Alfama', pin: '€96', active: true },
		{ id: 'p3', lon: -9.1446, lat: 38.7106, label: 'Hotel in Chiado', pin: '€214' },
		{ id: 'p4', lon: -9.1488, lat: 38.7203, label: 'Flat near Príncipe Real', pin: '€162' },
		{ id: 'p5', lon: -9.1418, lat: 38.7237, label: 'Hotel on Avenida', pin: '€188' },
	];

	// Heatmap points (occurrences)
	const heatPoints = [
		{ lon: -9.139, lat: 38.722, weight: 8 },
		{ lon: -9.140, lat: 38.723, weight: 6 },
		{ lon: -9.141, lat: 38.721, weight: 7 },
		{ lon: -9.150, lat: 38.737, weight: 3 },
		{ lon: -9.133, lat: 38.713, weight: 5 },
		{ lon: -9.145, lat: 38.748, weight: 2 },
		{ lon: -9.160, lat: 38.728, weight: 4 },
		{ lon: -9.125, lat: 38.740, weight: 1 },
		{ lon: -9.138, lat: 38.720, weight: 9 },
		{ lon: -9.142, lat: 38.724, weight: 5 },
		{ lon: -9.136, lat: 38.719, weight: 6 },
		{ lon: -9.152, lat: 38.735, weight: 3 },
		{ lon: -9.148, lat: 38.732, weight: 4 },
		{ lon: -9.155, lat: 38.738, weight: 2 },
	];

	const mapTokens = [
		'--map-radius: var(--radius-md)',
		'--map-border: var(--elevation-border)',
		'--map-field-height: 20rem',
		'--map-marker-radius: var(--space-sm)',
		'--map-marker-fill: var(--color-accent)',
		'--map-marker-stroke: var(--color-surface)',
		'--map-cluster-radius: var(--space-md)',
		'--map-cluster-fill: var(--color-accent)',
		'--map-cluster-text-fill: var(--color-text-on-accent)',
		'--map-polygon-fill: color-mix(in srgb, var(--color-accent) 20%, transparent)',
		'--map-polygon-stroke: var(--color-accent)',
		'--map-selection-fill: color-mix(in srgb, var(--color-text) 20%, transparent)',
		'--map-selection-stroke: var(--color-text)',
		'--map-toolbar-bg: var(--color-surface)',
		'--map-toolbar-border: var(--elevation-border)',
		'--map-pin-bg: var(--color-surface)',
		'--map-pin-text: var(--color-text)',
		'--map-pin-border-color: var(--color-border-strong)',
		'--map-pin-radius: var(--radius-pill)',
		'--map-pin-active-bg: var(--color-text)',
		'--map-pin-active-text: var(--color-surface)',
		'--map-tiles-muted-filter: grayscale(1) contrast(0.7) brightness(1.08)',
	];
</script>

<svelte:head>
	<title>Map — aiaiai Design System</title>
</svelte:head>

<PageHeader
	title="Map"
	description="OpenLayers map components for display, selection, clustering, and heatmap visualization. OSM tiles, WGS84 coordinates. All dynamically imported for SSR safety."
/>

<!-- MapDisplay -->
<section style="margin-bottom: var(--space-2xl);">
	<h2 class="type-heading" style="margin-bottom: var(--space-md);">MapDisplay</h2>
	<p class="type-body-sm" style="margin-bottom: var(--space-md);">Read-only map for detail views. Shows a point marker or polygon. No interactions — purely visual.</p>

	<div class="map-demo-grid">
		<div>
			<span class="type-label" style="margin-bottom: var(--space-sm); display: block;">POINT MARKER</span>
			<MapDisplay center={[-9.139, 38.722]} zoom={15} marker={[-9.139, 38.722]} height="240px" />
		</div>
		<div>
			<span class="type-label" style="margin-bottom: var(--space-sm); display: block;">POLYGON</span>
			<MapDisplay
				center={[-9.145, 38.730]}
				zoom={14}
				polygon={[[-9.155, 38.735], [-9.135, 38.735], [-9.135, 38.725], [-9.155, 38.725], [-9.155, 38.735]]}
				height="240px"
			/>
		</div>
	</div>

	<p class="type-body-sm" style="margin: var(--space-lg) 0 var(--space-md);"><code>geometry</code> takes any GeoJSON geometry — Point, MultiPoint, LineString, MultiLineString, Polygon, MultiPolygon or a (recursive) GeometryCollection — draws every part and fits the view to it; a lone point is centred at <code>zoom</code>. Validate stored values with <code>geoGeometry(value)</code> from <code>renderer/display</code>: it returns the geometry, or null so the host keeps its own fallback.</p>

	<div class="map-demo-grid">
		{#each displayGeometries as demo (demo.label)}
			<div>
				<span class="type-label" style="margin-bottom: var(--space-sm); display: block;">{demo.label}</span>
				<MapDisplay zoom={15} geometry={demo.geometry} height="240px" data-testid="display-geometry" />
			</div>
		{/each}
	</div>
</section>

<!-- MapPicker -->
<section style="margin-bottom: var(--space-2xl);">
	<h2 class="type-heading" style="margin-bottom: var(--space-md);">MapPicker</h2>
	<p class="type-body-sm" style="margin-bottom: var(--space-md);">Interactive map for form fields. Click to place a point or draw a polygon. Follows Input patterns (label, help, error).</p>

	<div class="map-demo-grid">
		<div>
			<span class="type-label" style="margin-bottom: var(--space-sm); display: block;">POINT MODE</span>
			<MapPicker
				label="EQUIPMENT LOCATION"
				mode="point"
				center={[-9.139, 38.722]}
				zoom={14}
				bind:value={pickedPoint}
				help="Click on the map to place a marker."
				height="280px"
			/>
			{#if pickedPoint}
				<div style="margin-top: var(--space-xs);">
					<code class="type-data" style="font-size: var(--type-caption-size); color: var(--color-text-muted);">
						{pickedPoint[1].toFixed(6)}, {pickedPoint[0].toFixed(6)}
					</code>
				</div>
			{/if}
		</div>
		<div>
			<span class="type-label" style="margin-bottom: var(--space-sm); display: block;">POLYGON MODE → Polygon</span>
			<MapPicker
				label="SERVICE AREA"
				mode="polygon"
				center={[-9.145, 38.730]}
				zoom={14}
				search={false}
				bind:geometry={pickedPolygon}
				height="280px"
				data-testid="picker-polygon"
			/>
			<code class="type-data geometry-readout" data-testid="readout-polygon">{geometrySummary(pickedPolygon)}</code>
		</div>
	</div>

	<p class="type-body-sm" style="margin: var(--space-lg) 0 var(--space-md);">Shape modes take and emit a GeoJSON geometry of exactly their type — <code>multipolygon</code> → MultiPolygon, <code>multipoint</code> → MultiPoint, <code>linestring</code> → LineString, <code>multilinestring</code> → MultiLineString — through <code>geometry</code> / <code>ongeometry</code> (null once every shape is removed). Click a shape to select it; Delete (key or button) removes it; drag a vertex to edit it. The focused map takes Enter (finish), Escape (cancel / deselect) and Backspace (remove last vertex). A <code>geometry</code> of another type fails loud through the field error.</p>

	<div class="map-demo-grid">
		<div>
			<span class="type-label" style="margin-bottom: var(--space-sm); display: block;">MULTIPOLYGON MODE → MultiPolygon</span>
			<MapPicker
				label="INTERVENTION AREAS"
				mode="multipolygon"
				center={[-9.145, 38.730]}
				zoom={14}
				search={false}
				bind:geometry={pickedArea}
				height="280px"
				data-testid="picker-multipolygon"
			/>
			<code class="type-data geometry-readout" data-testid="readout-multipolygon">{geometrySummary(pickedArea)}</code>
		</div>
		<div>
			<span class="type-label" style="margin-bottom: var(--space-sm); display: block;">MULTIPOINT MODE → MultiPoint</span>
			<MapPicker
				label="COLLECTION STOPS"
				mode="multipoint"
				center={[-9.145, 38.730]}
				zoom={14}
				search={false}
				bind:geometry={pickedStops}
				height="280px"
				data-testid="picker-multipoint"
			/>
			<code class="type-data geometry-readout" data-testid="readout-multipoint">{geometrySummary(pickedStops)}</code>
		</div>
		<div>
			<span class="type-label" style="margin-bottom: var(--space-sm); display: block;">LINESTRING MODE → LineString</span>
			<MapPicker
				label="ROUTE"
				mode="linestring"
				center={[-9.145, 38.730]}
				zoom={14}
				search={false}
				bind:geometry={pickedRoute}
				height="280px"
				data-testid="picker-linestring"
			/>
			<code class="type-data geometry-readout" data-testid="readout-linestring">{geometrySummary(pickedRoute)}</code>
		</div>
		<div>
			<span class="type-label" style="margin-bottom: var(--space-sm); display: block;">TYPE MISMATCH → LOUD</span>
			<MapPicker
				label="INTERVENTION AREAS"
				mode="multipolygon"
				center={[-9.145, 38.730]}
				zoom={14}
				search={false}
				geometry={{ type: 'Polygon', coordinates: [[[-9.15, 38.72], [-9.14, 38.72], [-9.14, 38.73], [-9.15, 38.72]]] }}
				height="280px"
			/>
		</div>
	</div>
</section>

<!-- PlaceField -->
<section style="margin-bottom: var(--space-2xl);">
	<h2 class="type-heading" style="margin-bottom: var(--space-md);">PlaceField</h2>
	<p class="type-body-sm" style="margin-bottom: var(--space-md);">One field for where something happened: a known place, a new place at an address, or a new place at a pin. One input searches two groups. The first is the known places (<code>searchPlaces</code>, from 2 characters; its heading is <code>placesGroupLabel</code>). The second is the geocoder's addresses (<code>geocoderUrl</code>, from 3 characters, biased by <code>geocoderViewbox</code>). Neither waits on the other. If the places search fails, its group says so, and addresses and the map keep working. The map under the input takes a pin.</p>
	<p class="type-body-sm" style="margin-bottom: var(--space-md);">It writes three values through <code>onchange(next, cause)</code>, with one rule: at most one of <code>place</code> and <code>point</code> is set. Picking a known place clears the point; picking an address or dropping a pin clears the place. <code>address</code> is the person's own words: only their typing writes it, never a pick, a pin or a geocode, and the typed text stays in the input. A status line under the input names the choice, with a Clear button. <code>ActionFormRenderer</code> renders it for a relationship parameter that declares <code>place_field: &#123; point, address &#125;</code>, and the two partners render nowhere else.</p>

	<div class="map-demo-grid">
		<div>
			<span class="type-label" style="margin-bottom: var(--space-sm); display: block;">KNOWN PLACE, ADDRESS OR PIN</span>
			<PlaceField
				label="PLACE"
				help="Or drop a pin on the map. The organization comes from the place."
				placesGroupLabel="Places"
				value={placeValue}
				searchPlaces={searchKnownPlaces}
				geocoderViewbox={lisbonViewbox}
				center={[-9.145, 38.725]}
				zoom={13}
				onchange={(next: PlaceValue, cause: string) => {
					placeValue = next;
					placeCause = cause;
				}}
				data-testid="place-field"
			/>
			<code class="type-data geometry-readout" data-testid="readout-place">{JSON.stringify(placeValue)}{placeCause ? ` · ${placeCause}` : ''}</code>
		</div>
		<div>
			<span class="type-label" style="margin-bottom: var(--space-sm); display: block;">PLACES UNAVAILABLE → ADDRESSES AND THE MAP STILL WORK</span>
			<PlaceField
				label="PLACE"
				placesGroupLabel="Places"
				value={degradedValue}
				searchPlaces={placesDown}
				geocoderViewbox={lisbonViewbox}
				center={[-9.145, 38.725]}
				zoom={13}
				onchange={(next: PlaceValue) => (degradedValue = next)}
				data-testid="place-field-degraded"
			/>
			<code class="type-data geometry-readout" data-testid="readout-place-degraded">{JSON.stringify(degradedValue)}</code>
		</div>
	</div>
</section>

<!-- Layers & boundary (#187) -->
<section style="margin-bottom: var(--space-2xl);">
	<h2 class="type-heading" style="margin-bottom: var(--space-md);">Layers & boundary</h2>
	<p class="type-body-sm" style="margin-bottom: var(--space-md);">Ordered GeoJSON overlays under the interactive layer — entity feeds, WFS GeoJSON, or inline data; styles are flat or GeoStyler (first rule). MapPicker additionally takes a <code>boundary</code> polygon rendered as a dashed outline, and signals <code>onoutofbounds</code> when a placed point leaves it — the pin still lands; blocking is the consumer's (and ultimately the server's) decision.</p>

	<div class="map-demo-grid">
		<div>
			<span class="type-label" style="margin-bottom: var(--space-sm); display: block;">MAPDISPLAY + LAYERS</span>
			<MapDisplay
				center={[-9.145, 38.728]}
				zoom={14}
				layers={demoLayers}
				marker={[-9.139, 38.722]}
				height="280px"
			/>
		</div>
		<div>
			<span class="type-label" style="margin-bottom: var(--space-sm); display: block;">MAPPICKER + BOUNDARY</span>
			<MapPicker
				label="REPORT LOCATION"
				mode="point"
				center={[-9.145, 38.728]}
				zoom={13}
				layers={demoLayers}
				boundary={demoBoundary}
				bind:value={boundaryPoint}
				onoutofbounds={(outside) => {
					boundaryError = outside ? 'The selected point is outside the municipality boundary.' : undefined;
				}}
				error={boundaryError}
				help="Place a point — outside the dashed boundary triggers the signal."
				search={false}
				height="280px"
			/>
		</div>
	</div>
</section>

<!-- MapCluster -->
<section style="margin-bottom: var(--space-2xl);">
	<h2 class="type-heading" style="margin-bottom: var(--space-md);">MapCluster</h2>
	<p class="type-body-sm" style="margin-bottom: var(--space-md);">Clustered markers for list views. Click a cluster to zoom in, click a single marker to trigger the onclick callback. Auto-centers on markers.</p>

	<MapCluster
		{markers}
		center={[-9.145, 38.730]}
		zoom={13}
		onclick={(m) => console.log('Clicked:', m.label)}
		height="360px"
	/>

	<p class="type-body-sm" style="margin: var(--space-md) 0;">With GeoJSON overlay layers (same <code>layers</code> contract as MapDisplay/MapPicker — ordered, unbounded):</p>

	<MapCluster
		{markers}
		layers={demoLayers}
		center={[-9.145, 38.730]}
		zoom={13}
		height="360px"
		data-testid="cluster-with-layers"
	/>

	<p class="type-body-sm" style="margin: var(--space-md) 0;">Pins: a marker with <code>pin</code> text is drawn as a labelled pin, such as a price or a time. <code>active: true</code> draws it in the active style, and the marker whose popup is open is drawn active too. Over a muted basemap (<code>tileSource.tone: 'muted'</code>) the pins carry the colour. Set <code>distance</code> to about a pin's width so pins that would overlap form a cluster instead.</p>

	<MapCluster
		markers={pricedPlaces}
		tileSource={{ type: 'osm', tone: 'muted' }}
		distance={56}
		height="360px"
		data-testid="cluster-with-pins"
	>
		{#snippet popup(place: (typeof pricedPlaces)[number], close: () => void)}
			<MapPopup visible onclose={close}>
				<strong class="type-body-sm">{place.label}</strong>
				<span class="type-data">{place.pin} a night</span>
			</MapPopup>
		{/snippet}
	</MapCluster>
</section>

<!-- MapHeatmap -->
<section style="margin-bottom: var(--space-2xl);">
	<h2 class="type-heading" style="margin-bottom: var(--space-md);">MapHeatmap</h2>
	<p class="type-body-sm" style="margin-bottom: var(--space-md);">Density visualization of weighted points. Built-in OpenLayers heatmap layer — no plugins. Configurable blur and radius.</p>

	<MapHeatmap
		points={heatPoints}
		center={[-9.139, 38.722]}
		radius={30}
		blur={15}
		height="360px"
	/>

	<p class="type-body-sm" style="margin: var(--space-md) 0;">With GeoJSON overlay layers:</p>

	<MapHeatmap
		points={heatPoints}
		layers={demoLayers}
		center={[-9.139, 38.722]}
		radius={30}
		blur={15}
		height="360px"
		data-testid="heatmap-with-layers"
	/>
</section>

<!-- Styled Tiles -->
<section style="margin-bottom: var(--space-2xl);">
	<h2 class="type-heading" style="margin-bottom: var(--space-md);">Styled Tiles</h2>
	<p class="type-body-sm" style="margin-bottom: var(--space-md);">All map components accept a tileSource prop. Default is OSM. Any source takes <code>tone: 'muted'</code>, which greys the basemap in light schemes and darkens it in dark ones, so markers and routes carry the colour. It needs no API key. Stadia Maps and CARTO basemaps now need one; pass Stadia's as <code>apiKey</code>.</p>

	<div class="map-demo-grid">
		<div>
			<span class="type-label" style="margin-bottom: var(--space-sm); display: block;">OSM (DEFAULT)</span>
			<MapDisplay
				center={[-9.139, 38.722]}
				zoom={14}
				marker={[-9.139, 38.722]}
				height="200px"
			/>
		</div>
		<div>
			<span class="type-label" style="margin-bottom: var(--space-sm); display: block;">OSM, MUTED</span>
			<MapDisplay
				center={[-9.139, 38.722]}
				zoom={14}
				marker={[-9.139, 38.722]}
				tileSource={{ type: 'osm', tone: 'muted' }}
				height="200px"
				data-testid="tiles-muted"
			/>
		</div>
	</div>
</section>

<!-- Tile Source Reference -->
<section style="margin-bottom: var(--space-2xl);">
	<h2 class="type-heading" style="margin-bottom: var(--space-md);">Tile Source Config</h2>
	<div class="size-table">
		<div class="size-row">
			<code class="type-data">{'{ type: "osm" }'}</code>
			<span class="type-body-sm">Default. Standard OpenStreetMap tiles.</span>
		</div>
		<div class="size-row">
			<code class="type-data">{'{ type: "osm", tone: "muted" }'}</code>
			<span class="type-body-sm">Any source with <code>tone: "muted"</code>: the basemap is filtered with --map-tiles-muted-filter, which has a light and a dark value. Markers, pins and overlays stay at full colour.</span>
		</div>
		<div class="size-row">
			<code class="type-data">{'{ type: "stadia", layer: "...", apiKey: "..." }'}</code>
			<span class="type-body-sm">Stadia Maps. Requires API key. Layers: stamen_toner_lite, alidade_smooth, alidade_smooth_dark, stamen_watercolor, outdoors, osm_bright.</span>
		</div>
		<div class="size-row">
			<code class="type-data">{'{ type: "xyz", url: "..." }'}</code>
			<span class="type-body-sm">Any XYZ tile URL, such as Mapbox, keyed CARTO or self-hosted tiles.</span>
		</div>
	</div>
</section>

<!-- Token reference -->
<TokenRef component="Map components" file="components.css" tokens={mapTokens} />

<style>
	.geometry-readout {
		display: block;
		margin-top: var(--space-xs);
		font-size: var(--type-caption-size);
		color: var(--color-text-muted);
	}

	.map-demo-grid {
		display: grid;
		grid-template-columns: 1fr;
		gap: var(--space-md);
	}

	@media (min-width: 768px) {
		.map-demo-grid {
			grid-template-columns: 1fr 1fr;
		}
	}

	.size-table {
		border: var(--elevation-border);
		border-radius: var(--radius-md);
		overflow: hidden;
	}

	.size-row {
		display: flex;
		align-items: center;
		gap: var(--space-lg);
		padding: var(--space-sm) var(--space-md);
		border-bottom: var(--elevation-border);
	}

	.size-row:last-child {
		border-bottom: none;
	}

	.size-row code {
		min-width: 200px;
		flex-shrink: 0;
	}
</style>
