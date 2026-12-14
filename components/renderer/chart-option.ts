/**
 * Declarative chart → ECharts `option` builder (#176 follow-on) — PURE.
 *
 * The single place that turns a column-aligned `{ category, series[] }`
 * (`ChartData`, produced by `toSeriesData`) into an Apache ECharts `option`.
 * Extracted out of `EChart.svelte` so it is unit-testable with real inputs
 * (no mocking ECharts): feed it a `ChartData` + theme tokens and assert on the
 * produced option's structure.
 *
 * Theming is token-driven (the caller reads the live `--color-*` tokens off the
 * chart container and passes them in) — there is NO hardcoded colour list. When
 * the theme defines the categorical data palette (`--color-data-1` … `-8`), each
 * series / slice takes the next palette colour; when it defines none, the
 * palette is an ALPHA RAMP off the single `--color-accent`, exactly as before.
 *
 * The option CONTAINS DS-supplied formatter functions (locale number formatting,
 * tooltip composition). That is deliberate and does NOT violate the JSON-only
 * constraint — the constraint forbids OPERATOR-authored functions in the spec;
 * the behaviours here are the DS's own, chosen from the curated surface. The
 * returned object is handed straight to `chart.setOption` in-process; it is not
 * serialised.
 */

import type { ChartData, SeriesData } from "./aggregate";

/** Live semantic tokens read off the chart container. */
export interface ChartTokens {
  accent: string;
  textPrimary: string;
  textSecondary: string;
  border: string;
  /** Panel surface behind floating chrome (tooltip); themes the default-white
      ECharts tooltip for dark/high-contrast schemes (#89). */
  surface: string;
  /** Wash behind a `band` (`--chart-band-bg`); falls back to an accent wash. */
  band?: string;
  /** The theme's categorical data palette (`--color-data-1` … `-8`, see
      `readPalette`). Absent or empty: series take the accent ramp. */
  palette?: readonly string[];
}

/** The categorical palette tokens, in series order. */
export const DATA_PALETTE_TOKENS: readonly string[] = Array.from(
  { length: 8 },
  (_, i) => `--color-data-${i + 1}`,
);

/**
 * Read the theme's categorical palette through `read(tokenName)`, which returns
 * the token's value or `""` when the theme does not define it. The palette is the
 * run of defined colours from `--color-data-1`, stopping at the first undefined
 * one; `undefined` when the theme defines none, so the chart keeps the accent ramp.
 */
export function readPalette(
  read: (name: string) => string,
): string[] | undefined {
  const palette: string[] = [];
  for (const name of DATA_PALETTE_TOKENS) {
    const value = read(name).trim();
    if (!value) break;
    palette.push(value);
  }
  return palette.length > 0 ? palette : undefined;
}

/** A run of categories to shade, inclusive at both ends (a stay inside a run
 *  of days). Ends that are not categories draw no band. */
export interface ChartBand {
  from: string;
  to: string;
  label?: string;
}

export interface BuildChartOptionOpts {
  tokens: ChartTokens;
  /** BCP-47 locale for number formatting. */
  locale?: string;
  /** Render a legend (auto-on is the caller's decision). */
  legend?: boolean;
  /** Cartesian orientation; `vertical` (category on x) is the default. */
  orientation?: "horizontal" | "vertical";
  /** Enable a 2nd value axis for `axis: "secondary"` series. */
  ySecondary?: boolean;
  /** Pie/donut hole as a fraction of the outer radius (0 = full pie). */
  innerRadius?: number;
  /** Shade a run of categories (cartesian charts only). */
  band?: ChartBand;
  /** The primary value axis reaches at least this value; larger data extends it.
   *  Keeps small values looking small (3 mm of rain on a 20 mm scale). */
  yCeiling?: number;
  /** The same, for the secondary value axis. */
  ySecondaryCeiling?: number;
}

/** Token-driven tooltip chrome — ECharts defaults to a white panel that
 * ignores the scheme entirely (#89). */
