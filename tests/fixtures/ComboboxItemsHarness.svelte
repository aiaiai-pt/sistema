<!-- Test harness: an async Combobox whose parent replaces `items` and
     toggles `loading` (as GeoSearch does), driven from the test through the
     exported setters. -->
<script>
  import Combobox from '../../components/Combobox.svelte';

  let { initial = [], onsearch = () => {} } = $props();

  let items = $state(initial);
  let loading = $state(false);

  /** @param {{ value: string, label: string }[]} next */
  export function setItems(next) {
    items = next;
  }

  /** @param {boolean} next */
  export function setLoading(next) {
    loading = next;
  }
</script>

<Combobox label="Address" {items} {loading} {onsearch} />
