<!-- Test harness: a SiteHeader with a unified mobile menu, so its off-canvas panel renders. -->
<script>
  import SiteHeader from '../../components/SiteHeader.svelte';
</script>

<SiteHeader>
  {#snippet menu()}<a href="/services">Services</a>{/snippet}
</SiteHeader>