function tooltipChrome(tokens: ChartTokens): Record<string, unknown> {
  return {
    backgroundColor: tokens.surface,
    borderColor: tokens.border,
    textStyle: { color: tokens.textPrimary },
  };
}

/**
 * A localised number formatter (DS-supplied — never operator code), for the
 * tooltip and for the table beside a chart. A missing value is a dash: 0 would
 * be a reading.
 */
export function makeFmt(locale: string): (value: number | null | undefined) => string {
  const nf = new Intl.NumberFormat(locale);
  return (value) => (value == null ? "—" : nf.format(value));
}

/**
 * Parse a CSS hex (`#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`) or `rgb()`/`rgba()`
 * string (comma or CSS Color 4 space/slash syntax) into `[r, g, b, a]`, or null
 * if unrecognised.
 */
function parseRgb(color: string): [number, number, number, number] | null {
  const s = color.trim();
  if (s.startsWith("#")) {
    const hex = s.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      const a = hex.length === 4 ? parseInt(hex[3] + hex[3], 16) / 255 : 1;
      if ([r, g, b, a].every(Number.isFinite)) return [r, g, b, a];
    } else if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
      if ([r, g, b, a].every(Number.isFinite)) return [r, g, b, a];
    }
    return null;
  }

  const m = s.match(
    /^rgba?\(\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)(?:\s*[,/]\s*([0-9.]+%?))?\s*\)$/i,
  );
  if (!m) return null;
  const r = Math.round(Number(m[1]));
  const g = Math.round(Number(m[2]));
  const b = Math.round(Number(m[3]));
  let a = 1;
  if (m[4] !== undefined) {
    a = m[4].endsWith("%") ? parseFloat(m[4]) / 100 : Number(m[4]);
  }
  if (![r, g, b, a].every(Number.isFinite)) return null;
  return [
    Math.min(255, Math.max(0, r)),
    Math.min(255, Math.max(0, g)),
    Math.min(255, Math.max(0, b)),
    Math.min(1, Math.max(0, a)),
  ];
}

/**
 * Apply an alpha multiplier to a CSS colour and emit ZRender-safe `rgb()` /
 * `rgba()` syntax.
 *
 * Why NOT `color-mix(in srgb, ...)`: Canvas 2D draws `color-mix(...)` at rest,
 * but ECharts 6 / ZRender computes hover (`emphasis`) colours in JS via
 * `zrender/lib/tool/color.lift()`, whose parser only accepts `#hex`, `rgb()`,
 * `rgba()`, `hsl()`, and named CSS colours. Passing `color-mix(...)` makes
 * `lift()` return `undefined`, turning hovered bars/slices invisible.
 */
