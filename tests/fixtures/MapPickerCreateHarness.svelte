<!-- Test harness: MapPicker as a CREATE form's renderer drives it. It opens with
     no value; when the picker emits a point (a map click), the host feeds it
     straight back as `value`, as ActionFormRenderer does. -->
<script>
  import MapPicker from '../../components/MapPicker.svelte';

  let { onaddress } = $props();
  let value = $state(undefined);

  export function click(coords) {
    value = coords;
  }
</script>

<MapPicker mode="point" label="Location" {value} onchange={(c) => (value = c)} {onaddress} />
