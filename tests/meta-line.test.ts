// @vitest-environment jsdom
//
// MetaLine: a quiet line of short facts under the thing they describe (where a
// number comes from, when its data last changed, when it was read), with an
// optional link at the end. A fact with no value says nothing rather than
// leaving an empty slot, and a line with nothing to say draws nothing.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { mount, unmount } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import MetaLine from "../components/MetaLine.svelte";
import { injectComponentCss } from "./fixtures/component-css";

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;
afterEach(() => {
  if (component) unmount(component);
  target?.remove();
  component = undefined;
  target = undefined;
});

const render = (props: Record<string, unknown>) => {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(MetaLine, { target, props }) as Record<string, unknown>;
  return target;
};

// Each fact as assistive technology hears it: the separators are hidden.
const facts = (root: HTMLElement) =>
  [...root.querySelectorAll("li")].map((li) => {
    const heard = li.cloneNode(true) as HTMLElement;
    heard.querySelectorAll('[aria-hidden="true"]').forEach((el) => el.remove());
    return heard.textContent?.replace(/\s+/g, " ").trim();
  });

describe("MetaLine", () => {
  it("should_say_each_fact_in_order_as_one_named_list", () => {
    const root = render({
      label: "About this number",
      items: [
        { key: "Only this record:", value: "Rua do Carmo" },
        { value: "All time" },
        {
          key: "Data last changed",
          value: "6 Dec, 08:53",
          datetime: "2026-12-06T08:53:06Z",
        },
      ],
    });
    const list = root.querySelector('ul[data-ds="meta-line"]')!;
    expect(list).not.toBeNull();
    expect(list.getAttribute("aria-label")).toBe("About this number");
    expect(facts(root)).toEqual([
      "Only this record: Rua do Carmo",
      "All time",
      "Data last changed 6 Dec, 08:53",
    ]);
  });

  it("should_mark_a_moment_as_a_time_a_machine_can_read", () => {
    const root = render({
      items: [
        { key: "Read", value: "14:32", datetime: "2026-12-08T14:32:00Z" },
      ],
    });
    const time = root.querySelector("time")!;
    expect(time.getAttribute("datetime")).toBe("2026-12-08T14:32:00Z");
    expect(time.textContent).toBe("14:32");
  });

  it("should_say_nothing_for_a_fact_without_a_value", () => {
    const root = render({
      items: [
        { key: "Data last changed", value: null },
        { key: "Read", value: "" },
        { value: "All time" },
      ],
    });
    expect(facts(root)).toEqual(["All time"]);
  });

  it("should_draw_nothing_when_there_is_nothing_to_say", () => {
    const root = render({ items: [{ key: "Read", value: null }] });
    expect(root.querySelector('[data-ds="meta-line"]')).toBeNull();
  });

  it("should_set_a_code_apart_from_the_words_around_it", () => {
    const root = render({
      items: [
        { value: "a5_occurrences_total", code: true },
        { value: "Occurrences" },
      ],
    });
    const [code, words] = [...root.querySelectorAll("li")];
    expect(code.querySelector("code")?.textContent).toBe(
      "a5_occurrences_total",
    );
    expect(words.querySelector("code")).toBeNull();
  });

  it("should_end_with_the_link_as_a_design_system_link", () => {
    const root = render({
      items: [{ value: "All time" }],
      link: {
        href: "/a5/analytics/overview?record=onto_location:1",
        label: "Open the full analysis",
      },
    });
    const items = [...root.querySelectorAll("li")];
    const link = items[items.length - 1].querySelector('a[data-ds="link"]')!;
    expect(link.getAttribute("href")).toBe(
      "/a5/analytics/overview?record=onto_location:1",
    );
    expect(link.textContent?.trim()).toBe("Open the full analysis");
  });

  it("should_draw_the_link_alone_when_it_is_all_there_is", () => {
    const root = render({ items: [], link: { href: "/x", label: "Open" } });
    expect(facts(root)).toEqual(["Open"]);
  });

  it("should_set_facts_apart_by_space_never_a_glyph_that_dangles_on_a_wrap", () => {
    const root = render({ items: [{ value: "A" }, { key: "Read at", value: "14:32" }, { value: "B" }] });
    expect(root.textContent ?? "").not.toMatch(/[·•|]/);
    expect(root.querySelectorAll(".meta-line-sep").length).toBe(0);
    expect(facts(root)).toEqual(["A", "Read at 14:32", "B"]);
  });

  it("should_flow_a_long_fact_as_text_so_its_key_never_splits_beside_its_value", () => {
    // A record title longer than the line: as a flex row, the key was squeezed
    // into a two-line column beside a two-line value. As text, the fact wraps
    // under itself and the key stays whole.
    const root = render({
      items: [{ key: "Only this record:", value: "Rua Seixada, Moure de Madalena, 3515-332 Viseu, Portugal" }],
    });
    const li = root.querySelector("li")!;
    const remove = injectComponentCss(resolve(__dirname, "../components/MetaLine.svelte"), li);
    try {
      expect(getComputedStyle(li).display).toBe("block");
      expect(facts(root)).toEqual(["Only this record: Rua Seixada, Moure de Madalena, 3515-332 Viseu, Portugal"]);
    } finally {
      remove();
    }
  });

  it("should_be_a_quieter_smaller_caption_that_stays_legible_with_codes_in_mono", () => {
    const tokens = readFileSync(resolve(__dirname, "../tokens/components.css"), "utf8");
    const token = (name: string) =>
      tokens.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].trim();
    // Smaller than the label of what it describes (cards label in --type-label-size).
    expect(token("--meta-line-size")).toBe("var(--type-caption-size)");
    // AA in every palette: muted text is for non-essential decoration only.
    expect(token("--meta-line-color")).toBe("var(--color-text-secondary)");
    expect(token("--meta-line-value-color")).toBe("var(--color-text)");
    // An identifier reads as one in any host, whatever the host's data font is.
    expect(token("--meta-line-code-font")).toBe("var(--font-mono)");
  });
});
