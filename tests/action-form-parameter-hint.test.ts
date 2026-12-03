// @vitest-environment jsdom
//
// atelier#2905 — a parameter's declared help line reaches the person.
//
// The form-surface.v1 field summary carries `hint` (the create parameter's
// `ui_schema.hint`, already in the reader's language: Atelier's A5 "New
// occurrence" says what a citizen reference looks like). The renderer passed
// no per-field help to any field component, so a host had no way to show it:
// the line never rendered. Contract pinned here:
//   - every field kind shows its `hint` as the field's help text (the DS
//     component's own `help` slot; Toggle and file, which have none, a line
//     in the field-help style under the control);
//   - an error on the field takes the slot, as a component's `help` already
//     yields to its `error`;
//   - no hint, or a blank one → no help line (today's output, unchanged);
//   - the select's own states (loading / no options) keep their message.

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ActionFormRenderer from "../components/ActionFormRenderer.svelte";

const ACTION = { key: "__create", label: "New occurrence" };
const HINT = "A portal account id or a ticket number such as cit-00042.";

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;

beforeEach(() => {
  // The map fields reverse-geocode their opening pin; nothing here needs it.
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response("[]", { headers: { "content-type": "application/json" } }),
    ),
  );
});

afterEach(() => {
  if (component) {
    unmount(component);
    component = undefined;
  }
  target?.remove();
  target = undefined;
  vi.unstubAllGlobals();
});

function render(
  parameters: Record<string, unknown>[],
  props: Record<string, unknown> = {},
) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(ActionFormRenderer, {
    target,
    props: {
      action: ACTION,
      mode: "admin-execute",
      parameters,
      searchEntities: async () => [],
      uploadFile: async () => ({ key: "k" }),
      ...props,
    },
  });
  flushSync();
  return target;
}

const KINDS: [string, Record<string, unknown>][] = [
  ["text", { type: "string" }],
  ["number", { type: "integer" }],
  ["currency", { type: "number", widget: "currency" }],
  ["textarea", { type: "string", widget: "textarea" }],
  ["toggle", { type: "boolean", widget: "toggle" }],
  ["slug", { type: "string", widget: "slug" }],
  ["json", { type: "json", widget: "json" }],
  ["date", { type: "date", widget: "date" }],
  ["datetime", { type: "datetime" }],
  ["enum", { type: "enum", options: [{ value: "phone", label: "Phone" }] }],
  ["yes/no", { type: "boolean" }],
  ["reference", { type: "object_reference", object_type: "onto_location" }],
  [
    "references",
    { type: "object_reference", object_type: "onto_location", multiple: true },
  ],
  ["file", { type: "file" }],
  ["geometry (point)", { type: "geometry", widget: "geometry" }],
  [
    "geometry (shape)",
    { type: "geometry", widget: "geometry", geometry_type: "Polygon" },
  ],
  ["geo (legacy)", { type: "geo" }],
];

const param = (
  spec: Record<string, unknown>,
  extra: Record<string, unknown> = {},
) => ({
  key: "field",
  label: "Field",
  required: false,
  ...spec,
  ...extra,
});

const occurrences = (root: HTMLElement, text: string) =>
  (root.textContent ?? "").split(text).length - 1;

describe("a parameter's hint is its field's help text", () => {
  it.each(KINDS)("%s: shows the hint once", (_kind, spec) => {
    const t = render([param(spec, { hint: HINT })]);
    expect(occurrences(t, HINT)).toBe(1);
  });

  it.each(KINDS)("%s: no hint → no help line (unchanged)", (_kind, spec) => {
    const t = render([param(spec)]);
    expect(occurrences(t, HINT)).toBe(0);
    expect(t.querySelector(".afr-param-help")).toBeNull();
  });

  it("a blank hint shows nothing", () => {
    const t = render([param({ type: "string" }, { hint: "   " })]);
    expect(t.querySelector(".afr-param-help")).toBeNull();
    expect(t.querySelector(".input-help")).toBeNull();
  });

  it("the text field's hint is its described-by help, for a screen reader too", () => {
    const t = render([param({ type: "string" }, { hint: HINT })]);
    const input = t.querySelector("input[name='field']") as HTMLInputElement;
    const describedBy = input.getAttribute("aria-describedby");
    expect(describedBy).toBeTruthy();
    expect(t.querySelector(`#${describedBy}`)?.textContent).toContain(HINT);
  });

  it("an error on the field takes the slot", () => {
    const t = render([param({ type: "string" }, { hint: HINT })], {
      fieldErrors: { field: "Citizen: never a name or a contact." },
    });
    expect(occurrences(t, "Citizen: never a name or a contact.")).toBe(1);
    expect(occurrences(t, HINT)).toBe(0);
  });

  it("an enum with no options keeps its own empty message", () => {
    const t = render([param({ type: "enum", options: [] }, { hint: HINT })], {
      noOptionsLabel: "No options available",
    });
    expect(occurrences(t, "No options available")).toBe(1);
    expect(occurrences(t, HINT)).toBe(0);
  });
});
