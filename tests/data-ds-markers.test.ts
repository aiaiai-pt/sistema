// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { mount, unmount } from "svelte";
import * as svelteParser from "svelte-eslint-parser";
import * as tsParser from "@typescript-eslint/parser";
import { describe, expect, it } from "vitest";
import Alert from "../components/Alert.svelte";
import Badge from "../components/Badge.svelte";
import Button from "../components/Button.svelte";
import Card from "../components/Card.svelte";
import CollapsibleSection from "../components/CollapsibleSection.svelte";
import EmptyState from "../components/EmptyState.svelte";
import Input from "../components/Input.svelte";
import Modal from "../components/Modal.svelte";
import Panel from "../components/Panel.svelte";
import Tabs from "../components/Tabs.svelte";
import TabList from "../components/TabList.svelte";
import Textarea from "../components/Textarea.svelte";

const REPO_ROOT = resolve(import.meta.dirname, "..");

function toKebab(filename: string): string {
  return filename
    .replace(/\.svelte$/, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase();
}

function collectTopHtmlElements(nodes: any[], out: any[] = []): any[] {
  for (const n of nodes ?? []) {
    if (!n) continue;
    if (n.type === "SvelteElement") {
      if (
        n.kind === "html" ||
        (n.kind === "special" && n.name?.name === "element")
      ) {
        out.push(n);
      }
    } else if (
      n.type === "SvelteIfBlock" ||
      n.type === "SvelteEachBlock" ||
      n.type === "SvelteKeyBlock"
    ) {
      collectTopHtmlElements(n.children, out);
      if (n.else) collectTopHtmlElements(n.else.children, out);
    }
  }
  return out;
}

describe("deterministic data-ds root markers across @aiaiai-pt/design-system", () => {
  it("AST contract: every exported component with a top-level HTML root emits data-ds=\"<kebab-name>\"", () => {
    const indexSrc = readFileSync(resolve(REPO_ROOT, "components/index.js"), "utf8");
    const files = [
      ...indexSrc.matchAll(/from\s+"\.\/([A-Za-z0-9_]+\.svelte)"/g),
    ].map((m) => m[1]);
    expect(files.length).toBeGreaterThan(100);

    const missing: string[] = [];
    for (const f of files) {
      const src = readFileSync(resolve(REPO_ROOT, "components", f), "utf8");
      const ast = svelteParser.parseForESLint(src, { parser: tsParser }).ast;
      const topHtml = collectTopHtmlElements(ast.body);
      if (topHtml.length === 0) continue; // delegates directly to another DS component
      const expected = toKebab(f);
      const hasMarker = topHtml.some((el) =>
        (el.startTag?.attributes ?? []).some(
          (a: any) =>
            a.type === "SvelteAttribute" &&
            a.key?.name === "data-ds" &&
            a.value?.[0]?.value === expected,
        ),
      );
      if (!hasMarker) missing.push(`${f} (expected data-ds="${expected}")`);
    }

    expect(missing).toEqual([]);
  }, 30_000);

  const mountCases: Array<{
    name: string;
    component: any;
    props: Record<string, unknown>;
    expected: string;
  }> = [
    { name: "Alert", component: Alert, props: { title: "Notice" }, expected: "alert" },
    { name: "Badge", component: Badge, props: {}, expected: "badge" },
    { name: "Button", component: Button, props: { "data-testid": "btn-1" }, expected: "button" },
    { name: "Card", component: Card, props: {}, expected: "card" },
    {
      name: "CollapsibleSection",
      component: CollapsibleSection,
      props: { title: "More" },
      expected: "collapsible-section",
    },
    { name: "EmptyState", component: EmptyState, props: { title: "Empty" }, expected: "empty-state" },
    { name: "Input", component: Input, props: { label: "Name" }, expected: "input" },
    { name: "Modal", component: Modal, props: { open: true, title: "Confirm" }, expected: "modal" },
    { name: "Panel", component: Panel, props: { open: true, title: "Details" }, expected: "panel" },
    { name: "Tabs", component: Tabs, props: { value: "a" }, expected: "tabs" },
    { name: "Textarea", component: Textarea, props: { label: "Notes" }, expected: "textarea" },
  ];

  for (const tc of mountCases) {
    it(`DOM contract: <${tc.name}> renders [data-ds="${tc.expected}"] cleanly`, () => {
      const target = document.createElement("div");
      document.body.appendChild(target);
      const instance = mount(tc.component, { target, props: tc.props });
      try {
        const el = target.querySelector(`[data-ds="${tc.expected}"]`);
        expect(el, `Expected [data-ds="${tc.expected}"] in DOM`).not.toBeNull();
      } finally {
        unmount(instance);
        target.remove();
      }
    });
  }

  it("DOM contract: {...rest} props and class pass through without regression alongside data-ds", () => {
    const target = document.createElement("div");
    document.body.appendChild(target);
    const instance = mount(Button, {
      target,
      props: { "data-testid": "my-btn", class: "custom-cls", "aria-label": "Save" },
    });
    try {
      const btn = target.querySelector("button");
      expect(btn?.getAttribute("data-ds")).toBe("button");
      expect(btn?.getAttribute("data-testid")).toBe("my-btn");
      expect(btn?.getAttribute("aria-label")).toBe("Save");
      expect(btn?.classList.contains("custom-cls")).toBe(true);
    } finally {
      unmount(instance);
      target.remove();
    }
  });

  it("DOM contract: TabList inside Tabs renders [data-ds=\"tab-list\"]", () => {
    const target = document.createElement("div");
    document.body.appendChild(target);
    const instance = mount(TabList, { target, props: {} });
    try {
      expect(target.querySelector('[data-ds="tab-list"]')).not.toBeNull();
    } finally {
      unmount(instance);
      target.remove();
    }
  });
});
