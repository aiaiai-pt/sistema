<!-- Test stand-in for GeoSearch inside MapPicker. It records the props MapPicker
     hands it, so a test can fire `onresolved` exactly as GeoSearch does for a
     reverse geocode (map click, or the initial value) or a pick, without a
     map canvas (jsdom has none, so a real map click cannot be driven). -->
<script>
  let props = $props();

  const g = /** @type {any} */ (globalThis);
  g.__geoSearchStubs = g.__geoSearchStubs ?? [];
  g.__geoSearchStubs.push({
    get props() {
      return props;
    },
  });
</script>

<div data-testid="geo-search-stub"></div>
