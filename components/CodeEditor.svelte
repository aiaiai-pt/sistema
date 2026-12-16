<!--
  @component CodeEditor

  Editable code editor wrapping CodeMirror 6.
  Styled from --code-* tokens to match CodeBlock appearance.
  Requires @codemirror/* peer dependencies installed by the consumer.

  @example SQL editor
  <CodeEditor bind:value={sql} language="sql" />

  @example Readonly Python
  <CodeEditor value={code} readonly language="python" minLines={10} />

  @example Empty with placeholder
  <CodeEditor language="sql" placeholder="Enter your query..." />
  @example Named by a visible label
  <span id="query-label">QUERY</span>
  <CodeEditor language="sql" ariaLabelledby="query-label" />

  The editable element is CodeMirror's `.cm-content` (role textbox): give it
  a name with `ariaLabel` or `ariaLabelledby` (WCAG 4.1.2). A name on an
  ancestor does not reach it.
-->
<script>
  import { onMount } from 'svelte';
  import { EditorView, keymap, placeholder as phExtension, lineNumbers as lnExtension } from '@codemirror/view';
  import { Compartment, EditorState } from '@codemirror/state';
  import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
  import { syntaxHighlighting, defaultHighlightStyle } from '@codemirror/language';
  import { sql as sqlLang } from '@codemirror/lang-sql';
  import { python as pythonLang } from '@codemirror/lang-python';
  import { json as jsonLang } from '@codemirror/lang-json';

  /** @type {{ value?: string, language?: string, readonly?: boolean, placeholder?: string, lineNumbers?: boolean, minLines?: number, maxLines?: number, ariaLabel?: string, ariaLabelledby?: string, ariaDescribedby?: string, class?: string }} */
  let {
    /** @type {string} */
    value = $bindable(''),
    /** @type {string} */
    language = 'sql',
    /** @type {boolean} */
    readonly = false,
    /** @type {string} */
    placeholder = '',
    /** @type {boolean} */
    lineNumbers = true,
    /** @type {number} */
    minLines = 5,
    /** @type {number} */
    maxLines = 20,
    /** @type {string | undefined} — the editable content's `aria-label` */
    ariaLabel = undefined,
    /** @type {string | undefined} — the id(s) of what names the editable content */
    ariaLabelledby = undefined,
    /** @type {string | undefined} — the id(s) of what describes it (help, error) */
    ariaDescribedby = undefined,
    /** @type {string} */
    class: className = '',
  } = $props();

  /** @type {HTMLDivElement} */
  let container;
  /** @type {EditorView | null} */
  let view = null;
  let internalUpdate = false;

  // The name and description CodeMirror puts on its editable `.cm-content`;
  // reconfigured when they change (an error comes and goes).
  const contentAria = new Compartment();
  function contentAttributes() {
    /** @type {Record<string, string>} */
    const attrs = {};
    if (ariaLabel) attrs['aria-label'] = ariaLabel;
    if (ariaLabelledby) attrs['aria-labelledby'] = ariaLabelledby;
    if (ariaDescribedby) attrs['aria-describedby'] = ariaDescribedby;
    return EditorView.contentAttributes.of(attrs);
  }

  /**
   * Get the language extension for the given language name.
   * @param {string} lang
   */
  function getLanguageExtension(lang) {
    switch (lang) {
      case 'sql': return sqlLang();
      case 'python': return pythonLang();
      case 'json': return jsonLang();
      default: return [];
    }
  }

  /**
   * Build a CM6 theme from CSS custom properties on the container element.
   * @param {HTMLElement} el
   * @param {number} minH
   * @param {number} maxH
   */
  function buildThemeFromTokens(el, minH, maxH) {
    const s = getComputedStyle(el);
    const get = (/** @type {string} */ prop) => s.getPropertyValue(prop).trim();

    const bg = get('--code-bg') || 'inherit';
    const text = get('--code-text') || 'inherit';
    const font = get('--code-font') || 'monospace';
    const fontSize = get('--code-font-size') || '14px';
    const lineHeight = get('--code-line-height') || '1.6';
    const gutterBg = get('--code-gutter-bg') || 'inherit';
    const gutterBorder = get('--code-gutter-border') || 'var(--elevation-border)';
    const lineNumColor = get('--code-line-number-color') || 'inherit';
    const selectionBg = get('--code-selection-bg') || 'rgba(0,0,0,0.1)';
    const cursorColor = get('--code-cursor-color') || 'currentColor';

    return EditorView.theme({
      '&': {
        backgroundColor: bg,
        color: text,
        fontFamily: font,
        fontSize,
        lineHeight,
        minHeight: `calc(${lineHeight} * ${fontSize} * ${minH})`,
        maxHeight: `calc(${lineHeight} * ${fontSize} * ${maxH})`,
      },
      '&.cm-focused': {
        outline: 'none',
      },
      '.cm-scroller': {
        overflow: 'auto',
        fontFamily: font,
      },
      '.cm-content': {
        caretColor: cursorColor,
        fontFamily: font,
        padding: '0',
      },
      '.cm-cursor, .cm-dropCursor': {
        borderLeftColor: cursorColor,
        borderLeftWidth: '2px',
      },
      '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
        backgroundColor: selectionBg,
      },
      '.cm-gutters': {
        backgroundColor: gutterBg,
        borderRight: gutterBorder || '1px solid #ddd',
        color: lineNumColor,
      },
      '.cm-lineNumbers .cm-gutterElement': {
        padding: '0 8px 0 4px',
        minWidth: '32px',
      },
      '.cm-activeLine': {
        backgroundColor: 'transparent',
      },
      '.cm-activeLineGutter': {
        backgroundColor: 'transparent',
      },
      '.cm-placeholder': {
        color: lineNumColor,
        fontStyle: 'italic',
      },
    });
  }

  onMount(() => {
    const extensions = [
      history(),
      keymap.of([...defaultKeymap, ...historyKeymap]),
      syntaxHighlighting(defaultHighlightStyle),
      buildThemeFromTokens(container, minLines, maxLines),
      contentAria.of(contentAttributes()),
      EditorView.updateListener.of((/** @type {import('@codemirror/view').ViewUpdate} */ update) => {
        if (update.docChanged) {
          internalUpdate = true;
          value = update.state.doc.toString();
          internalUpdate = false;
        }
      }),
    ];

    if (lineNumbers) {
      extensions.push(lnExtension());
    }

    if (placeholder) {
      extensions.push(phExtension(placeholder));
    }

    if (readonly) {
      extensions.push(EditorState.readOnly.of(true));
      extensions.push(EditorView.editable.of(false));
    }

    const langExt = getLanguageExtension(language);
    if (langExt) {
      extensions.push(langExt);
    }

    view = new EditorView({
      state: EditorState.create({ doc: /** @type {string} */ (value), extensions }),
      parent: container,
    });

    return () => {
      view?.destroy();
      view = null;
    };
  });

  $effect(() => {
    const ext = contentAttributes();
    view?.dispatch({ effects: contentAria.reconfigure(ext) });
  });

  // Sync external value changes into the editor
  $effect(() => {
    if (view && !internalUpdate) {
      const current = view.state.doc.toString();
      if (value !== current) {
        view.dispatch({
          changes: { from: 0, to: current.length, insert: /** @type {string} */ (value) },
        });
      }
    }
  });
</script>

<div data-ds="code-editor"
  class="code-editor {className}"
  class:code-editor--readonly={readonly}
  bind:this={container}
  data-language={language}
></div>

<style>
  .code-editor {
    border: var(--code-border);
    border-radius: var(--code-radius);
    overflow: hidden;
    background: var(--code-bg);
    transition: box-shadow var(--duration-instant) var(--easing-default);
  }

  .code-editor:focus-within:not(.code-editor--readonly) {
    box-shadow:
      0 0 0 var(--focus-ring-offset) var(--color-surface),
      0 0 0 calc(var(--focus-ring-offset) + var(--focus-ring-width)) var(--focus-ring-color);
  }

  /* CM6 places its own wrapper — let it fill the container */
  .code-editor :global(.cm-editor) {
    border-radius: var(--code-radius);
  }
</style>
