<!--
  @component Badge

  Semantic status label. Pill-shaped, label font, color-coded.
  Consumes --badge-* tokens from components.css.

  @example
  <Badge variant="success">PASSED</Badge>

  @example With dot
  <Badge variant="info" dot>SYNCING</Badge>
-->
<script>
  /**
   * @typedef {'neutral' | 'info' | 'success' | 'warning' | 'error' | 'outline'} Variant
   */

  let {
    /** @type {Variant} */
    variant = 'neutral',
    /** @type {boolean} */
    dot = false,
    /** @type {string} */
    class: className = '',
    /** @type {import('svelte').Snippet | undefined} */
    icon = undefined,
    /** @type {import('svelte').Snippet | undefined} */
    children = undefined,
    ...rest
  } = $props();
</script>

<span class="badge badge-{variant} {className}" data-ds="badge" {...rest}>
  {#if dot}
    <span class="badge-dot" aria-hidden="true"></span>
  {/if}
  {#if icon}
    <span class="badge-icon-wrap" aria-hidden={children ? 'true' : undefined}>{@render icon()}</span>
  {/if}
  {#if children}
    {@render children()}
  {/if}
</span>

<style>
  .badge {
    display: inline-flex;
    align-items: center;
    gap: var(--space-xs);
    font-family: var(--badge-font);
    font-size: var(--badge-size);
    letter-spacing: var(--badge-tracking);
    border-radius: var(--badge-radius);
    padding: var(--badge-padding-y) var(--badge-padding-x);
    white-space: nowrap;
  }

  .badge-neutral {
    background: var(--badge-neutral-bg);
    color: var(--badge-neutral-text);
  }

  .badge-info {
    background: var(--badge-info-bg);
    color: var(--badge-info-text);
  }

  .badge-success {
    background: var(--badge-success-bg);
    color: var(--badge-success-text);
  }

  .badge-warning {
    background: var(--badge-warning-bg);
    color: var(--badge-warning-text);
  }

  .badge-error {
    background: var(--badge-error-bg);
    color: var(--badge-error-text);
  }

  .badge-outline {
    background: transparent;
    color: var(--color-text);
    border: var(--border-width) solid var(--color-border);
  }

  .badge-dot {
    width: 6px;
    height: 6px;
    border-radius: var(--radius-circle);
    background: currentColor;
    flex-shrink: 0;
  }

  .badge-icon-wrap {
    display: flex;
    width: 12px;
    height: 12px;
    flex-shrink: 0;
  }

  .badge-icon-wrap :global(svg) {
    width: 100%;
    height: 100%;
  }
</style>