export function withAlpha(color: string, alpha: number): string {
  const clamped = Math.min(1, Math.max(0, alpha));
  const parsed = parseRgb(color);
  if (!parsed) return color.trim();
  const [r, g, b, baseA] = parsed;
  const outA = Math.round(baseA * clamped * 1000) / 1000;
  return outA >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${outA})`;
}

/**
 * Per-series / per-slice colour. With a theme palette, series `i` takes palette
 * colour `i`, cycling after the last. Without one, an alpha ramp off the accent
 * keeps series on-theme without a hardcoded list (from the 6th series on the ramp
 * bottoms out at 0.35, which is why themes with many series define a palette).
 * Emits ZRender-safe `rgb()`/`rgba()` so ECharts emphasis (`color.lift`) works on
 * hover.
 */
export function seriesColor(
  accent: string,
  i: number,
  palette?: readonly string[],
): string {
  if (palette && palette.length > 0) {
    return withAlpha(palette[i % palette.length], 1);
  }
  const alpha = Math.max(0.35, 1 - i * 0.15);
  return withAlpha(accent, alpha);
}

/** True when the chart should render as a pie/donut (single-measure mode). */
function isPie(series: ReadonlyArray<SeriesData>): boolean {
  return series.length > 0 && series[0].type === "pie";
}

function buildPieOption(
  data: ChartData,
  opts: BuildChartOptionOpts,
): Record<string, unknown> {
  const { tokens, innerRadius = 0 } = opts;
  const fmt = makeFmt(opts.locale || "en");
  const first = data.series[0];
  const inner = `${Math.round(Math.min(Math.max(innerRadius, 0), 0.9) * 100)}%`;
  const palette = data.category.map((_, i) =>
    seriesColor(tokens.accent, i, tokens.palette),
  );

  return {
    animation: false,
    tooltip: {
      ...tooltipChrome(tokens),
      trigger: "item",
      formatter: (p: { name: string; value: number; percent: number }) =>
        `${p.name}: ${fmt(p.value)} (${p.percent}%)`,
    },
    ...(opts.legend
      ? {
          legend: {
            show: true,
            top: 0,
            textStyle: { color: tokens.textPrimary },
          },
        }
      : {}),
    color: palette,
    series: [
      {
        type: "pie",
        radius: [inner, "72%"],
        data: data.category.map((name, i) => ({
          name,
          value: first?.data[i] ?? 0,
        })),
        label: { color: tokens.textPrimary },
        labelLine: { lineStyle: { color: tokens.border } },
      },
    ],
  };
}

/** A muted series: the secondary text colour, light enough to sit behind the accent. */
export function mutedColor(textSecondary: string): string {
  return withAlpha(textSecondary, 0.35);
}

/** Map one shaped series → its ECharts series object. `i` counts accent series only. */
function toEchartsSeries(
  s: SeriesData,
  i: number,
  opts: BuildChartOptionOpts,
): Record<string, unknown> {
  const { tokens, orientation, ySecondary } = opts;
  const horizontal = orientation === "horizontal";
  const color =
    s.tone === "muted"
      ? mutedColor(tokens.textSecondary)
      : seriesColor(tokens.accent, i, tokens.palette);
  // The value dimension is y for vertical charts, x for horizontal.
  const axisKey = horizontal ? "xAxisIndex" : "yAxisIndex";
  const axisIndex = s.axis === "secondary" && ySecondary ? 1 : 0;
  const common: Record<string, unknown> = {
    name: s.name,
    [axisKey]: axisIndex,
    ...(s.stack ? { stack: s.stack } : {}),
  };

  if (s.type === "scatter") {
    return {
      ...common,
      type: "scatter",
      data: s.data,
      itemStyle: { color },
      symbolSize: 10,
    };
  }

  if (s.type === "line" || s.type === "area") {
    return {
      ...common,
      type: "line",
      data: s.data,
      itemStyle: { color },
      lineStyle: { color },
      symbolSize: 7,
      smooth: false,
      ...(s.type === "area" ? { areaStyle: { opacity: 0.25 } } : {}),
    };
  }

  // bar (default)
  return {
    ...common,
    type: "bar",
    data: s.data,
    itemStyle: {
      color,
      borderRadius: horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0],
    },
    barMaxWidth: 28,
  };
}

/** The ECharts markArea for a band, or null when its ends are not categories. */
function bandArea(
  category: ReadonlyArray<string>,
  opts: BuildChartOptionOpts,
): Record<string, unknown> | null {
  const { band, tokens, orientation } = opts;
  if (!band || !category.includes(band.from) || !category.includes(band.to)) {
    return null;
  }
  const key = orientation === "horizontal" ? "yAxis" : "xAxis";
  return {
    silent: true,
    itemStyle: {
      color: tokens.band || withAlpha(tokens.accent, 0.16),
    },
    label: {
      show: Boolean(band.label),
      position: "insideTop",
      color: tokens.textSecondary,
    },
    data: [[{ name: band.label ?? "", [key]: band.from }, { [key]: band.to }]],
  };
}

/** Index range of a band's rows in the category order, or null. */
export function bandRows(
  category: ReadonlyArray<string>,
  band: ChartBand | undefined,
): [number, number] | null {
  if (!band) return null;
  const from = category.indexOf(band.from);
  const to = category.indexOf(band.to);
  return from < 0 || to < 0 ? null : [Math.min(from, to), Math.max(from, to)];
}

function buildCartesianOption(
  data: ChartData,
  opts: BuildChartOptionOpts,
): Record<string, unknown> {
  const { tokens, legend, orientation, ySecondary } = opts;
  const horizontal = orientation === "horizontal";
  const fmt = makeFmt(opts.locale || "en");

  // ECharts plots a category axis bottom-up; for a HORIZONTAL chart that puts
  // the first row at the bottom. Reverse category + every series' data together
  // so the first row reads at the top (matching ResultsChart's top-down order).
  let category = data.category;
  let series = data.series;
  if (horizontal) {
    category = [...data.category].reverse();
    series = data.series.map((s) => ({ ...s, data: [...s.data].reverse() }));
  }

  const categoryAxis = {
    type: "category" as const,
    data: category,
    axisLabel: { color: tokens.textPrimary },
    axisLine: { lineStyle: { color: tokens.border } },
    axisTick: { show: false },
  };

  const valueAxis = (secondary: boolean) => {
    const ceiling = secondary ? opts.ySecondaryCeiling : opts.yCeiling;
    return {
      type: "value" as const,
      ...(ceiling === undefined
        ? {}
        : { max: (extent: { max: number }) => Math.max(extent.max, ceiling) }),
      axisLabel: {
        color: tokens.textSecondary,
        formatter: (v: number) => fmt(v),
      },
      axisLine: { lineStyle: { color: tokens.border } },
      // Hide the 2nd axis' grid lines to avoid a double grid.
      splitLine: { show: !secondary, lineStyle: { color: tokens.border } },
    };
  };

  const valueAxes = ySecondary
    ? [valueAxis(false), valueAxis(true)]
    : [valueAxis(false)];

  // The accent ramp counts accent series only, so a muted one does not fade the rest.
  let accentIndex = 0;
  const echSeries = series.map((s) =>
    toEchartsSeries(s, s.tone === "muted" ? 0 : accentIndex++, opts),
  );
  const area = bandArea(category, opts);
  if (area && echSeries[0]) echSeries[0].markArea = area;

  return {
    animation: false,
    grid: {
      left: 8,
      right: 16,
      top: legend ? 32 : 8,
      bottom: 8,
      containLabel: true,
    },
    tooltip: {
      ...tooltipChrome(tokens),
      trigger: "axis",
      axisPointer: {
        type: "shadow",
        shadowStyle: { color: withAlpha(tokens.textSecondary, 0.08) },
      },
      formatter: (
        ps: Array<{
          axisValueLabel?: string;
          name?: string;
          seriesName?: string;
          value: number | null;
        }>,
      ) => {
        const head = ps[0]?.axisValueLabel ?? ps[0]?.name ?? "";
        const lines = ps.map((p) => `${p.seriesName ?? ""}: ${fmt(p.value)}`);
        return [head, ...lines].join("<br/>");
      },
    },
    ...(legend
      ? {
          legend: {
            show: true,
            // echarts 6 lays the unpositioned legend over the bottom category
            // labels; pin it to the top strip grid.top already reserves (#89).
            top: 0,
            data: series.map((s) => s.name),
            textStyle: { color: tokens.textPrimary },
          },
        }
      : {}),
    xAxis: horizontal ? valueAxes : categoryAxis,
    yAxis: horizontal ? categoryAxis : valueAxes,
    series: echSeries,
  };
}

/**
 * Build the ECharts `option` for a declarative chart. Pie (single-measure) and
 * cartesian (bar/line/area/scatter, optionally stacked / dual-axis) are the two
 * shapes; the first series' `type` selects pie vs cartesian.
 */
export function buildChartOption(
  data: ChartData,
  opts: BuildChartOptionOpts,
): Record<string, unknown> {
  if (!data || data.series.length === 0 || data.category.length === 0) {
    return {};
  }
  return isPie(data.series)
    ? buildPieOption(data, opts)
    : buildCartesianOption(data, opts);
}
