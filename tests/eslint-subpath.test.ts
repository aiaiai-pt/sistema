import { describe, expect, it } from "vitest";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { Linter } from "eslint";
import * as svelteParser from "svelte-eslint-parser";
import * as tsParser from "@typescript-eslint/parser";
import plugin, {
  BANNED_ARIA_ROLES,
  BANNED_HTML_ELEMENTS,
  createFlatConfig,
} from "../eslint/index.js";

const REPO_ROOT = resolve(import.meta.dirname, "..");

function lintSvelte(code: string, filename = "Component.svelte") {
  const linter = new Linter({ configType: "flat" });
  const flatConfig = createFlatConfig({ svelteParser, tsParser });
  return linter.verify(code, [flatConfig], { filename });
}

describe("@aiaiai-pt/design-system/eslint subpath", () => {
  it("resolves via package.json exports and exposes rule metadata", () => {
    expect(plugin.rules["no-raw-ds-primitives"]).toBeTruthy();
    expect(Object.keys(BANNED_HTML_ELEMENTS).sort()).toEqual([
      "details",
      "dialog",
      "textarea",
    ]);
    expect(Object.keys(BANNED_ARIA_ROLES).sort()).toEqual([
      "alert",
      "dialog",
      "tab",
      "tablist",
    ]);

    const req = createRequire(resolve(REPO_ROOT, "package.json"));
    expect(req.resolve("@aiaiai-pt/design-system/eslint")).toBe(
      resolve(REPO_ROOT, "eslint/index.js"),
    );
  });

  const redCases = [
    {
      name: "raw <textarea>",
      code: `<script lang="ts">let v = $state("");</script><textarea bind:value={v}></textarea>`,
      replacement: "Textarea",
    },
    {
      name: "raw <dialog>",
      code: `<dialog open><p>Hi</p></dialog>`,
      replacement: "Modal",
    },
    {
      name: "raw <details>",
      code: `<details><summary>More</summary><p>Body</p></details>`,
      replacement: "CollapsibleSection",
    },
    {
      name: 'raw role="dialog"',
      code: `<div role="dialog" aria-modal="true"><p>Hi</p></div>`,
      replacement: "Modal",
    },
    {
      name: 'raw role="tablist"',
      code: `<div role="tablist"><button type="button">A</button></div>`,
      replacement: "Tabs / TabList",
    },
    {
      name: 'raw role="tab"',
      code: `<button type="button" role="tab">A</button>`,
      replacement: "Tab",
    },
    {
      name: 'raw role="alert"',
      code: `<div role="alert">Error</div>`,
      replacement: "Alert",
    },
  ];

  for (const tc of redCases) {
    it(`RED-FIRST AST: ${tc.name} MUST fail -> <${tc.replacement}>`, () => {
      const msgs = lintSvelte(tc.code, "Bad.svelte");
      expect(msgs).toHaveLength(1);
      expect(msgs[0].ruleId).toBe("aiaiai-ds/no-raw-ds-primitives");
      expect(msgs[0].message).toContain(tc.replacement);
    });
  }

  it("GREEN AST: DS components, HTML comments, and <script> strings pass cleanly", () => {
    const code = `
      <script lang="ts">
        import { Alert, CollapsibleSection, Modal, Tab, TabList, Tabs, Textarea } from "@aiaiai-pt/design-system";
        const sample = '<textarea></textarea><dialog role="dialog"></dialog><div role="alert"></div>';
        let text = $state("");
      </script>
      <!-- <textarea> <dialog> <details> <div role="tablist" role="tab" role="alert"> -->
      <Alert tone="info">{sample}</Alert>
      <Textarea bind:value={text} />
      <CollapsibleSection title="More"><p>Body</p></CollapsibleSection>
      <Tabs><TabList><Tab id="a">A</Tab></TabList></Tabs>
      <Modal open={false}><p>Hi</p></Modal>
    `;
    expect(lintSvelte(code, "Clean.svelte")).toEqual([]);
  });

  it('GREEN AST: <dialog role="dialog"> reports once (no double report)', () => {
    const msgs = lintSvelte(`<dialog role="dialog"><p>Hi</p></dialog>`);
    expect(msgs).toHaveLength(1);
    expect(msgs[0].message).toContain("Modal");
  });
});
