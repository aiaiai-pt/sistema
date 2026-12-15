# aiaiai Design System — Theming Reference

Last updated: 2026-12-14

Guide for creating themes at Tier 1 (Branded) and Tier 2 (Bespoke) levels. Includes token override maps, examples, application method, and verification checklists.

---

## Theming Architecture Overview

### Theme, scheme, and accessibility preferences are separate axes

- `data-theme` selects brand/personality tokens (`aiaiai`, `valongo`, future
  `ubp`, `base`). A host marks a page `base` for a tenant with no brand of its own (see
  [The base theme](#the-base-theme-basecss)).
- `data-scheme="dark"` activates the generic dark semantic layer already
  shipped in `tokens/semantic.css`. Light is the base layer.
- `data-contrast`, `data-text-size`, and `data-link-highlight` layer
  accessibility preferences over any theme/scheme combination.

Consumers must place the resolved theme and scheme on `<html>` before content
paints. If a user setting is `auto`, resolve `prefers-color-scheme` before
paint and stamp `light` or `dark`; never write `data-scheme="auto"`. A theme may
add `[data-theme="x"][data-scheme="dark"]` overrides only for brand values that
need different dark-surface contrast. The generic neutral roles stay in
`semantic.css`.

Current status: generic dark exists. A supported UBP theme does not; DS-H0 #65
owns its contract, implementation and complete conformance evidence. Host
persistence, pre-paint application and hydration belong to the consumer
platform, not this package.

| Aspect | Tier 1: Branded | Tier 2: Bespoke |
|--------|----------------|-----------------|
| Purpose | Client dashboards, whitelabel products | Client-facing consumer products with distinct identity |
| Override count | < 20 tokens | 40-80 tokens |
| Identity result | Feels like an aiaiai product with client colors | Does not look like aiaiai |
| Application | `data-theme` attribute | `data-theme` attribute |

### What Each Tier Changes

| Category | Tier 1 | Tier 2 |
|----------|--------|--------|
| Accent color | Yes | Yes |
| Surface tint | Yes (direction only) | Yes (full override) |
| Border colors | Yes | Yes |
| Text colors | Yes | Yes |
| Semantic colors (destructive, success, warning, info) | No | Yes |
| Typography (families) | No | Yes |
| Typography (sizes) | No | Yes |
| Spacing scale | No | No (8px grid is non-negotiable) |
| Grid structure | No | No |
| Elevation style | No | Yes (can switch borders to shadows) |
| Radius scale | No | Yes |
| Motion timing | No | Yes |
| Motion easing | No | Yes |
| Component tokens | No | Yes |
| Token naming convention | No | No |
| Accessibility minimums | No | No |

---

## Tier 1: Branded Theme

### Tokens to Override (14 typical)

| Token | What to Change | Constraint |
|-------|---------------|------------|
| `--color-accent` | Client's brand color | Must have >= 3:1 contrast on `--color-surface` |
| `--color-accent-hover` | Darker shade of accent | Darker than `--color-accent` |
| `--color-accent-subtle` | Light tint of accent | Barely visible tint |
| `--color-surface` | Tint direction (warm/cool) | Must have >= 4.5:1 contrast with `--color-text` |
| `--color-surface-secondary` | Follows surface tint | Distinguishable from `--color-surface` |
| `--color-surface-tertiary` | Follows surface tint | Distinguishable from `--color-surface-secondary` |
| `--color-border` | Follows surface tint | Visible on `--color-surface` |
| `--color-border-strong` | Follows surface tint | Clearly stronger than `--color-border` |
| `--color-text` | Follows surface tint | Never pure black. >= 4.5:1 on `--color-surface`. |
| `--color-text-secondary` | Follows surface tint | |
| `--color-text-muted` | Follows surface tint | |
| `--color-overlay` | Tint matches surface direction | |
| `--focus-ring-color` | `var(--color-accent)` | Must be visible on all surfaces |

### Tokens to NEVER Override in Tier 1

| Category | Tokens | Reason |
|----------|--------|--------|
| Typography | `--font-sans`, `--font-mono`, all `--type-*` | Typography IS the aiaiai identity |
| Spacing | All `--space-*` | 8px grid is non-negotiable |
| Grid | All `--grid-*`, `--content-width-*` | Structural foundation |
| Motion | All `--duration-*`, `--easing-*` | Motion personality stays consistent |
| Radius | All `--radius-*` | Sharp aesthetic is system identity |
| Elevation | All `--elevation-*` | Borders > shadows stays |
| Semantic states | `--color-destructive-*`, `--color-success-*`, `--color-warning-*`, `--color-info-*` | Semantic meaning must be universal |
| Component tokens | All `--button-*`, `--input-*`, etc. | Components inherit from semantic tokens automatically |
| Focus ring | `--focus-ring-width`, `--focus-ring-offset` | Accessibility non-negotiable |

### Tier 1 Example: "Verdant Finance" (Teal Accent, Cool Tint)

```css
[data-theme="verdant-finance"] {
  /* Accent: teal */
  --color-accent: #0d9488;
  --color-accent-hover: #0f766e;
  --color-accent-subtle: #f0fdfa;

  /* Surfaces: cool tint direction */
  --color-surface: #f8faf9;
  --color-surface-secondary: #f0f4f2;
  --color-surface-tertiary: #e4ebe7;

  /* Borders: cooler */
  --color-border: #d4ddd8;
  --color-border-strong: #a8b8b0;

  /* Text: cooled but still warm enough */
  --color-text: #1a2c25;
  --color-text-secondary: #4a6358;
  --color-text-muted: #7a9488;

  /* Overlay: cool-tinted */
  --color-overlay: rgba(26, 44, 37, 0.5);

  /* Focus ring follows accent */
  --focus-ring-color: var(--color-accent);

  /* Total: 14 tokens. Typography, spacing, motion, radius, elevation unchanged. */
}
```

---

## Tier 2: Bespoke Theme

### Full Override Map

Tier 2 themes may override ALL of the following categories. Items marked "FIXED" cannot be changed even in Tier 2.

#### Color (20+ tokens)

| Token | Overridable | Constraint |
|-------|-------------|------------|
| `--color-surface` | Yes | WCAG AA with `--color-text` |
| `--color-surface-secondary` | Yes | Distinguishable from surface |
| `--color-surface-tertiary` | Yes | Distinguishable from secondary |
| `--color-overlay` | Yes | |
| `--color-border` | Yes | |
| `--color-border-strong` | Yes | |
| `--color-text` | Yes | Never pure #000 |
| `--color-text-secondary` | Yes | |
| `--color-text-muted` | Yes | |
| `--color-text-on-accent` | Yes | Must contrast on accent bg |
| `--color-accent` | Yes | >= 3:1 on surface |
| `--color-accent-hover` | Yes | Darker than accent |
| `--color-accent-subtle` | Yes | |
| `--color-accent-text` | Optional | The accent as small text on `--color-surface` (Link, prose links, CheckAnswers "Change", Toast and NotificationBell actions, `.text-primary`). Unset, those read `--color-accent`. Set it when the accent clears 3:1 but not 4.5:1, so links stay readable and fills keep the brand colour |
| `--color-accent-text-hover` | Optional | The same text on hover; unset, `--color-accent-hover` |
| `--color-destructive` | Yes | Must read as "danger" |
| `--color-destructive-hover` | Yes | |
| `--color-destructive-subtle` | Yes | |
| `--color-success` | Yes | Must read as "positive" |
| `--color-success-subtle` | Yes | |
| `--color-warning` | Yes | Must read as "caution" |
| `--color-warning-subtle` | Yes | |
| `--color-info` | Yes | |
| `--color-info-subtle` | Yes | |
| `--color-{destructive,success,warning,info}-text` | Yes | Small status words: >= 4.5:1 on its `-subtle` wash and on surface |
| `--color-brand-line` | Yes | Contour line on the dark anchor, drawn at full opacity. Default: the anchor's muted ink mixed 24% into the anchor |
| `--color-field-glass` | Yes | Fill of a control on the dark anchor. Default: `transparent` |
| `--color-field-glass-line` | Yes | Boundary of a control on the dark anchor: >= 3:1 on the anchor. Default: `--color-on-dark-anchor-muted` |
| `--color-field-cta` / `--color-on-field-cta` | Yes | The one primary action on the dark anchor: >= 4.5:1 as a pair. Defaults: `--color-on-dark-anchor` / `--color-surface-dark-anchor` |
| `--color-data-1` … `--color-data-8` | Yes | Categorical chart palette, each >= 3:1 on surface. **No default**: without it, charts keep the accent ramp |

#### Typography (10+ tokens)

| Token | Overridable | Constraint |
|-------|-------------|------------|
| `--font-sans` | Yes | Must be legible at 13px+ |
| `--font-mono` | Yes | Must be fixed-width |
| `--type-display-size` | Yes | |
| `--type-display{,-xl,-2xl}-stretch` | Yes | Display width (`font-stretch`). Default `normal`; a narrower value needs a face with a `wdth` axis |
| `--type-heading-lg-size` | Yes | |
| `--type-heading-size` | Yes | |
| `--type-heading-sm-size` | Yes | |
| `--type-body-size` | Yes | Minimum 13px for readability |
| `--type-body-sm-size` | Yes | Minimum 11px |
| `--type-label-size` | Yes | |
| `--type-label-font` | Yes | Can switch from mono to sans |
| `--type-label-tracking` | Yes | |
| `--type-data-size` | Yes | |

#### Elevation (4 tokens)

| Token | Overridable | Constraint |
|-------|-------------|------------|
| `--elevation-border` | Yes | Can be set to `none` to switch to shadows |
| `--elevation-border-strong` | Yes | |
| `--elevation-raised` | Yes | Warm shadows preferred |
| `--elevation-overlay` | Yes | |

#### Radius (5 tokens)

| Token | Overridable | Constraint |
|-------|-------------|------------|
| `--radius-sm` | Yes | |
| `--radius-md` | Yes | |
| `--radius-lg` | Yes | |
| `--radius-pill` | Yes | Keep 999px for pill shape |
| `--radius-circle` | Yes | Keep 50% for circles |

#### Motion (9 tokens)

| Token | Overridable | Constraint |
|-------|-------------|------------|
| `--duration-instant` | Yes | Keep under 200ms |
| `--duration-fast` | Yes | Keep under 300ms |
| `--duration-normal` | Yes | Keep under 500ms |
| `--duration-slow` | Yes | Keep under 800ms |
| `--duration-dramatic` | Yes | |
| `--easing-default` | Yes | Spring easing allowed in Tier 2 |
| `--easing-enter` | Yes | |
| `--easing-exit` | Yes | |
| `--easing-linear` | Yes | |

#### Component Tokens (10+ tokens)

| Token | Overridable | Constraint |
|-------|-------------|------------|
| `--button-font` | Yes | |
| `--button-tracking` | Yes | |
| `--button-radius` | Yes | |
| `--button-sm-height` | Yes | Min 28px |
| `--button-md-height` | Yes | Min 36px |
| `--button-lg-height` | Yes | Min 44px (touch target) |
| `--input-radius` | Yes | |
| `--card-radius` | Yes | |
| `--card-bordered-border` | Yes | Can be `none` if using shadows |
| `--card-bordered-shadow` | Yes | |

### What Stays FIXED in Tier 2

| Category | Tokens | Reason |
|----------|--------|--------|
| Spacing scale | All `--space-*` | 8px grid is the structural DNA |
| Grid structure | All `--grid-*`, `--content-width-*`, breakpoints | Layout foundation |
| Token naming | `--{category}-{role}` pattern | Tooling and automation depends on this |
| Accessibility | `--focus-ring-width` (2px), `--focus-ring-offset` (2px) | Non-negotiable |
| Contrast ratios | WCAG AA minimums | Non-negotiable |
| Semantic color roles | Accent = primary action, destructive = danger, etc. | Meaning must be preserved |

### Tier 2 Example: "Sprout" (Children's Learning App)

```css
[data-theme="sprout"] {
  /* COLOR — Full palette override */
  --color-surface: #fffdf7;
  --color-surface-secondary: #fef9ec;
  --color-surface-tertiary: #fdf0d5;
  --color-overlay: rgba(60, 40, 10, 0.4);
  --color-border: #f0e4c8;
  --color-border-strong: #dbc89a;
  --color-text: #2d2006;
  --color-text-secondary: #6b5c3e;
  --color-text-muted: #a09070;
  --color-text-on-accent: #ffffff;
  --color-accent: #7c3aed;
  --color-accent-hover: #6d28d9;
  --color-accent-subtle: #f5f3ff;
  --color-destructive: #e11d48;
  --color-destructive-hover: #be123c;
  --color-destructive-subtle: #fff1f2;
  --color-success: #059669;
  --color-success-subtle: #ecfdf5;
  --color-warning: #d97706;
  --color-warning-subtle: #fffbeb;
  --color-info: #2563eb;
  --color-info-subtle: #eff6ff;

  /* TYPOGRAPHY — Different families, larger sizes */
  --font-sans: "Nunito", "Quicksand", sans-serif;
  --font-mono: "Space Mono", ui-monospace, monospace;
  --type-body-size: var(--raw-font-size-18);
  --type-body-sm-size: var(--raw-font-size-15);
  --type-label-size: var(--raw-font-size-13);
  --type-data-size: var(--raw-font-size-15);
  --type-heading-size: var(--raw-font-size-24);
  --type-heading-lg-size: var(--raw-font-size-36);
  --type-label-font: var(--font-sans);
  --type-label-tracking: 0.01em;

  /* ELEVATION — Shadows instead of borders */
  --elevation-border: none;
  --elevation-border-strong: none;
  --elevation-raised: 0 2px 8px rgba(60, 40, 10, 0.1), 0 1px 3px rgba(60, 40, 10, 0.08);
  --elevation-overlay: 0 8px 32px rgba(60, 40, 10, 0.15), 0 4px 8px rgba(60, 40, 10, 0.1);

  /* RADIUS — Rounded, friendly */
  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;

  /* MOTION — Bouncier, more playful */
  --duration-instant: 120ms;
  --duration-fast: 200ms;
  --duration-normal: 350ms;
  --duration-slow: 500ms;
  --easing-default: cubic-bezier(0.34, 1.56, 0.64, 1);
  --easing-enter: cubic-bezier(0.22, 1.2, 0.36, 1);

  /* COMPONENTS — Adjusted for personality */
  --button-font: var(--font-sans);
  --button-tracking: 0;
  --button-radius: var(--radius-md);
  --button-sm-height: 32px;
  --button-md-height: 44px;
  --button-lg-height: 52px;
  --input-radius: var(--radius-sm);
  --card-bordered-border: none;
  --card-bordered-shadow: var(--elevation-raised);
  --card-radius: var(--radius-md);

  /* Total: ~54 tokens. Spacing, grid, accessibility unchanged. */
}
```

---

## The base theme (`base.css`)

`tokens/themes/base.css` is the white-label default Atelier hosts fall back to: what an
unbranded or one-colour tenant wears ("Territory", petrol `#0f5466`). It is a Tier 2
theme: it sets colour, radius and display type. Its brand-derived roles and light
neutrals are the Territory compiler's output for petrol, so compiling petrol gives exactly
base.css; the dark neutrals are the dark set re-hued to petrol. Status, the data palette
and the control borders are fixed roles, set here.

**Selector.** `[data-theme="base"]`, like every theme. A host sets `data-theme="base"`
for a tenant with no brand profile, or one on the territory archetype; a tenant on its
own theme never sees these values. A Territory tenant's compiled delta (`:root` plus an
attribute, 0,2,0) wins over the light block (0,1,0). The dark block,
`[data-theme="base"][data-scheme="dark"]`, ties the generic dark layer and wins by source
order, so import `base.css` after `semantic.css` and `components.css`. A Territory
tenant's dark delta needs `:root` plus both attributes (0,3,0) to win over it.

```css
@import '@aiaiai-pt/design-system/tokens/base.css';
@import '@aiaiai-pt/design-system/tokens/semantic.css';
@import '@aiaiai-pt/design-system/tokens/components.css';
@import '@aiaiai-pt/design-system/tokens/themes/base.css';
```

**Font.** `--font-sans` is `"Instrument Sans Variable", "Instrument Sans", sans-serif`.
The host loads the variable face (`@fontsource-variable/instrument-sans`), which has a
`wdth` axis; with the static face only, `--type-display*-stretch: 82%` draws at normal
width.

**Roles.** The base gives values to roles Sistema already has, and adds names only where
none existed:

| Territory role | Sistema role |
|---|---|
| brand field, on-field, field-muted | `--color-surface-dark-anchor`, `--color-on-dark-anchor`, `--color-on-dark-anchor-muted` |
| brand, brand-text, brand-subtle | `--color-brand-primary`, `--color-brand-primary-text`, `--color-surface-tinted` (all follow the accent) |
| on-accent, surface-sunken, focus | `--color-text-on-accent`, `--color-surface-tertiary`, `--focus-ring-color` |
| status new / in progress / done / at risk | `--color-info`, `--color-warning`, `--color-success`, `--color-destructive`, each with `-subtle` and `-text` |
| contour line, glass, glass line, field CTA | `--color-brand-line`, `--color-field-glass`, `--color-field-glass-line`, `--color-field-cta`, `--color-on-field-cta` (new) |
| data palette | `--color-data-1` … `--color-data-8` (new, no default) |
| display width | `--type-display-stretch`, `--type-display-xl-stretch`, `--type-display-2xl-stretch` (new, default `normal`) |

**Charts.** `EChart` reads `--color-data-1` … `-8` off its container: series `i` takes
colour `i`, cycling after the eighth. A theme with no palette keeps the alpha ramp off
`--color-accent`, unchanged. `ResultsChart` paints its bars in
`var(--color-data-1, var(--color-accent))`.

**Controls.** An input, a checkbox and a secondary button are found by their border alone,
so `base` gives `--input-border` a petrol-hued line, `#7a898f`: 3.62:1 on the surface,
3.38:1 on the secondary surface and 3.12:1 on the sunken one. In dark it is `#65757a`.
`--checkbox-border` and `--button-secondary-border` follow it, and the hairline
`--color-border` stays quiet at 1.28:1. `--input-border-focus` sits a 2:1 step past the
resting line (`#4b595f`; dark `#9aabb0`). Under `data-contrast="high"` the controls go back
to `--elevation-border`, so high contrast still draws them in black or white. A
bulk-selected `DataTable` row is the sunken surface (`--table-row-selected-bg`), not the
accent wash. Selection then reads as the checked box plus the fill, and the open row
keeps its accent edge.

**Contrast, measured.** `tests/base-theme-contrast.test.ts` re-reads `base.css` and
measures every pair it draws, light and dark: text at 4.5:1 (text, secondary and muted
text on each surface, accent as link text, text on accent, on-anchor and muted on the
anchor, the field CTA pair, each status `-text` on its wash and on surface), and
non-text at 3:1 (the glass line on the anchor; the focus ring on surface, secondary,
tertiary and the anchor; each status fill and data colour on surface; the input, checkbox
and secondary-button borders on surface, secondary and sunken). The contour line
is held to a band, 1.6–2.2:1 on the anchor, so it reads as one quiet weight.
`tests/status-text-contrast.test.ts` enrols `base` with every other theme.

**Tenants.** `base.css` sets every brand-derived role as a literal, in light and in dark,
so none follows `--color-accent` any more. A tenant delta that sets only `--color-accent`
keeps petrol everywhere else. A tenant's compiled delta must set every role `base.css`
sets as a literal, in both schemes. `tests/base-theme-contrast.test.ts` checks that the
dark block sets every brand-derived role the light block sets, so dark never falls back
on a light literal.

**Dark.** The citizen portal offers dark; the staff backoffice does not. The dark block
re-hues `@atelier/brand-theme`'s dark lightness steps to petrol, lifts the accent for
link contrast and flips its text to dark ink. The anchor roles do not change.

---

## How to Apply a Theme

### Method: `data-theme` Attribute

```html
<html data-theme="verdant-finance" data-scheme="dark">
```

### Server-Side (prevent FOUC)

For SvelteKit projects, use `hooks.server.ts` with `transformPageChunk`:

```typescript
// src/hooks.server.ts
export const handle: Handle = async ({ event, resolve }) => {
  const theme = event.cookies.get('theme') || 'aiaiai';
  // Host-owned policy validates and resolves this to "light" or "dark"
  // before render; Sistema does not own persistence or an "auto" runtime.
  const scheme = event.locals.resolvedScheme;
  return resolve(event, {
    transformPageChunk: ({ html }) =>
      html.replace('<html', `<html data-theme="${theme}" data-scheme="${scheme}"`)
  });
};
```

### Client-Side Switching

```javascript
document.documentElement.setAttribute('data-theme', 'verdant-finance');
document.documentElement.setAttribute('data-scheme', 'dark');
```

### CSS Loading

```css
/* Always load base + semantic + components */
@import 'aiaiai-design-system/tokens/base.css';
@import 'aiaiai-design-system/tokens/semantic.css';
@import 'aiaiai-design-system/tokens/components.css';

/* Load theme overrides (only tokens that change) */
@import 'aiaiai-design-system/tokens/themes/branded-example.css';
```

---

## Theme Verification Checklist

Run this checklist after creating any new theme.

Every supported theme must also be exercised across its declared matrix:
light, dark, high contrast, 100/120/140/160% text, link highlighting, reduced
motion, keyboard/screen reader, overflow and realistic long copy. Contrast must
be measured after alpha compositing, including accent text and text-on-accent.
Verify server first paint and hydration with no default-theme flash. A local
preview or light-only token audit is not release evidence.

### Tier 1 Verification

- [ ] Total overrides < 20 tokens
- [ ] Typography unchanged (Instrument Sans + Berkeley Mono)
- [ ] Spacing scale unchanged (8px grid)
- [ ] Motion timing and easing unchanged
- [ ] Radius scale unchanged
- [ ] Elevation style unchanged (borders > shadows)
- [ ] Semantic state colors unchanged (destructive, success, warning, info)
- [ ] `--color-text` on `--color-surface` >= 4.5:1 contrast
- [ ] `--color-text-secondary` on `--color-surface` >= 4.5:1 contrast
- [ ] `--color-accent` on `--color-surface` >= 3:1 contrast
- [ ] Focus ring visible on all surfaces
- [ ] Overlay is warm-tinted, not cold gray
- [ ] No pure black (#000) or pure white (#fff) in overrides
- [ ] All components render correctly without additional changes

### Tier 2 Verification

- [ ] Spacing scale unchanged (8px grid): `--space-xs` through `--space-4xl`
- [ ] Grid structure unchanged: columns, gutters, content widths
- [ ] Token naming convention followed
- [ ] `--color-text` on `--color-surface` >= 4.5:1 contrast
- [ ] `--color-text-secondary` on `--color-surface` >= 4.5:1 for body text
- [ ] `--color-accent` on `--color-surface` >= 3:1 contrast
- [ ] `--color-text-on-accent` on `--color-accent` >= 3:1 contrast
- [ ] `--color-destructive` reads as "danger" (red family preferred)
- [ ] `--color-success` reads as "positive" (green family preferred)
- [ ] `--color-warning` reads as "caution" (amber/yellow family preferred)
- [ ] Focus ring width 2px, offset 2px (unchanged)
- [ ] Touch targets >= 44px on mobile (`--button-lg-height`)
- [ ] All font sizes >= 11px
- [ ] Body text font size >= 13px
- [ ] Mono font (if overridden) is actually fixed-width
- [ ] All 6 core components render correctly with the theme
- [ ] Skeleton loading shimmer is visible against skeleton background
- [ ] Toast is visible (not lost against background)
- [ ] Button text is legible on all button variant backgrounds
