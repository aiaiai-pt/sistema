<!-- Test harness: a point-mode MapPicker whose `value` the test sets from
     outside through `globalThis.__mapPickerValue.set(…)`, as a host does when
     a person picks a place or an address elsewhere (PlaceField), or an edit
     form's record arrives after mount. `echo` feeds every placement back as
     `value`, as ActionFormRenderer does. -->
<script>
  import MapPicker from '../../components/MapPicker.svelte';

  let { initial = undefined, echo = true, onchange = undefined } = $props();
  let value = $state(initial);

  const g = /** @type {any} */ (globalThis);
  g.__mapPickerValue = {
    set(next) {
      value = next;
    },
  };

  function handleChange(coords) {
    onchange?.(coords);
    if (echo) value = [...coords];
  }
</script>

<MapPicker mode="point" search={false} label="Place" center={[-8.2, 39.46]} {value} onchange={handleChange} />
