// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { mount, unmount, flushSync } from "svelte";
import ActionFormRenderer from "../components/ActionFormRenderer.svelte";
import Combobox from "../components/Combobox.svelte";
import Input from "../components/Input.svelte";
import Select from "../components/Select.svelte";
import DatePicker from "../components/DatePicker.svelte";
import Textarea from "../components/Textarea.svelte";

const mounted: Array<ReturnType<typeof mount>> = [];

function mountEl(Component: any, props: Record<string, unknown>) {
  const target = document.createElement("div");
  document.body.appendChild(target);
  const inst = mount(Component, { target, props });
  flushSync();
  mounted.push(inst);
  return target;
}

afterEach(() => {
  while (mounted.length) {
    const inst = mounted.pop();
    if (inst) unmount(inst);
  }
  document.body.innerHTML = "";
});

describe("Uniform required-field label indicators", () => {
  it("renders a visual asterisk on Input, Textarea, Select, DatePicker, Combobox when required", () => {
    for (const [Comp, extra] of [
      [Input, {}],
      [Textarea, {}],
      [Select, { options: [{ value: "a", label: "A" }] }],
      [DatePicker, {}],
      [Combobox, { items: [{ value: "a", label: "A" }] }],
    ] as const) {
      const reqEl = mountEl(Comp, { label: "Field", required: true, ...extra });
      expect(reqEl.querySelector(".required-mark")?.textContent).toBe("*");

      const optEl = mountEl(Comp, { label: "Field", required: false, ...extra });
      expect(optEl.querySelector(".required-mark")).toBeNull();
    }
  });

  it("hides the form-level required legend when no field is required", () => {
    const el = mountEl(ActionFormRenderer, {
      action: { key: "create", label: "Create" },
      mode: "admin-execute",
      parameters: [{ key: "notes", label: "Notes", type: "string", required: false }],
    });
    expect(el.querySelector("[data-testid='afr-required-legend']")).toBeNull();
  });
});

describe("Combobox & ActionFormRenderer inline creation", () => {
  it("renders a footer create button inside Combobox popover and calls oncreate with the query", () => {
    const oncreate = vi.fn();
    const el = mountEl(Combobox, {
      label: "Location",
      items: [],
      oncreate,
      createLabel: (q: string) => (q ? `Criar "${q}"` : "Criar Local"),
    });
    const input = el.querySelector("input") as HTMLInputElement;
    input.dispatchEvent(new FocusEvent("focus", { bubbles: true }));
    flushSync();

    const btn = document.body.querySelector("[data-testid='combobox-create']") as HTMLButtonElement | null;
    expect(btn).not.toBeNull();
    expect(btn?.textContent).toContain("Criar Local");

    btn?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    flushSync();
    expect(oncreate).toHaveBeenCalledWith("");
  });

  it("auto-selects the created record in ActionFormRenderer and respects canCreateInline: false", async () => {
    const createEntity = vi.fn(async () => ({ value: "loc-99", label: "Parque Central" }));
    const searchEntities = vi.fn(async () => []);
    let lastPayload: Record<string, unknown> = {};

    const el = mountEl(ActionFormRenderer, {
      action: { key: "__create", label: "Create Asset" },
      mode: "admin-execute",
      searchEntities,
      createEntity,
      onchange: (p: Record<string, unknown>) => {
        lastPayload = p;
      },
      parameters: [
        {
          key: "rel:location",
          label: "Location",
          type: "relationship",
          required: true,
          relationship: {
            relCode: "location",
            targetTypeCode: "onto_location",
            targetDisplayName: "Local",
            cardinality: "many_to_one",
            canCreateInline: true,
          },
        },
        {
          key: "rel:locked",
          label: "Locked",
          type: "relationship",
          required: false,
          relationship: {
            relCode: "locked",
            targetTypeCode: "onto_org",
            targetDisplayName: "Org",
            cardinality: "many_to_one",
            canCreateInline: false,
          },
        },
      ],
    });

    const inputs = el.querySelectorAll("input[role='combobox']");
    expect(inputs.length).toBe(2);

    // Open locked picker → no create button
    (inputs[1] as HTMLInputElement).dispatchEvent(new FocusEvent("focus", { bubbles: true }));
    flushSync();
    expect(document.body.querySelector("[data-testid='combobox-create']")).toBeNull();

    // Open creatable picker → create button appears once search settles and auto-selects
    (inputs[0] as HTMLInputElement).dispatchEvent(new FocusEvent("focus", { bubbles: true }));
    flushSync();
    await vi.waitFor(() => {
      expect(document.body.querySelector("[data-testid='combobox-create']")).not.toBeNull();
    });
    const createBtn = document.body.querySelector("[data-testid='combobox-create']") as HTMLButtonElement;
    createBtn.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    await vi.waitFor(() => {
      expect(createEntity).toHaveBeenCalledWith("onto_location", "", "Local");
      const form = lastPayload.form as { raw_values?: Record<string, unknown> } | undefined;
      expect(form?.raw_values?.["rel:location"]).toBe("loc-99");
    });
  });

  it("renders collapsible/collapsed sections using <details>", () => {
    const nameParam = { key: "name", label: "Name", type: "string", required: true };
    const confParam = { key: "confidentiality", label: "Confidentiality", type: "string", required: false };
    const el = mountEl(ActionFormRenderer, {
      action: { key: "__create", label: "Create" },
      mode: "admin-execute",
      schema: {
        action: { key: "__create", label: "Create" },
        parameters: [nameParam, confParam],
        sections: [
          {
            key: "core",
            label: "Core",
            order: 0,
            columns: 1,
            parameters: [nameParam],
          },
          {
            key: "advanced",
            label: "Advanced",
            order: 1,
            columns: 1,
            collapsible: true,
            collapsed: true,
            parameters: [confParam],
          },
        ],
      },
    });
    const details = el.querySelector("details") as HTMLDetailsElement | null;
    expect(details).not.toBeNull();
    expect(details?.open).toBe(false);
    expect(details?.querySelector("summary")?.textContent?.trim()).toBe("Advanced");
  });
});
