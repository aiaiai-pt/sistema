<!--
  @component Textarea

  Multi-line text input with label, help text, and error state.
  Values displayed in Berkeley Mono (data font).
  Consumes --input-* and --textarea-* tokens from components.css.

  @example
  <Textarea label="DESCRIPTION" placeholder="Enter a description..." rows={4} />

  @example Auto-growing chat composer
  <Textarea bare autoGrow rows={1} maxRows={8} placeholder="Ask Martha..." bind:value={draft} />

  @example With error
  <Textarea label="SQL QUERY" value="SELCT *" error="Syntax error near SELCT" />
-->
<script module>
  let _textareaUid = 0;
</script>

<script>
  let {
    /** @type {string | undefined} */
    label = undefined,
    /** @type {string | undefined} */
    placeholder = undefined,
    /** @type {string} */
    value = $bindable(''),
    /** @type {string | undefined} */
    help = undefined,
    /** @type {string | undefined} */
    error = undefined,
    /** @type {number} */
    rows = 3,
    /** @type {boolean} Automatically expand height to fit multiline content up to `maxRows`. */
    autoGrow = false,
    /** @type {number} Maximum visible rows before scrolling when `autoGrow` is enabled. */
    maxRows = 8,
    /** @type {boolean} Borderless transparent mode for embedding inside chat/agent composers. */
    bare = false,
    /** @type {boolean} */
    disabled = false,
    /** @type {boolean} */
    readonly = false,
    /** @type {boolean} */
    required = false,
    /** @type {string | undefined} */
    id = undefined,
    /** @type {string} */
    class: className = '',
    /** @type {HTMLTextAreaElement | undefined} */
    element = $bindable(undefined),
    /** @type {((event: Event) => void) | undefined} */
    oninput = undefined,
    ...rest
  } = $props();

  const fallbackId = `textarea-${_textareaUid++}`;
  const textareaId = $derived(id ?? fallbackId);
  const hintId = $derived(`${textareaId}-hint`);
  const hasHint = $derived(!!error || !!help);

  function syncHeight() {
    if (!element) return;
    if (!autoGrow) {
      element.style.height = '';
      element.style.overflowY = '';
      return;
    }
    element.style.height = 'auto';
    const scrollH = element.scrollHeight;
    if (scrollH <= 0) {
      element.style.height = '';
      element.style.overflowY = 'hidden';
      return;
    }
    const style = typeof getComputedStyle === 'function' ? getComputedStyle(element) : null;
    const fontSize = parseFloat(style?.fontSize || '') || 14;
    const rawLine = parseFloat(style?.lineHeight || '');
    const lineHeight = Number.isFinite(rawLine) && rawLine > 0 ? rawLine : fontSize * 1.45;
    const padY = (parseFloat(style?.paddingTop || '') || 0) + (parseFloat(style?.paddingBottom || '') || 0);
    const borderY =
      (parseFloat(style?.borderTopWidth || '') || 0) + (parseFloat(style?.borderBottomWidth || '') || 0);
    const maxH = maxRows > 0 ? Math.ceil(lineHeight * maxRows + padY + borderY) : Infinity;
    if (scrollH > maxH) {
      element.style.height = `${maxH}px`;
      element.style.overflowY = 'auto';
    } else {
      element.style.height = `${scrollH}px`;
      element.style.overflowY = 'hidden';
    }
  }

  $effect(() => {
    void value;
    void autoGrow;
    void rows;
    void maxRows;
    if (element) syncHeight();
  });

  /** @param {Event} event */
  function handleInput(event) {
    syncHeight();
    oninput?.(event);
  }
</script>

<div data-ds="textarea" class="textarea-group {className}">
  {#if label}
    <label class="textarea-label" for={textareaId}>
      {label}{#if required}<span class="required-mark" aria-hidden="true">*</span>{/if}
    </label>
  {/if}

  <textarea
    bind:this={element}
    id={textareaId}
    class="textarea"
    class:textarea-error={!!error}
    class:textarea-readonly={readonly}
    class:textarea-autogrow={autoGrow}
    class:textarea-bare={bare}
    aria-invalid={error ? true : undefined}
    aria-required={required ? 'true' : undefined}
    aria-describedby={hasHint ? hintId : undefined}
    {placeholder}
    {disabled}
    {readonly}
    {required}
    {rows}
    bind:value
    oninput={handleInput}
    {...rest}
  ></textarea>

  {#if error}
    <span id={hintId} class="textarea-error-text" role="alert">{error}</span>
  {:else if help}
    <span id={hintId} class="textarea-help">{help}</span>
  {/if}
</div>

<style>
  .textarea-group {
    display: flex;
    flex-direction: column;
    gap: var(--input-label-gap);
    width: 100%;
  }

  .textarea-label {
    font-family: var(--input-label-font);
    font-size: var(--input-label-size);
    letter-spacing: var(--input-label-tracking);
    color: var(--input-label-color);
  }

  .required-mark {
    color: var(--input-error-text);
    margin-left: var(--space-2xs, 2px);
    font-weight: 600;
  }

  .textarea {
    font-family: var(--input-font);
    font-size: var(--input-font-size);
    border: var(--input-border);
    border-radius: var(--input-radius);
    background: var(--input-bg);
    color: var(--input-text);
    transition: border var(--input-transition);
    width: 100%;
    padding: var(--textarea-padding);
    min-height: var(--textarea-min-height);
    resize: vertical;
  }

  .textarea-autogrow {
    min-height: 0;
    max-height: var(--textarea-max-height, 14rem);
    line-height: 1.45;
    resize: none;
  }

  .textarea-bare {
    border: none;
    border-radius: 0;
    background: transparent;
    padding: 0;
    min-height: 0;
  }

  .textarea::placeholder {
    color: var(--input-placeholder);
  }

  .textarea:focus {
    outline: none;
    border: var(--input-border-focus);
  }

  /* The darker border alone is too faint to find (about 1.8:1): a keyboard
     focus also draws the focus ring (WCAG 2.4.7, atelier#1891). */
  .textarea:focus-visible {
    outline: var(--focus-ring-width) solid var(--focus-ring-color);
    outline-offset: var(--focus-ring-offset);
  }

  .textarea-bare:focus,
  .textarea-bare:focus-visible {
    border: none;
    outline: none;
  }

  .textarea:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  .textarea-readonly {
    background: var(--color-surface-secondary);
    cursor: default;
  }

  .textarea-error {
    border-color: var(--input-error-border-color);
  }

  .textarea-error:focus {
    border-color: var(--input-error-border-color);
  }

  .textarea-help {
    font-family: var(--input-help-font);
    font-size: var(--input-help-size);
    color: var(--input-help-color);
  }

  .textarea-error-text {
    font-family: var(--input-help-font);
    font-size: var(--input-help-size);
    color: var(--input-error-text);
  }
</style>
