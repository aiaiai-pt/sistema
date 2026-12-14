// The categorical data palette. A theme that defines `--color-data-1..8` gets one
// distinct colour per series (and per pie slice); a theme that defines none keeps
// today's alpha ramp off the accent, unchanged. Every palette colour stays
// ZRender-safe so ECharts can lift it on hover.
//
// @vitest-environment node

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse as zrParse, lift as zrLift } from "zrender/lib/tool/color.js";
import {
  buildChartOption,
  mutedColor,
  readPalette,
  seriesColor,
} from "../components/renderer/chart-option";
import type { ChartData } from "../components/renderer/aggregate";

const PALETTE = [
  "#4c88d3",
  "#069c82",
  "#bb731b",
  "#b167ab",
  "#58994a",
  "#c86459",
  "#8677ce",
  "#998704",
];
const RGB = [
  "rgb(76, 136, 211)",
  "rgb(6, 156, 130)",
  "rgb(187, 115, 27)",
  "rgb(177, 103, 171)",
];
const BASE = {
  accent: "#2563eb",
  textPrimary: "#111",
  textSecondary: "#6b7280",
  border: "#333",
  surface: "#fff",
};
const WITH_PALETTE = { ...BASE, palette: PALETTE };

type Series = { itemStyle: { color: string }; lineStyle?: { color: string } };
const series = (option: Record<string, unknown>) => option.series as Series[];

const three: ChartData = {
  category: ["Phone", "Desk", "Web"],
  series: [
    { name: "2025", type: "bar", data: [3, 4, 5] },
    { name: "2026", type: "line", data: [4, 5, 6] },
    { name: "Target", type: "bar", tone: "muted", data: [5, 5, 5] },
    { name: "2027", type: "bar", data: [5, 6, 7] },
  ],
};
const pie: ChartData = {
  category: ["Phone", "Desk", "Web"],
  series: [{ name: "Count", type: "pie", data: [3, 4, 5] }],
};

describe("seriesColor", () => {
  it("should_take_the_ith_palette_colour_when_a_palette_is_defined", () => {
    expect(
      PALETTE.slice(0, 4).map((_, i) => seriesColor(BASE.accent, i, PALETTE)),
    ).toEqual(RGB);
  });

  it("should_cycle_the_palette_after_its_last_colour", () => {
    expect(seriesColor(BASE.accent, 8, PALETTE)).toBe(
      seriesColor(BASE.accent, 0, PALETTE),
    );
    expect(seriesColor(BASE.accent, 9, PALETTE)).toBe(
      seriesColor(BASE.accent, 1, PALETTE),
    );
  });

  it("should_keep_the_accent_ramp_when_no_palette_or_an_empty_one_is_given", () => {
    for (let i = 0; i < 7; i++) {
      const ramp = seriesColor(BASE.accent, i);
      expect(seriesColor(BASE.accent, i, undefined)).toBe(ramp);
      expect(seriesColor(BASE.accent, i, [])).toBe(ramp);
    }
    expect(seriesColor(BASE.accent, 0)).toBe("rgb(37, 99, 235)");
    expect(seriesColor(BASE.accent, 5)).toBe("rgba(37, 99, 235, 0.35)");
  });

  it("should_emit_colours_zrender_can_parse_and_lift", () => {
    for (let i = 0; i < 8; i++) {
      const c = seriesColor(BASE.accent, i, PALETTE);
      expect(zrParse(c), c).toBeDefined();
      expect(typeof zrLift(c, -0.1), c).toBe("string");
    }
  });
});

describe("buildChartOption with a palette", () => {
  it("should_colour_each_series_from_the_palette_and_leave_the_muted_one_muted", () => {
    const [a, b, target, c] = series(
      buildChartOption(three, { tokens: WITH_PALETTE }),
    );
    expect(a.itemStyle.color).toBe(RGB[0]);
    expect(b.lineStyle!.color).toBe(RGB[1]);
    expect(target.itemStyle.color).toBe(mutedColor(BASE.textSecondary));
    // the muted series does not use up a palette colour
    expect(c.itemStyle.color).toBe(RGB[2]);
  });

  it("should_colour_each_pie_slice_from_the_palette", () => {
    const option = buildChartOption(pie, { tokens: WITH_PALETTE });
    expect(option.color).toEqual(RGB.slice(0, 3));
  });

  it("should_draw_exactly_what_it_draws_today_without_a_palette", () => {
    const [a, b, , c] = series(buildChartOption(three, { tokens: BASE }));
    expect([a.itemStyle.color, b.lineStyle!.color, c.itemStyle.color]).toEqual([
      seriesColor(BASE.accent, 0),
      seriesColor(BASE.accent, 1),
      seriesColor(BASE.accent, 2),
    ]);
    expect(buildChartOption(pie, { tokens: BASE }).color).toEqual(
      [0, 1, 2].map((i) => seriesColor(BASE.accent, i)),
    );
  });
});

describe("readPalette", () => {
  const from = (values: Record<string, string>) => (name: string) =>
    values[name] ?? "";

  it("should_read_data_1_to_8_in_order", () => {
    const values = Object.fromEntries(
      PALETTE.map((c, i) => [`--color-data-${i + 1}`, ` ${c} `]),
    );
    expect(readPalette(from(values))).toEqual(PALETTE);
  });

  it("should_return_undefined_when_the_theme_defines_no_palette", () => {
    expect(readPalette(from({}))).toBeUndefined();
  });

  it("should_stop_at_the_first_undefined_colour", () => {
    expect(
      readPalette(
        from({
          "--color-data-1": "#111111",
          "--color-data-2": "#222222",
          "--color-data-4": "#444444",
        }),
      ),
    ).toEqual(["#111111", "#222222"]);
  });
});

describe("the chart components read the palette tokens", () => {
  const src = (f: string) =>
    readFileSync(join(__dirname, "..", "components", f), "utf-8");

  it("EChart passes the palette read from --color-data-* into the chart tokens", () => {
    const echart = src("EChart.svelte");
    expect(echart).toMatch(
      /import\s*\{[^}]*\breadPalette\b[^}]*\}\s*from\s*"\.\/renderer\/chart-option"/,
    );
    expect(echart).toMatch(
      /palette:\s*readPalette\(\s*\(name\)\s*=>\s*token\(name,\s*""\)\s*\)/,
    );
  });

  it("ResultsChart (the no-JS sibling) paints its bars in --color-data-1, else the accent", () => {
    const fill =
      src("ResultsChart.svelte").match(
        /\.results-bar-fill\s*\{([^}]*)\}/,
      )?.[1] ?? "";
    expect(fill).toMatch(
      /background:\s*var\(--color-data-1,\s*var\(--color-accent\)\);/,
    );
  });
});
