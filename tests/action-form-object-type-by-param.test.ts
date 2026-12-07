// @vitest-environment jsdom
//
// `object_type_by_param`: a row picker whose target type a SIBLING parameter
// chooses ("a person or a team?" then "who?").
//
//   { key: "agent_id", type: "object_reference",
//     object_type_by_param: { param: "agent_type",
//                             types: { person: "user", organization: "organization" } } }
//
// The picker searches the type the sibling's CURRENT value names. Until the
// sibling names one there is nothing to search, so the picker is disabled.
// When the sibling changes, what was picked and what was found belonged to
// the other type: both are dropped, so a person's id can never be submitted
// as a team's.

import { flushSync, mount, unmount } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import ActionFormRenderer from "../components/ActionFormRenderer.svelte";
import { relationshipTypeCode } from "../components/action-form-renderer-relationships";

const BY_PARAM = {
  param: "agent_type",
  types: { person: "user", organization: "organization" },
};

const PARAMETERS = [
  {
    key: "agent_type",
    label: "Agent type",
    type: "enum",
    options: [
      { value: "person", label: "Person" },
      { value: "organization", label: "Team" },
    ],
  },
  {
    key: "agent_id",
    label: "Assigned agent",
    type: "object_reference",
    object_type_by_param: BY_PARAM,
  },
];

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;

afterEach(() => {
  if (component) {
    unmount(component);
    component = undefined;
  }
  target?.remove();
  target = undefined;
});

function render(props: Record<string, unknown>) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(ActionFormRenderer, {
    target,
    props: {
      action: { key: "assign_field_work", label: "Assign" },
      mode: "admin-execute",
      parameters: PARAMETERS,
      ...props,
    },
  });
  flushSync();
  return target;
}

async function settle() {
  await Promise.resolve();
  await Promise.resolve();
  flushSync();
}

function select(t: HTMLElement): HTMLSelectElement {
  return t.querySelector("select[name='agent_type']") as HTMLSelectElement;
}

function combobox(t: HTMLElement): HTMLInputElement {
  return t.querySelector("input[role='combobox']") as HTMLInputElement;
}

async function choose(t: HTMLElement, value: string) {
  const el = select(t);
  el.value = value;
  el.dispatchEvent(new Event("change", { bubbles: true }));
  await settle();
}

// A person leaves the picker to change the sibling, then comes back: the
// list closes as they leave (Tab here) and asks again on its next opening.
async function open(t: HTMLElement) {
  const input = combobox(t);
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
  input.blur();
  await settle();
  input.focus();
  input.dispatchEvent(new Event("focus", { bubbles: true }));
  await settle();
}

function options(t: HTMLElement): HTMLElement[] {
  return Array.from(
    t.querySelectorAll<HTMLElement>("[role='option']:not([aria-disabled])"),
  );
}

function rawValues(seen: Record<string, unknown>[]): Record<string, unknown> {
  const last = seen[seen.length - 1] as {
    form?: { raw_values?: Record<string, unknown> };
  };
  return last?.form?.raw_values ?? {};
}

describe("relationshipTypeCode", () => {
  it("reads the type the sibling's value names", () => {
    const p = PARAMETERS[1];
    expect(relationshipTypeCode(p, { agent_type: "person" })).toBe("user");
    expect(relationshipTypeCode(p, { agent_type: "organization" })).toBe(
      "organization",
    );
  });

  it("names no type without a sibling value, or with one in no entry", () => {
    const p = PARAMETERS[1];
    expect(relationshipTypeCode(p)).toBe("");
    expect(relationshipTypeCode(p, {})).toBe("");
    expect(relationshipTypeCode(p, { agent_type: "robot" })).toBe("");
  });

  it("keeps a declared object_type whatever the values say", () => {
    const p = { key: "who", type: "object_reference", object_type: "user" };
    expect(relationshipTypeCode(p, { agent_type: "organization" })).toBe(
      "user",
    );
  });
});

describe("a picker whose target a sibling chooses", () => {
  it("is disabled until the sibling names a type", async () => {
    const t = render({ searchEntities: vi.fn(async () => []) });
    expect(combobox(t).disabled).toBe(true);
    await choose(t, "person");
    expect(combobox(t).disabled).toBe(false);
  });

  it("searches the type the sibling's current value names", async () => {
    const searchEntities = vi.fn(async () => []);
    const t = render({ searchEntities });
    await choose(t, "person");
    await open(t);
    expect(searchEntities.mock.calls.at(-1)?.[0]).toBe("user");
    await choose(t, "organization");
    await open(t);
    expect(searchEntities.mock.calls.at(-1)?.[0]).toBe("organization");
  });

  it("drops the pick and the results of the other type when the sibling changes", async () => {
    const seen: Record<string, unknown>[] = [];
    const searchEntities = vi.fn(async (typeCode: string) =>
      typeCode === "user"
        ? [{ value: "u-1", label: "Maria" }]
        : [{ value: "o-1", label: "Equipa Norte" }],
    );
    const t = render({
      searchEntities,
      onchange: (payload: Record<string, unknown>) => seen.push(payload),
    });
    await choose(t, "person");
    await open(t);
    const maria = options(t).find((el) => el.textContent?.includes("Maria"));
    expect(maria).toBeTruthy();
    maria?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    await settle();
    expect(rawValues(seen).agent_id).toBe("u-1");

    await choose(t, "organization");
    expect(rawValues(seen).agent_id ?? "").toBe("");
    await open(t);
    const labels = options(t).map((el) => el.textContent?.trim());
    expect(labels).toEqual(["Equipa Norte"]);
  });

  it("keeps a value the form opened with", async () => {
    const seen: Record<string, unknown>[] = [];
    render({
      searchEntities: vi.fn(async () => []),
      parameters: [
        { ...PARAMETERS[0], default_value: "person" },
        { ...PARAMETERS[1], default_value: "u-9" },
      ],
      onchange: (payload: Record<string, unknown>) => seen.push(payload),
    });
    await settle();
    expect(rawValues(seen).agent_id).toBe("u-9");
  });
});
