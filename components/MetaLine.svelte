<!--
  @component MetaLine

  A quiet line of short facts about the thing above it: where a number comes
  from, when its data last changed, when it was read. Facts are set apart by
  space, not a glyph, so a wrapped line never ends on a separator; each wraps
  whole, and an optional link at the end goes somewhere for more. Smaller and
  quieter than the label of what it describes, yet AA-legible: keys in the
  secondary text colour, values in the text colour.

  A fact without a value says nothing (no empty slot, no "—"), and a line with
  nothing to say draws nothing. A fact with `datetime` is a `<time>` a machine
  can read; a fact with `code` is set apart as code (an identifier, not words).
  Consumes --meta-line-* tokens from components.css.

  @example
  <MetaLine
    label="About this number"
    items={[
      { key: "Only this record:", value: "Rua do Carmo" },
      { value: "All time" },
      { key: "Data last changed", value: "6 Dec, 08:53", datetime: "2026-12-06T08:53:06Z" },
    ]}
  />

  @example With a code and a link
  <MetaLine
    items={[{ value: "a5_occurrences_total", code: true }, { value: "Occurrences" }]}
    link={{ href: "/a5/analytics/overview", label: "Open the full analysis" }}
  />
-->
<script>
  import Link from "./Link.svelte";

  /**
   * @typedef {{ key?: string, value: string | null | undefined, datetime?: string, code?: boolean }} MetaLineItem
   * @typedef {{ href: string, label: string }} MetaLineLink
   * @typedef {{
   *   items?: MetaLineItem[],
   *   link?: MetaLineLink,
   *   label?: string,
   *   class?: string,
   *   [key: string]: unknown,
   * }} Props
   */

  /** @type {Props} */
  let {
    /** The facts, in reading order. */
    items = [],
    /** A trailing link, drawn as a DS Link. */
    link = undefined,
    /** Accessible name of the list. */
    label = undefined,
    class: className = "",
    ...rest
  } = $props();

  const shown = $derived(
    (items ?? []).filter((item) => typeof item?.value === "string" && item.value !== ""),
  );
  const count = $derived(shown.length + (link ? 1 : 0));
</script>

{#if count > 0}
  <ul data-ds="meta-line" class="meta-line {className}" aria-label={label} {...rest}>
    {#each shown as item, i (i)}
      <li class="meta-line-item">
        {#if item.key}<span class="meta-line-key">{item.key}</span>{/if}
        {#if item.datetime}
          <time class="meta-line-value" datetime={item.datetime}>{item.value}</time>
        {:else if item.code}
          <code class="meta-line-value meta-line-code">{item.value}</code>
        {:else}
          <span class="meta-line-value">{item.value}</span>
        {/if}
      </li>
    {/each}
    {#if link}
      <li class="meta-line-item meta-line-link">
        <Link href={link.href} variant="standalone">{link.label}</Link>
      </li>
    {/if}
  </ul>
{/if}

<style>
  .meta-line {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    row-gap: var(--meta-line-row-gap);
    column-gap: var(--meta-line-gap);
    margin: 0;
    padding: 0;
    list-style: none;
    font-family: var(--meta-line-font);
    font-size: var(--meta-line-size);
    line-height: var(--meta-line-leading);
    color: var(--meta-line-color);
  }

  /* A fact flows as text: one longer than the line wraps under itself, its
     key never squeezed into a column beside its value. The key and value are
     apart by the space between them plus --meta-line-key-gap. */
  .meta-line-item {
    display: block;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .meta-line-key {
    margin-inline-end: var(--meta-line-key-gap);
    color: var(--meta-line-color);
  }

  .meta-line-value {
    color: var(--meta-line-value-color);
    font-variant-numeric: tabular-nums;
  }

  .meta-line-code {
    font-family: var(--meta-line-code-font);
    font-size: inherit;
  }

</style>
