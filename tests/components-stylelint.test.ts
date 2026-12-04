// Component CSS gets the same stylelint rules as the docs site
// (site/.stylelintrc.json: declaration-strict-value and aiaiai/token-roles),
// so a raw `1px`, `6px` or hex in a component fails CI. `lint:tokens`
// covers site/src only, and no workflow ran it over components/, so these
// rules never gated the package itself.
//
// KNOWN lists the problems still in the package, by file, as
// "<rule>: <message>". Line numbers are left out so an unrelated edit
// does not break the list. The list only shrinks: a new problem fails
// this test, and so does fixing a listed one until its entry is removed.

import { join } from "node:path";
import stylelint from "stylelint";
import { beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "..");
const CONFIG = join(ROOT, "site/.stylelintrc.json");

const BORDER = (prop: string) =>
  `aiaiai/token-roles: Border shorthand "${prop}" contains a raw width value. Use a --border-width token`;
const SPACE = (prop: string) =>
  `aiaiai/token-roles: Expected "${prop}" to use a --space-* semantic token or component token`;
const STRICT = (value: string, prop: string) =>
  `scale-unlimited/declaration-strict-value: Expected variable, function or keyword for "${value}" of "${prop}"`;

const KNOWN: Record<string, string[]> = {
  "Calendar.svelte": [
    STRICT("{ev.color", "color"),
    STRICT("{ev.color", "color"),
    STRICT("{ev.color", "color"),
  ],
  "CallToAction.svelte": [BORDER("border")],
  "CheckAnswers.svelte": [
    BORDER("border-bottom"),
    SPACE("margin"),
    STRICT("-1px", "margin"),
  ],
  "Confirmation.svelte": [BORDER("border")],
  "ConsentManager.svelte": [BORDER("border-top")],
  "EChart.svelte": [BORDER("border-block-end")],
  "FaqList.svelte": [BORDER("border-bottom")],
  "LayoutCompactMobile.svelte": [SPACE("gap"), STRICT("2px", "gap")],
  "NotificationBell.svelte": [SPACE("margin-top"), STRICT("6px", "margin-top")],
  "PhaseTimeline.svelte": [SPACE("margin"), STRICT("-1px", "margin")],
  "RankingBoard.svelte": [BORDER("border")],
  "ResultsChart.svelte": [BORDER("border-block-end")],
  "SealChip.svelte": [SPACE("margin"), STRICT("-1px", "margin")],
  "SearchInput.svelte": [SPACE("margin"), STRICT("-1px", "margin")],
  "ServiceFlow.svelte": [BORDER("border"), BORDER("border-top")],
  "SiteFooter.svelte": [BORDER("border-top")],
  "Status.svelte": [
    'aiaiai/token-roles: Expected "box-shadow" to use a --color-* semantic token or component token',
  ],
  "StatusTimeline.svelte": [SPACE("margin"), STRICT("-1px", "margin")],
  "Testimonial.svelte": [BORDER("border-left")],
  "TextSizeAdjuster.svelte": [SPACE("margin"), STRICT("-1px", "margin")],
  "VotingWidget.svelte": [BORDER("border")],
};

let results: stylelint.LintResult[] = [];

beforeAll(async () => {
  ({ results } = await stylelint.lint({
    files: ["components/**/*.svelte", "components/**/*.css"],
    cwd: ROOT,
    configFile: CONFIG,
    allowEmptyInput: true,
  }));
}, 120_000);

function problems(rs: stylelint.LintResult[]): Record<string, string[]> {
  const byFile: Record<string, string[]> = {};
  for (const r of rs) {
    if (!r.warnings.length) continue;
    const file = r.source!.split("/components/").pop()!;
    byFile[file] = r.warnings
      .map((w) => `${w.rule}: ${w.text.replace(` (${w.rule})`, "")}`)
      .sort();
  }
  return byFile;
}

describe("component CSS passes the design-system stylelint rules", () => {
  it("lints every component, with the rules loaded", async () => {
    expect(results.length).toBeGreaterThan(100);
    for (const r of results) {
      expect(r.invalidOptionWarnings, r.source).toEqual([]);
      expect(r.parseErrors, r.source).toEqual([]);
    }
    // A raw border width must be reported, or the plugin did not load.
    const probe = await stylelint.lint({
      code: "<style>.x { border: 1px solid var(--color-border); }</style>",
      codeFilename: join(ROOT, "components/Probe.svelte"),
      configFile: CONFIG,
    });
    expect(problems(probe.results)).toEqual({
      "Probe.svelte": [BORDER("border")],
    });
  });

  it("has no problems beyond the known ones", () => {
    expect(problems(results)).toEqual(KNOWN);
  });
});
