<!-- Test harness: a JsonEditor whose server error the test sets after mount. -->
<script>
  import JsonEditor from '../../components/JsonEditor.svelte';

  let error = $state(/** @type {string | undefined} */ (undefined));

  /** @param {string | undefined} message */
  export function setError(message) {
    error = message;
  }
</script>

<JsonEditor label="Medições" value={null} {error} />
