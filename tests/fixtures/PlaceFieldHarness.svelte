<!-- Test harness: PlaceField controlled the way ActionFormRenderer controls it.
     Every `onchange` is recorded on `globalThis.__placeFieldEmits` and fed
     straight back as `value`. -->
<script>
  import PlaceField from '../../components/PlaceField.svelte';

  let { initial = { place: null, point: null, address: null }, ...rest } = $props();
  let value = $state(initial);

  const g = /** @type {any} */ (globalThis);
  g.__placeFieldEmits = [];

  function onchange(next, cause) {
    g.__placeFieldEmits.push({ next, cause });
    value = next;
  }
</script>

<PlaceField label="Place" placesGroupLabel="Places" {value} {onchange} {...rest} />
