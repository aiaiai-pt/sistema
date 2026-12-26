# Changelog

All notable changes to `@aiaiai-pt/design-system` are recorded here. This
project follows [Semantic Versioning](https://semver.org): fix → PATCH,
feat → MINOR, breaking → MAJOR.

## [Unreleased]

## [0.83.0] — 2026-12-26

### Added

- **`Textarea` takes `autoGrow`, `maxRows`, `bare`, and bindable `element`**:
  - `autoGrow` (default `false`) automatically resizes the textarea to fit multiline
    content on both user input and programmatic value updates, clamping cleanly at
    `maxRows` (default `8`) with vertical scroll once exceeded.
  - `bare` (default `false`) removes the outer border, background, and padding so
    `<Textarea bare autoGrow rows={1} />` embeds cleanly inside chat and agent
    instruction composers without bypassing the design system.
  - Added `--textarea-max-height` token (`14rem`) in `tokens/components.css`.

## [0.82.1] — 2026-12-17

Accessibility fixes from the Atelier portal and admin (atelier#1885). No prop is removed
or renamed, and a host's own handlers and names are kept.

### Added

- **`MapPicker` takes `required`**: an asterisk on the label, as on `Input` and `Select`,
  and `aria-required="true"` on the address search box. The map canvas is
  `role="application"`, where ARIA does not allow `aria-required`; the search box (a
  `role="combobox"` textbox, the keyboard way to place the pin) carries it instead,
  without a native `required`, because a pin placed by a map click leaves the box empty.
  `ActionFormRenderer` passes `required` to every `geo` and `geometry` field's picker.
- **`Combobox` takes `ariaRequired` / `ariaInvalid`**, which set `aria-required` /
  `aria-invalid` on the input without the native `required` or an error line, for a box
  that is one way into a composite field (MapPicker's search).

### Fixed

- **`SiteHeader`'s mobile menu closes when a link in it is followed.** In a SPA host
  (SvelteKit client navigation) the menu stayed open over the new page, with focus inside
  it. A primary click on an `a[href]` in the panel now closes it and returns focus to the
  toggle. The host's own handlers on the link still fire. A modified or non-primary click,
  a `target` other than `_self`, a `download` link, a click the host cancelled
  (`preventDefault`) and a click on anything but a link keep it open. (`MegaMenu`, the
  desktop disclosure, already closed on a link click.)
- **`MapPicker` marks an invalid field `aria-invalid`** (WCAG 3.3.1, 4.1.2), on the map
  canvas and on the address search box, whenever it shows an error (the host's `error` or
  a geometry it cannot draw). It set neither before.

## [0.81.0] — 2026-12-16

Accessibility fixes the Atelier admin had been working around (atelier#1884,
atelier#1891). Every change is a default: no prop is removed or renamed, and a host that
passed its own names or styles sees them kept.

### Added

- **`DateTimePicker` takes `hourLabel` / `minuteLabel`; `ActionFormRenderer` passes
  `timeHourLabel` / `timeMinuteLabel`.** The hour and minute selects were named "Hour" and
  "Minute" in English on every page. Unset, they now follow the picker's `locale`: "Hora" /
  "Minuto" for Portuguese and Spanish, English otherwise. An `ActionFormRenderer` that
  passes `dateLocale` gets them in that language with no other change.
- **`CodeEditor` takes `ariaLabel`, `ariaLabelledby` and `ariaDescribedby`**, set on
  CodeMirror's editable `.cm-content` (the textbox a screen reader lands on) and kept in
  step when they change.
- **`MapDisplay`, `MapHeatmap` and `MapCluster` take `label`**, the map's accessible name
  (default "Map", "Heatmap", "Map with clustered markers"). An `aria-label` passed through
  still wins.
- **`Combobox` takes `optionsLabel`**, the option list's name when the field has no
  `label` (default "Options"; it was fixed English).

### Fixed

- **Form controls show the focus ring on a keyboard focus** (WCAG 2.4.7). `Input`,
  `Select`, `Textarea`, `MoneyInput`, `DatePicker`, `DateRangePicker`, `DateTimePicker`'s
  time selects, `Combobox`, `SearchInput` and `FilterPanel`'s selects dropped the outline
  and only darkened a 1px border, about 1.8:1, which a keyboard user cannot find. They now
  draw `--focus-ring-*` on `:focus-visible`; a mouse focus is unchanged. `OptionGrid`'s
  options drew nothing at all on focus: the focused option's card now shows the ring.
- **`FileUpload` is named by what it shows** (WCAG 2.5.3 Label in Name). A fixed English
  `aria-label="Upload files"` replaced the visible drop text, so a speech-input user could
  not say what they saw. The button is now named by its content (`dropLabel` or the
  children), including in every `ActionFormRenderer` file field. A host's `aria-label`
  still wins.
- **`JsonEditor` names its editor** (WCAG 4.1.2). The label and the help or error text
  pointed from a plain wrapper `div`, where they named nothing (axe
  `aria-prohibited-attr`), and CodeMirror's textbox had no name (axe
  `aria-input-field-name`, on every form with a JSON field). They now name and describe the
  textbox itself.
- **`MapDisplay` and `MapHeatmap` are named groups, not images.** They were `role="img"`
  around OpenLayers' zoom buttons, and an image's children are hidden from assistive
  technology (axe `nested-interactive`).
- **Secondary and muted text read 4.5:1 on every default surface** (WCAG 1.4.3).
  `--color-text-secondary` (neutral-600) read 3.73–4.41:1 on the surface, secondary and
  tertiary surfaces, and `--color-text-muted` (neutral-500) 1.96–2.32:1. Both now sit
  between neutral-600 and neutral-700 (5.14:1 and 4.68:1 at their lowest), muted still the
  lighter. Themes that set their own text colours are unchanged.
- **Decorative icons are hidden from assistive technology.** An icon a host renders into
  `Button` (beside a label, or icon-only with an `aria-label`), `Badge` (beside text),
  `EmptyState`, `FileUpload`, `BottomNavItem`, `MegaMenu` or `SidebarItem` (expanded, or
  collapsed with a `label`) sits in an `aria-hidden` wrapper, so an icon library's unnamed
  `svg role="img"` no longer fails axe `svg-img-alt`. Every inline SVG the components
  draw carries `aria-hidden="true"`. An icon-only `Button` with no name keeps its icon (the
  icon may be what names it) and logs a console warning.


### Added

- **`--color-accent-text` and `--color-accent-text-hover`: the accent as small text, apart
  from the accent as a fill.** A brand accent is clamped to 3:1 so it works as a fill, and
  the same token was painted as text, where it needs 4.5:1: a yellow brand's links were
  3.06:1 on white, and a theme could not darken them without recolouring every button,
  toggle and checkbox. `Link` (and its hover), prose links in `ContentBlock`,
  `CheckAnswers`' "Change" (and its hover), the `Toast` action, `NotificationBell`'s
  "mark all" and the `.text-primary` / `hover:text-primary` utilities now read
  `var(--color-accent-text, var(--color-accent))` (hover: `--color-accent-text-hover`,
  then `--color-accent-hover`). The DS defines neither token, so nothing changes until a
  theme sets them; fills, icons and the focus ring never read them (atelier#1881,
  WCAG 1.4.3).

## [0.79.1] — 2026-12-15

### Fixed

- **Opening `SiteHeader`'s mobile menu moves focus to its close button again.** In
  0.79.0 the opened panel inherited the closed panel's transition, so `visibility` eased
  in from `hidden` with the slide: the panel was still `visibility: hidden` when focus
  moved to the close button, the browser dropped it, and focus stayed on the toggle.
  Opened, the panel is now visible at once (`visibility 0s`); closing still slides out
  before it hides (atelier#1878, WCAG 2.4.3).

## [0.79.0] — 2026-12-15

### Changed

- **The `svelte` peer range is `^5.20.0`** (was `^5.0.0`). `Combobox` and `SealChip` use
  `$props.id()`, which Svelte added in 5.20; a host on 5.0–5.19 met the old range and
  failed to compile them (atelier#1878).

### Fixed

- **`SiteHeader`'s closed mobile menu leaves the tab order.** Closed, the panel was only
  slid off-screen, so its close button and every menu link took focus on every page at
  every width. It is now `inert` and, once the slide-out has played, `visibility: hidden`.
  Opening it moves focus to its close button, Tab stays inside while it is open, and every
  way of closing it (close button, scrim, Escape) returns focus to the toggle. Escape does
  nothing while it is closed (atelier#1878, WCAG 2.4.3). The Tab trap wraps on the last
  element that can really take focus (not a disabled button, a `tabindex="-1"` element
  or one not drawn; a `<summary>` counts), and a menu closed after the window widened
  past the breakpoint, where the toggle is hidden, hands focus to the banner instead of
  dropping it to `<body>`.
- **Map zoom buttons say what they do, at a target size a finger can hit.** OpenLayers'
  zoom buttons were named by their "+" / "–" glyph, with English tooltips, at about
  20.6px. `MapPicker`, `MapDisplay`, `MapCluster` and `MapHeatmap` take `zoomInLabel` /
  `zoomOutLabel` (default "Zoom in" / "Zoom out"), set as each button's `aria-label` and
  tooltip, and size the buttons to the new `--map-control-size` token (`--icon-size-xl`,
  above WCAG 2.5.8's 24×24 minimum) (atelier#1878).
- **A map's address search has a label.** `MapPicker`'s search box was named only by its
  placeholder, gone as soon as a person types. It now has a visible `<label>`,
  `searchLabel` (default "Search address"); `ActionFormRenderer` passes `mapSearchLabel`
  to every map field (atelier#1878, WCAG 3.3.2).
- **A form's maps name their zoom buttons in the host's language.** `ActionFormRenderer`
  takes `mapZoomInLabel` / `mapZoomOutLabel` and passes them to every map field's
  `MapPicker` (atelier#1878).
- **`Combobox` points only at what is on the page.** Its input named an active option that
  was not drawn while the list said "Searching…" (an async search keeps its last results
  as `items` while it fetches) or after a shorter list replaced it, and named its listbox
  while closed, when the list is not rendered: axe `aria-valid-attr-value`, critical.
  `aria-activedescendant` now names a drawn option only, `aria-controls` the listbox only
  while open, and ids come from `$props.id()`, the same in the server render and on
  hydration. Arrow keys no longer turn the active index into NaN on an empty list (which
  stuck until the next key typed), and grouped items are navigated in the order they are
  drawn (atelier#1878).
- **`DataTable`'s `caption` is a real `<caption>`.** It was an `aria-label` on the
  `<table>`. It is now the table's first child, visually hidden by default (the text, on
  an inner span, so the caption box is never clipped) or shown with `captionVisible`
  (default `false`). The `aria-label` is gone, so the table is named once
  (atelier#1878, WCAG 1.3.1).

## [0.78.2] — 2026-12-14

### Fixed

- **Evidence seal text is readable under the base theme.** `components.css` points
  `--seal-*-text` at the status fill (`--color-warning`, `--color-success`, `--color-info`),
  a non-text colour; under `base` that drew a seal's word at 2.81:1 (caution), 3.73:1
  (positive) and 4.34:1 (info) on its wash. The base theme now sets the seal text to its
  status `-text` roles (5.00–5.04:1 in light), and `base-theme-contrast.test.ts` checks
  every seal tone on its wash in light and dark. Other themes are unchanged.

## [0.78.1] — 2026-12-14

### Fixed

- **The base theme applies only under `[data-theme="base"]`.** 0.78.0 also claimed
  `:root`, so a page that imported `base.css` wore the base under any tenant's own
  `data-theme`, and its high-contrast block (`:root[data-contrast="high"]`) reached every
  theme. Every selector in `base.css` now names `[data-theme="base"]`, like every other
  theme; a host marks the page `base` for a tenant with no brand of its own. Values are
  unchanged. A test fails if any selector in the file reaches a page not marked base.

## [0.78.0] — 2026-12-14

### Added

- **A base theme, `tokens/themes/base.css`.** The white-label default for Atelier hosts
  ("Territory", petrol `#0f5466`). It applies at `:root` and under `[data-theme="base"]`,
  so it sits under any tenant's own `data-theme`, and a tenant's compiled delta wins over
  it. It sets surfaces, text, accent, status (each `-text` solved to 5:1 on its wash), the
  dark anchor, radius (6 / 10 / 16 px) and display type (−0.032em, 82% width), with a dark
  block for hosts that offer dark. `--font-sans` leads with `"Instrument Sans Variable"`,
  which the host loads. Every pair it draws is measured from the file by
  `tests/base-theme-contrast.test.ts`, text at 4.5:1 and non-text at 3:1. That includes
  the glass line around controls on the anchor (3.53:1, where the prototype's 20% white
  was 1.88:1), the focus ring on white, the sunken surface and the anchor (one colour,
  3.22:1 or more), and the contour line, held to 1.6–2.2:1. The brand-derived roles and
  the light neutrals are the Territory compiler's output for petrol, so compiling petrol
  gives exactly these values; the dark neutrals are the dark set re-hued to petrol. A
  host that does not import it sees no change.
- **Roles on the dark anchor:** `--color-brand-line`, `--color-field-glass`,
  `--color-field-glass-line`, `--color-field-cta` and `--color-on-field-cta`. Each
  defaults to the existing anchor roles, so other themes look as they did.
- **A categorical palette for charts.** `EChart` colours series (and pie slice) `i` from
  `--color-data-1` … `--color-data-8` when the theme defines them, cycling after the
  eighth; `ResultsChart` paints its bars in `--color-data-1`. Only `base` defines them,
  so every other theme keeps the accent ramp. `ChartTokens` gains `palette`,
  `seriesColor` takes it as an optional third argument, and `readPalette` reads it.
- **Display width:** `--type-display-stretch`, `--type-display-xl-stretch` and
  `--type-display-2xl-stretch` (default `normal`), read by the `.type-display*`
  utilities, `Hero`'s title, and the value of `StatCard` and `KpiRegister` (through
  `--stat-value-stretch`).
- **`--table-row-selected-bg`.** `DataTable` paints a bulk-selected row from this
  component token instead of a fixed `--color-accent-subtle`. It defaults to
  `--color-accent-subtle`, so other themes look as they did. A theme whose accent is red,
  orange or amber can set a neutral, so selection does not read as a status.
- **Control boundaries at 3:1 in `base` (WCAG 1.4.11).** An input, a checkbox and a
  secondary button are found by their border alone. In `base`, `--input-border`,
  `--checkbox-border` and `--button-secondary-border` take a petrol-hued line, `#7a898f`:
  3.62:1 on the surface, 3.38:1 on the secondary surface and 3.12:1 on the sunken one.
  In dark it is `#65757a`: 3.84 / 3.52 / 3.13. Before, they sat at 1.28–1.63:1 on the
  surface. The line keeps the width of `--elevation-border`. `--input-border-focus` sits a
  2:1 step past it (`#4b595f`, 7.26:1; dark `#9aabb0`), because an input shows focus only
  by swapping its border. `EmptyState`'s secondary action drew its own hairline. It now
  reads `--button-secondary-border` (the same value by default) and follows. The hairline
  `--color-border` is unchanged. Under `data-contrast="high"`, `base` hands these borders
  back to `--elevation-border`, so high contrast still draws them in black or white.
- **The selected row in `base` is the sunken surface.** `base` sets
  `--table-row-selected-bg` to `--color-surface-tertiary`. Selection reads as the checked
  box plus the sunken fill, and the open row keeps its accent edge.

### Fixed

- **`SiteHeader`'s closed menu panel draws nothing.** The panel stays rendered while
  closed, parked off-canvas, and it carried its overlay shadow there. The shadow's blur
  bled back into the viewport as a haze along the right edge of every page with a
  `menu`: about 10 px under the default theme and about 50 px under `base`. In Chrome at
  1280 px, the edge pixel of a white page was 236 and 230 respectively; it is now 255.
  The closed panel is now `visibility: hidden` and casts no shadow. Visibility and the
  shadow ride the slide's transition, so closing still slides out. A visible closed panel
  also kept its close button in the tab order; it no longer does. No other off-canvas
  component had the pattern: `Panel`, `Modal`, `Popover`, `CommandPalette`, `MapPopup`
  and `MegaMenu` render only while open, and `ServiceNavigation`'s list is
  `display: none` while closed.

### Known issues

- **Control boundaries in the other themes are below 3:1.** This release does not change
  them. `--input-border` and `--button-secondary-border` go through
  `--elevation-border` (the hairline) and `--checkbox-border` goes through
  `--elevation-border-strong`. On the surface, input and secondary button / checkbox are:
  - Sistema's default and `aiaiai`: 1.29:1 / 1.74:1;
  - `branded-example`: 1.32 / 1.97;
  - `valongo`: 1.37 / 2.07;
  - `ubp`: 1.42 / 2.45.

  `bespoke-example` draws no border at all. WCAG 1.4.11 asks for 3:1 on a control's only
  boundary. A theme fixes this by setting those three tokens, as `base` does.

## [0.77.0] — 2026-12-14

### Added

- **`Calendar` says "+N more" in its reader's language.** `overflowLabel` (a function of
  the count) replaces the fixed "+N more" under a busy month square, and
  `viewToggleAriaLabel`, `monthViewAriaLabel`, `weekViewAriaLabel` and `dayViewAriaLabel`
  replace the four fixed English names a screen reader heard. A host that passes none sees
  no change. Found by an Atelier walk in Portuguese (westeuropeco/atelier#3459).

## [0.76.0] — 2026-12-12

### Added

- **`NotificationBell` speaks its reader's language.** `label`, `markAllReadLabel`,
  `emptyHeading` and `emptyBody` replace its fixed English words, and `locale` tells the
  times in that language ("há 5 min"). A host that passes none sees no change.

### Fixed

- **A time between the minute steps shows.** `DateTimePicker` offered only stepped minutes
  (`minuteStep`, 5 by default), so a value at 13:29, written by an API or another client,
  opened with an empty minute box. The value was kept; only the box was blank. The minute is
  now offered as its own option, in its place among the steps (atelier#1274).

## [0.75.2] — 2026-12-11

### Fixed

- **A chart no longer draws a missing value as 0.** `SeriesData.data` takes `null`, and
  `toSeriesData` keeps an absent, null or blank cell as `null` instead of turning it into
  0. `EChart` breaks the line there, and the tooltip and the tables of `EChart` and
  `ResultsChart` say "—". A station that did not measure one night read as a night of
  0 dB(A). Text that is not a number still reads as 0.

## [0.75.1] — 2026-12-08

### Fixed

- **`MetaLine`: a fact longer than the line wraps as text.** Each fact was an inline
  flex row, so a long value (a record's full address) squeezed its key into a
  two-line column beside a two-line value. A fact now flows as text and wraps under
  itself; the key stays whole, apart from its value by a space plus
  `--meta-line-key-gap`.
- **`MetaLine` reads as a caption that stays legible.** Facts are set apart by space
  (`--meta-line-gap`, now `--space-md`) instead of a dot, so a wrapped line never ends
  on a separator. The line is a caption (`--meta-line-size: --type-caption-size`), a
  step below the label of what it describes; keys are `--color-text-secondary` and
  values `--color-text`, so it holds AA in every palette (muted text measured 2.5:1 on
  the default palette). A `code` fact uses `--font-mono` directly, so it reads as an
  identifier even in a host that re-points `--type-data-font` to its body face.

## [0.75.0] — 2026-12-08

### Added

- **`MetaLine`: a quiet line of short facts under what it describes (#168).** Where a number
  comes from, when its data last changed, when it was read: `items` of
  `{ key?, value, datetime?, code? }`, separated by a dot and wrapping whole, with an
  optional trailing `link` drawn as a `Link`. A fact without a value says nothing, a
  line with nothing to say draws nothing, a `datetime` fact is a `<time>`, and a `code`
  fact is set apart as code. Tokens: `--meta-line-*`.
- **White-label brand tokens, CSS cascade layers, `SiteHeader`, and `SurfaceContext` (#169).**
  Added `tokens/layers.css`, brand semantic tokens in `tokens/semantic.css`, white-label
  `SiteHeader` support, and `SurfaceContext` in `@aiaiai-pt/widget-system@0.4.0`.

## [0.74.0] — 2026-12-08

### Added

- **Deterministic UI conformance subpaths (`@aiaiai-pt/design-system/stylelint`, `@aiaiai-pt/design-system/eslint`) and `data-ds` root markers (#165).**
  Promoted `aiaiai/token-roles` + strict-value Stylelint config to `./stylelint`, published the `svelte-eslint-parser` `no-raw-ds-primitives` AST plugin at `./eslint`, and emitted deterministic `data-ds="<kebab-name>"` root attributes across exported DS components.
- **`FeedView` calendar support (#166).** Allowed `calendar` in the `FeedView` allowlist and forwarded `filterParams` on calendar `dataUrl`.

### Fixed

- **A form's map search reads in the host's language (#164).** The address search in
  every `ActionFormRenderer` map field (`geometry` point or shape, legacy `geo`)
  said "No results found" and "Searching…" in English whatever the host passed:
  the renderer's `noResultsLabel` / `searchingLabel` reached its reference
  pickers only. It now forwards them to each `MapPicker`, which takes them as
  `searchNoResultsLabel` / `searchingLabel` and hands them to its search box.

## [0.73.0] — 2026-12-08

### Added

- **`ActionFormRenderer`: `datePlaceholder`, `dateTimePlaceholder`**. A host names what an
  empty date field and an empty date-and-time field read; until now they read "Select date"
  and "Select date and time" in every language. Unset, the pickers keep their own defaults.

## [0.72.0] — 2026-12-07

### Added

- **`ActionFormRenderer`: `object_type_by_param`**. A row picker whose target type another
  parameter chooses ("a person or a team?", then "who?"):
  `{ type: "object_reference", object_type_by_param: { param: "agent_type", types: { person: "user", organization: "organization" } } }`.
  The picker searches and hydrates the type the sibling's current value names, through the
  existing `searchEntities` / `hydrateEntities` props (no new host prop). It is disabled until
  the sibling names a type, and when the sibling changes the pick, the results and the labels
  of the other type are dropped. A declared `object_type` or relationship target still wins.

## [0.71.0] — 2026-12-07

### Added

- **`MapCluster` `clusterLabel(count)`**. The hover tooltip of a cluster of several markers
  read "N items" in English whatever the host's language. A host now names it, as it already
  does for the pile chooser with `pileLabel`. Default unchanged.

## [0.70.2] — 2026-12-06

### Fixed

- **`Combobox` with `onsearch` asks for its options when it opens**. `onsearch` fired only
  once the person typed, so an async picker over a populated list opened on the "no results"
  label. An empty list now calls `onsearch('')` when it opens with an empty query, once per
  opening; a list the parent already filled is left alone (`GeoSearch` keeps its entry).
  `MultiSelectCombobox` inherits it.

## [0.70.1] — 2026-12-06

### Fixed

- **`MapCluster` reports the pointer leaving the map**. `onhover` fired with `null` only on a
  pointer move over empty map; a pointer that left the map straight from a marker sent
  nothing, so a host kept that marker hovered and the tooltip stayed. The map now hides the
  tooltip and fires `onhover(null)` on `pointerleave` (once, only when a marker was hovered).

## [0.70.0] — 2026-12-06

### Added

- **`DataTable` active row + row hover: `active_row_key`, `on_row_hover`**. `active_row_key`
  (controlled, `string | null`) marks one row with `aria-current="true"`, a surface-tertiary
  background and an accent inset bar; it is not selection (checkbox and `selected_rows` are
  unchanged, and both states coexist). `on_row_hover` fires with the row object on pointer enter or
  focus-within, `null` on leave, at most once per row change. Both work in responsive card mode.
  New component token `--table-row-active-bg` (default `var(--color-surface-tertiary)`).

## [0.69.0] — 2026-12-06

### Added

- **`MapCluster` list-sync API: `highlightedId`, `onhover`, `onviewchange`**. Three props a host
  needs to keep a map and a side list in sync. `highlightedId` (controlled, `string | null`) draws
  the matching marker in the existing active style and distinguishes its cluster; `onhover` fires
  with the marker's data when the pointer enters an unclustered marker and `null` when it leaves (at
  most once per change, pointer only); `onviewchange` fires `{ extent, zoom }` after the user
  finishes panning/zooming and once after the initial fit, with the extent in EPSG:4326 lon/lat
  degrees. All three are optional; absent props preserve today's behaviour byte-identically.

### Fixed

- **`NotificationBell` badge covers icon on multi-digit counts**. The unread badge was anchored by
  its inline-end edge (`right: -2px`), so a two-digit count grew leftward across the bell icon and
  a three-character count ("99+") covered it entirely. Switched to `inset-inline-start: 50%` so the
  badge's start edge is pinned at the icon center and extra digits extend outward, in both LTR and
  RTL. Replaced hardcoded `-2px` offset with `calc(-1 * var(--space-2xs))`.

## [0.68.1] — 2026-12-05

### Fixed

- **`SearchInput` `clearLabel`** (#153). Added optional `clearLabel` prop so hosts can localize the
  clear button's `aria-label` instead of hardcoding English `"Clear search"`.

## [0.68.0] — 2026-12-04

### Added

- **`MapPopup` `closeLabel`; `MapCluster` `closeLabel`** (atelier#2838 batch 5). MapPopup named its
  close button "Close" in every language, so every map popup (a host's marker card, MapCluster's
  pile chooser) announced English on a Portuguese page. `closeLabel` (default "Close", as Modal and
  SealChip) names it; MapCluster forwards its own `closeLabel` to the pile chooser. A `popup`
  snippet composes its own MapPopup and passes `closeLabel` there. MapPicker renders no popup.
- **`ActionFormRenderer`: a point picker's `ui_schema.map.address_field`** names the parameter its
  resolved address fills (atelier#2838 batch 4 `D1:location-create:picked-address-not-kept`). The
  sibling-address convention filled only a parameter keyed exactly `address`; Atelier's core
  location keeps its address in `location_full_address`, and the Atelier BFF and console already
  send `ui_schema.map.address_field: location_full_address` (the a6 assets sheet declares it), so
  "New location" showed the reverse-geocoded address in the picker's search box and created the
  place with no address. Declared, the address fills that field instead of `address`; undeclared
  (absent, blank, not a string) it is `address`, as before. A field the form does not render gets
  nothing, the person can still edit the filled value, and a declared field with
  `fill_from_map: false` is never written (0.66.0's opt-out holds). Both point branches
  (`geometry` point mode, legacy `geo`). Reader: `mapAddressField` (`action-form-renderer-widgets`).
- **`MapCluster` `pileLabel`** (`(count) => string`, default `` `${count} items here` ``): names the
  chooser a pile of markers opens (below), for a host's language.
- **`--map-pile-list-max-height`** (240px): the pile chooser's list scrolls past it.
- **`MapPicker` `searchPlaceholder`; `ActionFormRenderer` `mapSearchPlaceholder`** (atelier#2838
  RC6, B3-01). The picker's address search box read "Search address or place..." in every
  language: the placeholder was written into MapPicker, and the renderer could not pass one, so
  the Atelier console's Portuguese "Ponto" field showed English. MapPicker's `searchPlaceholder`
  (default the same English) is its GeoSearch placeholder; the renderer's `mapSearchPlaceholder`
  reaches it on every map field (`geometry` in point or shape mode, legacy `geo`). Unset →
  today's English.
- **`ActionFormRenderer` `dateLocale` and `dateFormat`; `DateTimePicker` `dateFormat`**
  (atelier#2838 RC21, B17a-01). The renderer gave its date pickers no locale and no format, and
  DateTimePicker never applied the `displayFormat` it declared, so every form date read
  `dd/MM/yyyy`: the Atelier lifecycle drawer's "Effective date 04/12/2026" beside console dates
  written "4 Dec 2026", though the console already passed both props. The renderer now forwards
  `dateLocale` (a date-fns Locale: month and weekday names, week start) and `dateFormat` (a
  date-fns pattern; `"PP"` is the locale's medium date, "4 Dec 2026") to every `date` and
  `datetime` field; DateTimePicker forwards `dateFormat` to its DatePicker. All unset → today's
  display (`dd/MM/yyyy`, enUS). DateTimePicker's `displayFormat` stays accepted and is marked
  deprecated: it was never applied (the time has its own selects).

### Fixed

- **No map zooms past what its tiles serve** (atelier#2838 RC12, B13-02). `MapCluster`,
  `MapDisplay`, `MapPicker` and `MapHeatmap` built their Views with no `maxZoom`, so OpenLayers'
  default 28 let a person (and a pile's zoom-per-click) go 9 levels past the OSM tiles' 19: the
  upscaled base map was one flat colour, no streets, no labels. Every View is now capped at the
  tile source's own max zoom (`tileMaxZoom`, map-utils.js: OSM 19, a Stadia layer's, an `xyz`
  source's declared `maxZoom`), never widened past OpenLayers' 28.
- **A pile of markers at one place opens every member, not member 0** (atelier#2838 RC12,
  B13-02). `MapCluster` zoomed a pile 2 levels per click until max zoom, then opened
  `clustered[0]`: of three assets in one place, two were unreachable from the map. A cluster
  zooming cannot split (members less than 1 m apart, at any zoom; or any cluster at max zoom,
  where a zoom did nothing) now opens a chooser in the click overlay: a heading (`pileLabel`) and
  one button per member, by `label` else `id`, focus on the first. The pick opens that member's
  `popup`, or fires `onclick` with it; Escape, the close button or a click on the empty map
  dismiss it. A cluster that zooming can split still zooms 2 levels. `clusterClickPlan`
  (map-utils.js) is the decision. Every consumer gets the chooser: today's behaviour was the
  defect for everyone.
- **`MapCluster` bubbles never overlap** (atelier#2838 RC13, `D7:dashboard-map:overlapping-clusters`). A
  bubble's radius is `--map-cluster-radius` plus one px per member up to 20 (36 px at the shipped
  token, a 72 px disc), but markers clustered at 40 px and each bubble sat at its members'
  centroid, so neighbouring counts merged into one blob. The Cluster source now gets
  `clusterSpacing(distance, maxRadius)`: `distance` is floored at the largest bubble's diameter
  (a wider request is kept) and `minDistance` holds each bubble near its seed marker, which
  OpenLayers keeps more than `distance` apart, so two bubbles are always at least two radii apart
  (proved over the real OL Cluster in `tests/map-cluster-spacing.test.ts`). It is re-derived on a
  theme change. This changes every consumer's map on purpose: the overlap was the defect for
  everyone; a bubble now sits at or near its first member rather than at the centroid.

## [0.66.0] — 2026-12-03

### Added

- **`ActionFormRenderer`: a parameter can opt out of the sibling-address fill.** A parameter
  keyed `address` that declares `fill_from_map: false` is never written by the map: not by a
  search pick, not by a map click's reverse geocode, and never over what the person typed.
  Both shapes count: top-level on the parameter (a form contract's field summary) and
  `ui_schema.fill_from_map` (a declared action's raw parameter). Without the flag (or with
  `fill_from_map: true`) the convention is unchanged. Atelier A5
  keys the statement's address "as the person said it" `address`; the geocoder's text was
  saved as the person's own words, and a pin placed after typing overwrote them (atelier#2905,
  owner ruling D38).
- **`MapCluster` markers take their own `color`.** A marker's `color` (any CSS colour
  expression, a token such as `var(--color-info)` included) fills that plain marker's dot,
  resolved against the map and re-resolved on a theme change; new map style `markerOf(color)`.
  No `color`, or one that resolves to nothing visible, keeps `--map-marker-fill`. Pins (`pin`
  text) and clusters of many are unchanged. A per-marker `color` now wins over a host's
  `--map-marker-fill` override for that marker.

### Fixed

- **`GeoSearch` options are the address alone.** Each result showed its raw OpenStreetMap
  feature type (`type`, or `class` when the type is `yes`) as a second line: always English,
  an enum value ("pedestrian", "city"). The forward-search options and the reverse-geocoded
  entry now carry the address only (atelier#2905).
- **`GeoSearch` reverse-geocodes at the endpoint beside its `/search`.** It built the reverse
  URL by replacing the FIRST `/search` in the geocoder URL, so a route such as
  `/bff/search_app/public/geocoder/search` reverse-geocoded at
  `/bff/reverse_app/public/geocoder/search`, and a host named `search.example` became
  `reverse.example`. Only a trailing `/search` segment becomes `/reverse` (atelier#2905).
- **`MapCluster` drew every marker in one colour.** It never read a marker's `color`, so
  Atelier's "New" occurrence pin was the accent while its "New" badge is blue (atelier#2905).
- **`MapCluster`'s hover tooltip stayed up under an open popup.** Clicking a pin opened its
  popup and left the tooltip shown beneath it (its text stuck out on both sides of the card),
  and every move over the pin showed it again. Opening a popup hides the tooltip; while it is
  open, hovering that marker, or the pile it sits in, keeps the tooltip hidden; other markers
  keep theirs, and the marker's tooltip returns once the popup closes (atelier#2905).
- **Sidebar items squashed when the nav overflows.** `.sidebar-nav` is a scrolling flex column,
  and neither `SidebarItem` nor `SidebarSection` set `flex-shrink: 0`, so with more items than
  fit every row shrank to its text before the nav scrolled (rows at about 19 px instead of
  `--nav-item-height`). Both now keep their height and the nav scrolls (atelier#2905).
- **`MapPopup`'s close button sat over the title.** It is positioned at the top inline-end
  corner and the content reserved no room for it, so the "×" covered the title's last letter.
  With `onclose`, the content now keeps clear of the button (its width plus its inset) on the
  inline-end side, and the button sits at `inset-inline-end`, so right-to-left popups match.
  Without `onclose` the content keeps its full width (atelier#2905).
- **`MapDisplay` carries the tile attribution and a zoom control.** It built its map with
  `controls: []`, so a read-only OSM map showed no "© OpenStreetMap contributors" notice (OSM's
  tile policy requires it) and no zoom buttons. It now keeps OpenLayers' default controls, as
  `MapPicker`, `MapCluster` and `MapHeatmap` do. Consumers already import `ol/ol.css` for those
  (atelier#2905).

## [0.65.0] — 2026-12-03

### Added

- **`--color-<status>-text`** (`destructive`, `success`, `warning`, `info`): the status hue for
  small text — badges, chips, inline status words. The status colours are tuned as fills and
  large UI (ubp.css itself marks light success and warning "large UI only"); the -700 step
  reads as the same status and clears 4.5:1 on its own subtle wash and on the surface. In dark
  schemes the role follows the lifted -400 colours, which already clear it.
- **`--color-text-on-destructive`**: text on a destructive fill. Light schemes follow
  `--color-text-on-accent`; the dark layer gives it a dark value, because there the red-400
  fill is light. UBP dark pins steel-900, as it does for text on accent.
- **`--badge-<status>-text` / `--badge-<status>-bg`** for `info`, `success`, `warning`,
  `error`, beside the existing neutral pair, so a theme can tune a badge like the evidence seal.
- **`tests/status-text-contrast.test.ts`**: status text on its wash and on the surface, every
  Badge variant, and the destructive fill at rest and on hover, in every shipped theme and
  scheme (generic, aiaiai, branded-example, bespoke-example, ubp, valongo × light, dark).
  It resolves `color-mix()`, so dark washes are measured rather than skipped.

### Fixed

- **Badge words failed AA at badge size.** UBP light: warning 2.83:1, success 3.15:1, error
  4.41:1; generic light: warning 3.06:1, success 4.03:1, neutral 3.73:1; UBP dark: neutral
  4.04:1. Status variants now use the status text role; the neutral badge uses `--color-text`
  (secondary text is AA on base surfaces but not on the tertiary pill).
- **Dark destructive fills.** Neither dark layer set `--color-destructive-hover`, so dark kept
  light red-700: dark text on it was 2.75:1 on hover (ubp, valongo), and white text on the
  red-400 fill was 2.68:1 at rest (generic, aiaiai, both example themes). Dark now hovers to
  red-300 with dark text (9.07:1 measured in a UBP dark host; was 2.75:1).
- **CaminhoStateChip, ConsentManager, VotingWidget** used a status fill colour as text; they
  use the status text role.
- **OptionGrid option names are labels.** `.option-label` pointed at `--type-data-font`
  directly, so the 0.x move of the label role to sans (typography ADR) never reached it; it now
  takes `--type-label-font` and `--type-label-weight`. Typed input values keep the data font,
  as that ADR decided.

## [0.64.1] — 2026-12-03

### Fixed

- **`ActionFormRenderer` renders no `<form>` inside a host's form.** With `hideSubmit` (the host owns
  submit, and so its own `<form>`), the fields now sit in a labelled `role="group"`; without it the
  renderer keeps its labelled `<form>`. A `<form>` inside a `<form>` is invalid HTML: the browser drops
  the inner one when it parses the server's HTML, and every Atelier create and edit page failed to
  hydrate ("Failed to hydrate: HierarchyRequestError", `node_invalid_placement_ssr: <form>`), so the
  page re-rendered under the person's first click (atelier#2905).

## [0.64.0] — 2026-12-03

### Added

- **`ActionFormRenderer` shows a parameter's help line.** A parameter's `hint` (the
  form-surface.v1 field summary's, already in the reader's language) is now the field's help
  text: the DS component's own `help` slot for every field kind (text, number, currency,
  textarea, slug, json, date, datetime, enum, yes/no, single and multi reference, and the three
  map fields), and a line in the field-help style (`--input-help-*`) under a Toggle or a file
  field, which have no slot. An error on the field takes the slot, as before; a select's
  loading and no-options messages keep it. No `hint` (or a blank one) renders exactly as
  before. Atelier A5's "New occurrence" declares what a citizen reference looks like and the
  line never reached the person (atelier#2905).

## [0.63.1] — 2026-12-01

### Fixed

- **MapPicker: a create form's first click fills the address again.** 0.63.0 stopped the
  reverse geocode of a picker's *initial* value from reaching `onaddress` (an edit form
  overwrote its stored address on open), but took the first value it ever saw for the initial
  one. A create form opens with no value and its host (`ActionFormRenderer`) feeds the
  clicked point straight back as `value`, so the click's own reverse geocode was dropped and
  the sibling `address` never filled (Atelier A5 on DEV, 2026-12-01). A value is now initial
  only if it arrived before the person placed a point (a map click, a search pick or
  geolocation); edit forms keep their stored address until the person moves the pin.

## [0.63.0] — 2026-12-01

### Added

- **`ActionFormRenderer` geocodes against the host's geocoder.** Every map
  field the renderer mounts (a `geo` param, a `geometry` param in point mode
  and in every shape mode) passed no `searchProviderUrl`, so its `GeoSearch`
  always called public Nominatim from the browser, even in a host that runs
  its own geocoder. New prop `geocoderUrl`: a Nominatim-compatible `/search`
  URL forwarded as `searchProviderUrl` to every `MapPicker`. Reverse
  geocoding uses the same base with `/reverse`. A parameter may declare its
  own in `ui_schema.map.geocoder_url` (new helper `mapGeocoderUrl`), and the
  renderer's `geocoderUrl` wins over it, because which geocoder the browser
  may call is the host's policy. If neither is set, the default (public
  Nominatim) is unchanged.
- **The sibling-`address` convention now covers `geometry` point params.**
  When the form declares a parameter keyed `address`, the address the person
  settles (a search pick, or the reverse geocode of a map click) now fills it
  for a `geometry` param in point mode as well as for the legacy `geo` param.
  Both use one shared handler. Shape-mode pickers do not fill it, because a
  search there only pans the map.
- **`GeoSearch` `onresolved` gets a second argument** that says which path
  resolved the address: `{ source: "reverse", coords }` or
  `{ source: "pick" }`. The first argument is unchanged.

### Fixed

- **`MapPicker` no longer fires `onaddress` for the pin a form opens with.**
  It reverse-geocoded its initial `value` and passed the result to
  `onaddress`, which broke its own documented contract ("search pick or
  reverse geocode of a map click"). With the sibling-`address` convention,
  every edit form that opened with a stored pin replaced the stored address
  with the geocoder's text, and a submit then saved it. The initial reverse
  geocode now only fills the search box.

## [0.62.0] — 2026-11-27

### Added

- **`Pagination` speaks the host's language** (atelier#2674, run-2 review R49).
  A Portuguese console printed "1 total" under its lists: the summary and the
  navigation's accessible names were English literals. New props, each
  defaulting to today's English text: `totalLabel(total)` (cursor summary),
  `rangeLabel(start, end, total)` (offset range), `rowsPerPageLabel`,
  `previousPageLabel`, `nextPageLabel`, and `locale` (BCP 47, for the counts).

## [0.61.2] — 2026-11-27

### Fixed

- **`EChart` / `chart-option`: hovered bars, slices, and points no longer
  disappear on emphasis** (atelier#1966). `seriesColor`, `mutedColor`, and the
  `bandArea` fallback previously emitted CSS Color 5 `color-mix(in srgb, ...)`.
  Canvas 2D drew that at rest, but ECharts 6 / ZRender computes hover
  (`emphasis`) fills in JS via `zrender/lib/tool/color.lift()`, which cannot
  parse `color-mix(...)` and returned `undefined` — rendering hovered series
  items invisible. `withAlpha()` now emits ZRender-safe `rgb()`/`rgba()`,
  `EChart.svelte` resolves CSS Color 4/5 tokens (such as dark-scheme
  `--chart-band-bg`) before passing them to ECharts, and `axisPointer` uses a
  subtle token-driven wash (`withAlpha(tokens.textSecondary, 0.08)`).
- **`EChart` accessible data table**: right-aligned numeric column headers
  (`.echart-table thead th:not(:first-child)`) above their right-aligned values,
  and replaced the stale `--color-text-primary` CSS variable reference with the
  live `--color-text` token.

## [0.61.1] — 2026-11-21

### Fixed

- **`ActionFormRenderer`: a choice field with no declared default starts
  empty** (atelier#2838). An `enum`/`select` parameter without a
  `default_value` used to mount on its FIRST option, so the form showed and
  submitted a value nobody chose (Atelier staff creates wrote untouched
  `location_level: "building"`, `asset_nature: "digital"`, …). It now shows the
  placeholder and holds `""` in the value bag; a required one keeps submit
  disabled until the person picks. A declared `default_value` still
  pre-selects. Consumers that relied on the implicit first option must declare
  that option as the parameter's `default_value`.

## [0.61.0] — 2026-11-19

### Added

- **Map display height tokens** (atelier#2838): `--map-display-height-sm`
  (200px, a map inside a detail field) and `--map-display-height-md` (280px, a
  map section on a page). Hosts size `MapDisplay` with
  `height="var(--map-display-height-sm)"` instead of a hardcoded px value.

## [0.60.0] — 2026-11-19

### Added

- **`ActionFormRenderer` geometry by declared type** (atelier#2838,
  contract with atelier#2998). A `geometry` parameter may carry
  `geometry_type`, the GeoJSON type name its field declares (`Point`,
  `MultiPoint`, `LineString`, `MultiLineString`, `Polygon`, `MultiPolygon`,
  `GeometryCollection`; GeoJSON's own spelling). The renderer picks the
  picker from it and stores a GeoJSON value of EXACTLY that type:
  - absent or `Point` → the point picker over a GeoJSON Point (unchanged);
  - `Polygon`, `MultiPolygon`, `MultiPoint`, `LineString`,
    `MultiLineString` → the matching MapPicker shape mode; removing every
    shape stores `null`;
  - anything else (incl. `GeometryCollection`, wrong case) → a loud
    field-level "Unsupported geometry type X" alert and NO picker — never a
    silent point. Override the copy with `unsupportedGeometryLabel`.
  - An existing value of another type fails loud on the field ("expected a
    GeoJSON MultiPolygon, got Polygon"), as the Point path already did.
  - `geometryLabels` forwards translated toolbar/instruction labels to the
    shape-mode pickers.
- **`MapPicker` shape modes**: `multipoint`, `linestring`,
  `multilinestring`, `multipolygon` join `point` and `polygon`. Shape modes
  take and report a GeoJSON geometry of exactly their type through the new
  bindable `geometry` prop and `ongeometry` callback (polygon rings wound
  per RFC 7946; `null` when no shape is left; a `geometry` of another type
  shows as the field error). They add a drawing toolbar (`--map-toolbar-*`
  tokens; clear, and in multi modes a live count + delete selected),
  click-to-select, vertex dragging (alt+click removes a vertex), and keys
  on the focused map (now in the tab order in shape modes): Enter finishes
  a sketch, Escape cancels it or deselects, Backspace removes the last
  sketched vertex, Delete removes the selected shape. A new sketch in a
  single mode replaces the current shape only on completion. New labels:
  `deleteSelectedLabel`, `clearLabel`, `toolbarLabel`, `countLabel`,
  `instructionsLabel` (shown as the help text when no `help` is given).
  `point` mode is unchanged; `polygon` keeps firing `onchange(outerRing)`.
- **`MapDisplay` renders any GeoJSON geometry** through the new reactive
  `geometry` prop: Point, MultiPoint, LineString, MultiLineString, Polygon,
  MultiPolygon, and a recursive GeometryCollection (every leaf drawn). The
  view fits the geometry's extent; a lone point (incl. a
  `GeometryCollection[Point]`) is centred at `zoom`. A value arriving after
  mount is drawn then. `marker` / `polygon` are unchanged and may coexist.
- **`geoGeometry(value)`** (`@aiaiai-pt/design-system/renderer/display`):
  validates any GeoJSON geometry (well-formed coordinates, closed rings,
  non-empty collections; a Feature is not a geometry) and returns it, or
  `null` so the host keeps its own fallback. `geoPoint` keeps its
  point-only contract.
- **`map-geometry`** (`@aiaiai-pt/design-system/components/map-geometry`):
  the pure mode table and `modeForGeometryType`, `composeGeometry`,
  `decomposeGeometry`, `isGeoJsonGeometry`, `geometryLeaves`.
- **Tokens**: `--map-selection-fill`, `--map-selection-stroke`,
  `--map-selection-stroke-width` (the selected drawn shape).

### Fixed

- **`ActionFormRenderer` clears reach the wire.** A field set to `null`
  (a removed geometry, a cleared single relationship or json field) fell
  back to its `default_value` in the payload, so an edit form re-sent the
  prefilled value instead of the clear. An explicit `null` now rides as
  `null`; only a never-seeded key falls back.

## [0.59.0] — 2026-11-16

### Added

- **`SidebarItem` collapsed abbreviation.** New props: `abbr` (string)
  shows a short text (e.g. the first letter) when the sidebar is collapsed
  and no icon snippet is given; `label` (string) provides the full
  accessible name as `aria-label` and `title` on the collapsed link/button.
  When expanded, `children` are the visible name and no `aria-label` is
  added. When an `icon` snippet is present, `abbr` is not rendered (icon
  takes precedence). No behaviour change for existing consumers that do
  not pass the new props.

  - **`SidebarSection` when collapsed:** renders nothing (no divider).
    A column of abbreviation letters needs no section headers. Unchanged.

## [0.58.0] — 2026-11-16

### Added

- **`ActionFormRenderer`**: `requiredFieldsMessage` — the a11y hint shown
  when the submit button is disabled because required fields are empty
  (default "Fill in all required fields to submit."). The consumer can
  translate it for non-English locales.
- **`Calendar`**: `prevAriaLabel`, `nextAriaLabel` — the aria-labels on
  the month/week/day navigation buttons (defaults "Previous"/"Next").
  These are screen-reader names, not the visible text (which was already
  covered by `todayLabel`/`monthLabel`/`weekLabel`/`dayLabel` in 0.57.0).

## [0.57.0] — 2026-11-15

### Added

- **Consumer-overridable label props for i18n** (atelier#2672 L4). Every
  hard-coded user-visible English string in the DS now has a per-string prop
  with the current English as the default, so consumers can pass translated
  values without a DS release. No consumer changes behaviour.

  - **`Combobox`**: `noResultsLabel`, `searchingLabel`.
  - **`MultiSelectCombobox`**: `noResultsLabel`, `searchingLabel`,
    `removeLabel`, `requiredLabel` (forwarded to Combobox / Tag).
  - **`Pagination`**: `prevLabel`, `nextLabel`.
  - **`FilterPanel`**: `allLabel`, `clearLabel`, `booleanYesLabel`,
    `booleanNoLabel`.
  - **`FileUpload`**: `dropLabel`.
  - **`Calendar`**: `todayLabel`, `monthLabel`, `weekLabel`, `dayLabel`.
  - **`Modal`**: `closeLabel` (aria-label on close button).
  - **`Tag`**: `removeLabel` (aria-label on remove button).
  - **`ActionFormRenderer`**: `requiredLabel`, `selectPlaceholder`,
    `loadingOptionsLabel`, `noOptionsLabel`, `booleanYesLabel`,
    `booleanNoLabel`, `fileReplaceLabel`, `requiredHintLabel`,
    `noResultsLabel`, `searchingLabel`, `dropLabel`,
    `defaultSectionLabel` — the last four (noResults/searching/drop/
    defaultSection) are forwarded or used internally so the consumer
    can reach them from one call site.

### Changed

- **`DataTable`**: hover highlight is now gated to clickable rows only
  (atelier#2668 P3b). A table whose rows have no `on_row_click` handler
  no longer highlights on hover — the `.table-row:hover` rule was
  replaced with `.table-row-clickable:hover`. Selectable rows keep their
  selected-state affordance unchanged.

## [0.56.0] — 2026-11-15

### Added

- **`ActionFormRenderer` names the relationship target in its picker
  placeholder.** The placeholder was built from the target's type code
  ("Search vulnerable_person..."). Relationship metadata now takes an optional
  `targetDisplayName` (`target_display_name` is read too); when present the
  placeholder uses it, otherwise the type code as before.
- **`ActionFormRenderer` takes `searchPlaceholder`.** A function
  `(displayName: string) => string` that returns the whole placeholder, so a
  consumer can translate it. The default is the previous English text
  (`Search <name>...`, or `Search...` with no name), so existing consumers are
  unchanged. Applies to the single-value and multi-value relationship pickers.

## [0.55.2] — 2026-11-13

### Fixed

- **`Menu` walks radio and checkbox items.** Arrow keys, Home/End and
  typeahead only saw `role="menuitem"`, and Enter/Space only activated it, so a
  menu of sort options built from `menuitemradio` items could not be reached
  by keyboard. `Menu` now walks `menuitem`, `menuitemradio` and
  `menuitemcheckbox`, skipping items that are `aria-disabled="true"` or
  natively `:disabled`.
- **`MenuItem` takes `role` and `checked`.** `role` is
  `'menuitem' | 'menuitemradio' | 'menuitemcheckbox'` (default `'menuitem'`,
  so existing menus are unchanged). `checked` renders `aria-checked` on radio
  and checkbox items only. The generated `.d.ts` now carries the role union.
- **`Popover` focuses the first enabled control on open.** It took the first
  focusable match, so a popover whose first button was disabled (or
  `aria-disabled`) put focus on a control the user cannot use. With no enabled
  control it leaves focus where it was. Covered by
  `tests/menu-item-roles.test.ts` and `tests/popover-focus.test.ts`.

## [0.55.1] — 2026-11-13

### Fixed

- **Seal vocabulary and accessibility.** `SealChip` and `KpiRegister` drop the
  leftover seal wording, the `ubp` theme seal tokens are adjusted, and an axe
  audit test covers the seal components (#126, uws:180).

## [0.55.0] — 2026-11-11

### Added

- **Muted chart series.** A series with `tone: "muted"` draws in the secondary
  text colour, light enough to sit behind the accent series (rain bars under
  temperature lines). The accent ramp counts only the accent series, so a muted
  one does not fade the rest. Every series was a shade of the accent before, so
  bars and lines on one chart read as one colour.
- **Axis ceilings.** `EChart` takes `yCeiling` and `ySecondaryCeiling`: the
  axis reaches at least that value, and larger data still extends it. A value
  axis fitted to its data made 3 mm of rain fill the chart like 30 mm.

## [0.54.0] — 2026-11-11

### Added

- **Chart bands.** `EChart` takes `band={{ from, to, label? }}` to shade a run
  of categories, inclusive at both ends: a stay inside a run of days, a
  campaign inside a run of weeks. The canvas draws it in the new
  `--chart-band-bg` token (default `--color-accent-subtle`). The data table
  marks the same rows with `data-band` and the band's label, so the band is
  never encoded only in pixels. Ends that are not categories draw no band.
- **Named tables.** `DataTable` takes `caption`, the accessible name of its
  `<table>`. Attributes spread onto `DataTable` land on its wrapper, so the
  table itself had no way to be named.

## [0.53.0] — 2026-11-08

### Changed

- **Chart, map, date and editor libraries are optional peers.** Only `svelte`
  is required now. An app that imports only the components it uses no longer
  installs echarts, OpenLayers, date-fns and CodeMirror it never loads, and
  `npm ci` works on a lockfile made with `legacy-peer-deps` (it failed with
  EUSAGE before, which made every consumer carry an `.npmrc` workaround).

### Upgrading

npm no longer installs these for you. If you use one of these components, add
its libraries to your own `dependencies`:

| Components | Install |
|---|---|
| `EChart`, chart renderers | `echarts` |
| `MapDisplay`, `MapPicker`, `MapCluster`, `MapHeatmap` | `ol` |
| `Calendar`, `DatePicker`, `DateTimePicker`, `DateRangePicker` | `date-fns` |
| `CodeEditor` | `@codemirror/commands`, `@codemirror/lang-json`, `@codemirror/lang-python`, `@codemirror/lang-sql`, `@codemirror/language`, `@codemirror/state`, `@codemirror/view`, `@lezer/highlight` |

An app that imports the `@aiaiai-pt/design-system` barrel loads every
component, so it needs all of them.

## [0.52.0] — 2026-11-08

### Added

- **Labelled pins on `MapCluster`** — a marker with `pin` text (a price, a
  time) is drawn as a pill with that text instead of a dot, from the new
  `--map-pin-*` tokens. `active: true` draws it in the active style
  (`--map-pin-active-*`, inverted text and surface), and the marker whose popup
  is open is drawn active too. Pins are canvas images, so they hit-test,
  cluster and follow theme changes like any marker, and they redraw once the
  token font has loaded. A marker without `pin` is unchanged. Found building
  a family trip planner, where hotel prices could only appear on hover or in
  the popup.
- **Muted basemap: `tileSource.tone: 'muted'`** on every map component and every
  tile source. The tile layer gets its own canvas (class `map-tiles-muted`),
  filtered with `--map-tiles-muted-filter`: greyed in light schemes, inverted
  to a dark ground under `data-scheme="dark"`. Markers, pins and overlays stay
  at full colour. It needs no API key, so it works on keyless OSM.

### Fixed

- **`MapCluster` popups are no longer cut off at the top of a short map.**
  Opening a popup centred the view on the marker, so a card taller than half
  the map ran off the top edge (a 220 px hotel card on a 288 px map lost its
  photo and name). The view now centres the marker and the card together,
  measured after the card renders, keeping the marker 24 px inside the bottom
  edge (`popupCenter` in `map-utils.js`).
- **Map docs no longer show broken basemaps.** The CARTO Positron, Dark Matter
  and Voyager examples now get an "API KEY REQUIRED" image for every tile
  (checked 2026-11-08), and Stadia answers 401 without a key. The page now shows
  OSM muted instead and no longer says Stadia is keyless.

## [0.51.2] — 2026-11-02

### Fixed

- **`Popover` keeps its viewport cap while its content scrolls** — 0.51.1's cap
  dropped as soon as the capped popover's own content scrolled. The scroll
  listener is a capture listener, so scrolling inside the popover calls
  `reposition()`, which measured the rendered (already capped) box; that height
  always "fits", so `max-height` was cleared and the popover grew back past the
  viewport. Found as martha admin's tenant picker: a 40-tenant `Menu` in the
  sidebar footer opened correctly, then ran off the bottom of the screen on the
  first scroll, so the last tenants were unreachable. `reposition()` now
  measures the natural height (`scrollHeight` plus the box's borders). Covered
  by `tests/popover-reposition.test.ts`.

## [0.51.1] — 2026-10-29

### Fixed

- **`Popover` viewport fit** — `reposition()` now handles the case where the
  popover is taller than the room on both sides. Previously it would flip to the
  opposite side anyway and run off-screen (a 40-item `Menu` with
  `placement="top-start"` near the bottom of an 800 px viewport would end up at
  `y=764` with a bottom edge at `y=2264`, unreachable). The new behaviour:
  prefer the requested side if it fits; flip to the opposite side if that fits;
  otherwise open on the side with more room and cap `max-height` to that room
  (`overflow-y: auto`), keeping the entire popover inside the viewport. The cap
  is reset to `undefined` when enough room is restored on a scroll/resize event.
  All components that compose `Popover` (`Combobox`, `Menu`, `DatePicker`,
  `DateRangePicker`, `NotificationBell`) inherit the fix automatically — no API
  change.
  The positioning algorithm is extracted to `components/popover-position.js`
  (`calculatePopoverPosition`) and covered by 7 pure-function unit tests.

## [0.51.0] — 2026-08-06

### Changed — BREAKING (evidence seal)

The seal primitives no longer enumerate any seal vocabulary. The design system
owns the LAWS and a presentation tone scale; the words are declared data.

Fork B was ruled by the operator on 2026-08-01: the design system does **not**
own the seal vocabulary. The 0.50.0 note below claiming a Fork B ruling in the
opposite direction was never ratified — it is corrected here rather than edited
out, since the packages shipped under it.

- **`SealChip`** — `evidence` and `probability` now take a declared term
  `{ value, label, tone? }` instead of a vocabulary string. `tone` selects from
  the design system's own scale (`positive · info · caution · neutral`). New
  props: `why` (provenance one-liner; turns the chip into a real
  `button[aria-expanded]` disclosure with Esc, a visible close, and a caller-named
  trigger), `whyLabel`, `closeLabel`, `staleLabel` (all localizable — this package
  owns no product copy). sr-text is stitched as
  «{value} — {evidence}[, {probability}][, stale]», with the visible value and
  chips `aria-hidden` so nothing announces twice.
- **`KpiRegister`** — `measuredValue`/`projectedValue`/`projectedSeal` become
  `primaryValue`/`primarySeal`/`secondaryValue`/`secondarySeal`/`secondaryWhy`.
  "The more authoritative value out-ranks" is now enforced structurally by
  evidence class rather than by word, in type size, position and reading order;
  seating a more authoritative value in the lower register throws.
- **Tokens** — `--seal-{measured,inferred,projected}-*` are renamed to
  `--seal-{positive,info,caution}-*`. They are tones, not seal words; which term
  wears which tone is declared beside the term. `--seal-stale-*` is unchanged —
  staleness is an orthogonal state, never a vocabulary member.
- **Guards** — `SealChip` now throws rather than render a sealless seal (an absent
  evidence term previously rendered an empty badge and empty sr-text, silently
  producing a value that announced no provenance at all).

Pairs with `@aiaiai-pt/widget-system` `assignSeal` (now wordless, returning an
evidence *class*) plus the new `resolveSeal`, `EVIDENCE_CLASS_RANK` and
`outranks`.

Refs: westeuropeco/atelier-urban-workspace#57, #80.

### Added
- **Marketing display scale.** `--type-display-xl-*` (48px) and
  `--type-display-2xl-*` (64px) in `tokens/semantic.css`, on new raw steps
  `--raw-font-size-48` / `--raw-font-size-64` in `tokens/base.css`, with
  `.type-display-xl` / `.type-display-2xl` utilities that step down one role
  below 900px, which keeps a marketing headline near its intended line count
  on a phone instead of doubling it (measured: a three-line 48px headline
  becomes four lines at 375px, not six). Composed exactly like every other type role — size / weight /
  leading / tracking / font, each resolving to a raw token, never a literal.
- **The scale now has two documented halves.** Application surfaces start at
  `type-display` (36px) and go down; the two new roles are for public pages
  where the headline is the message rather than a page title. Recorded as a
  second KEY RULE callout on the typography foundations page.

### Why
The scale stopped at 36px while the foundations page described `type-display` as
"Brand moments, hero sections" — and sistema's own site uses it for an `h1`. A
consuming public site (Palantaco web) therefore had to declare raw font sizes
above 36px in its own stylesheet, which is the parallel-system failure the
token-roles lint exists to prevent. Fixing it in the consumer would have made
every future public surface repeat it.

### Notes
- `tests/marketing-display-scale.test.ts` guards the **composition contract**,
  not the pixel values: every role resolves to a raw token, declares all five
  properties, the raw scale stays monotonic and self-consistent with its own
  names, and each utility references only its own role's tokens. Written
  red-first (6 failing, then 6 passing).
- Suite: 438 passing / 32 files, against a recorded 432 / 31 on `main`. The
  delta is exactly the six new tests.
- No breaking changes; MINOR per feat.

## [0.50.0] — 2026-07-29

### Added
- **Evidence seal primitives (H1 Slice 2, westeuropeco/atelier-urban-workspace#57).**
  `SealChip` (value + evidence state as one phrase; sr-only text adjacent to the
  value so the seal survives quotation), `KpiRegister` (StatCard-variant register;
  measured out-ranks projected; unconditional throw when a projected value arrives
  without a seal — the boundary guard for the seal rule), and `CaminhoStateChip`
  (the four worded verification states). Rendered tests are red-first for the
  sr-text, the boundary throw, and the worded states.
- **Evidence semantic tokens.** `--seal-{measured,inferred,projected,stale}-{text,bg}`
  in `tokens/components.css`, with UBP-theme overrides meeting WCAG AA in the light
  scheme and AAA in dark (composited-alpha contrast tests included). The DS owns the
  `measured|inferred|projected` vocabulary per the operator's Fork B ruling.

### Notes
- Pairs with `@aiaiai-pt/widget-system@0.2.1` (`assignSeal` — the only seal source).
- No breaking changes; MINOR per feat.

## [0.49.0] — 2026-07-26

### Added
- **Dependency floor:** `@aiaiai-pt/design-system` now depends on
  `@aiaiai-pt/widget-system` (`^0.1.0`). The renderer's generic dispatch is
  delegated to it; see below.

> **Publish order (blocking).** `@aiaiai-pt/design-system@0.49.0` must be
> published **only after** `@aiaiai-pt/widget-system` ships the widened optional
> peer on design-system (`^0.47.0` → `>=0.47.0 <1`, aiaiai-pt/sistema#94). The
> old range is 0.47.x-only, so a consumer installing this release alongside the
> peer-fixed widget-system otherwise hits an unsatisfiable optional peer (strict
> npm ERESOLVE; pnpm warns). The peer fix ships in **widget-system 0.2.0**
> (prepared under #61); these two releases are a **paired publish** — widget-system
> 0.2.0 first, then design-system 0.49.0.

### Changed (compatibility — no behavioural change)
- **`renderer/dispatch.ts` now delegates to `@aiaiai-pt/widget-system/core`.**
  The tester/priority ranking loop (`selectEntry`) and the fail-closed
  `decideRender` decision are no longer implemented in Sistema — they run in
  `@aiaiai-pt/widget-system/core`. The `@aiaiai-pt/design-system/renderer/*`
  import surface is unchanged and every existing generic renderer fixture
  retains observable parity (385 pre-existing root tests green). This is the S2
  (#60) compatibility layer.

### Deprecated
- The generic dispatch/registry surface under `@aiaiai-pt/design-system/renderer`
  is **deprecated** and scheduled for removal in the **next MAJOR (1.0.0, S3)**:
  - `renderer/dispatch` — `selectEntry`, `decideRender`, `NOT_APPLICABLE`,
    `WidgetTester`, `RegistryEntry`, `Match`, `RenderDecision`.
    → Migrate to `@aiaiai-pt/widget-system/core` (ctx-shaped tester).
  - `renderer/registry` — `registerWidget`, `resolveWidget`, `byKind`,
    `byTypeOnKind`, `WidgetComponent`.
    → Migrate to `createRegistry()` (`@aiaiai-pt/widget-system/core`) +
    `registerBaseWidgets` (`@aiaiai-pt/widget-system/widgets`).

  See [`docs/migration/widget-system.md`](docs/migration/widget-system.md).

  Atelier-coupled renderer exports (`renderer/types`, `resolve-data`,
  `data-provider`, `vote`, `aggregate`, `display`, `grid`, `chart-option`,
  `chart-spec`, and the `*Widget.svelte` components) are **not** widget-system
  APIs and are **not** reclassified as such (#60 AC5). Their migration
  destination is the Atelier `@atelier/*` layer, documented in the migration
  guide; they are out of scope for the widget-system compatibility window.

### Removal (planned, S3 — not in this release)
- The deprecated `renderer/dispatch` and `renderer/registry` generic exports are
  removed in `1.0.0`. Removal is scheduled only once compatibility usage across
  verified consumers (Admin, workspace, Portal) reaches zero (#62).
