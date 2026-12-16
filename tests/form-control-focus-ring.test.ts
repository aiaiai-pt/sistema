// @vitest-environment jsdom
//
// atelier#1891 — WCAG 2.4.7 Focus Visible on the form controls. Each control
// dropped the outline on focus and only darkened its 1px border, a change of
// about 1.8:1 a keyboard user cannot find (an Atelier admin keyboard walk; the
// console drew the ring itself, keyed on the `data-ds` markers). A keyboard
// focus now draws the DS focus ring on every one of them.
//
// jsdom matches `:focus-visible` but resolves no `var()` in the `outline`
// shorthand, so the test reads the rules the component's own stylesheet gives
// the focused element: the last one that sets `outline` is the one that
// applies (every rule here has the same specificity, a class and a pseudo).

import { flushSync, mount, unmount } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import Combobox from "../components/Combobox.svelte";
import DatePicker from "../components/DatePicker.svelte";
import DateRangePicker from "../components/DateRangePicker.svelte";
import DateTimePicker from "../components/DateTimePicker.svelte";
import FilterPanel from "../components/FilterPanel.svelte";
import Input from "../components/Input.svelte";
import MoneyInput from "../components/MoneyInput.svelte";
import OptionGrid from "../components/OptionGrid.svelte";
import SearchInput from "../components/SearchInput.svelte";
import Select from "../components/Select.svelte";
import Textarea from "../components/Textarea.svelte";
import { injectComponentCss } from "./fixtures/component-css";

const RING = "var(--focus-ring-width) solid var(--focus-ring-color)";

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;
let removeCss: (() => void) | undefined;

afterEach(() => {
  if (component) unmount(component);
  removeCss?.();
  target?.remove();
  component = undefined;
  removeCss = undefined;
  target = undefined;
});

/** The `outline` the stylesheet gives `el` as it is now (focused or not). */
function outlineOf(el: Element): string {
  let outline = "";
  for (const sheet of document.styleSheets) {
    for (const rule of sheet.cssRules) {
      if (!(rule instanceof CSSStyleRule)) continue;
      const value = rule.style.getPropertyValue("outline");
      if (value && el.matches(rule.selectorText)) outline = value;
    }
  }
  return outline.replace(/\s+/g, " ").trim();
}

type Case = {
  name: string;
  file: string;
  Component: unknown;
  props: Record<string, unknown>;
  /** The element that takes focus; the one whose outline is read. */
  control: string;
  ringOn?: (control: Element) => Element;
};

const CASES: Case[] = [
  { name: "Input", file: "components/Input.svelte", Component: Input, props: { label: "Name" }, control: "input" },
  {
    name: "Select",
    file: "components/Select.svelte",
    Component: Select,
    props: { label: "State", options: [{ value: "a", label: "A" }] },
    control: "select",
  },
  { name: "Textarea", file: "components/Textarea.svelte", Component: Textarea, props: { label: "Notes" }, control: "textarea" },
  { name: "MoneyInput", file: "components/MoneyInput.svelte", Component: MoneyInput, props: { label: "Amount" }, control: "input" },
  { name: "DatePicker", file: "components/DatePicker.svelte", Component: DatePicker, props: { label: "Date" }, control: "button" },
  { name: "DateRangePicker", file: "components/DateRangePicker.svelte", Component: DateRangePicker, props: { label: "Period" }, control: "button" },
  {
    name: "DateTimePicker (time selects)",
    file: "components/DateTimePicker.svelte",
    Component: DateTimePicker,
    props: { label: "When", value: new Date(2026, 11, 16, 9, 15) },
    control: "select",
  },
  {
    name: "Combobox",
    file: "components/Combobox.svelte",
    Component: Combobox,
    props: { label: "Category", items: [{ value: "a", label: "A" }] },
    control: "input",
  },
  { name: "SearchInput", file: "components/SearchInput.svelte", Component: SearchInput, props: { label: "Search" }, control: "input" },
  {
    name: "FilterPanel (select filter)",
    file: "components/FilterPanel.svelte",
    Component: FilterPanel,
    props: { filters: [{ key: "state", label: "State", type: "select", options: [{ value: "a", label: "A" }] }] },
    control: "select",
  },
  {
    name: "OptionGrid (the card around the focused option)",
    file: "components/OptionGrid.svelte",
    Component: OptionGrid,
    props: { options: [{ value: "a", label: "A" }, { value: "b", label: "B" }] },
    control: "button[role='radio']",
    ringOn: (control) => control.closest(".option-card")!,
  },
];

describe("a keyboard focus draws the focus ring on every form control (atelier#1891)", () => {
  for (const c of CASES) {
    it(c.name, () => {
      target = document.createElement("div");
      document.body.appendChild(target);
      component = mount(c.Component as never, { target, props: c.props });
      flushSync();
      const control = target.querySelector<HTMLElement>(c.control);
      expect(control, `${c.name} renders ${c.control}`).not.toBeNull();
      removeCss = injectComponentCss(c.file, control!);
      const ringed = c.ringOn ? c.ringOn(control!) : control!;

      expect(outlineOf(ringed), "no ring while unfocused").not.toBe(RING);
      control!.focus();
      expect(document.activeElement).toBe(control);
      expect(outlineOf(ringed)).toBe(RING);
    });
  }
});
