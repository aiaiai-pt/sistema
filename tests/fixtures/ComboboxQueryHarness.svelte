<!-- Test harness: a Combobox whose `query` and `items` the test reads and sets
     through `globalThis.__comboboxHarness`, as a parent that binds `query`
     (PlaceField) does. -->
<script>
  import Combobox from '../../components/Combobox.svelte';

  let { initialQuery = '', initialItems = [], ...rest } = $props();
  let query = $state(initialQuery);
  let items = $state(initialItems);

  const g = /** @type {any} */ (globalThis);
  g.__comboboxHarness = {
    get query() {
      return query;
    },
    set query(next) {
      query = next;
    },
    set items(next) {
      items = next;
    },
  };
</script>

<Combobox bind:query {items} {...rest} />
