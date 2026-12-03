// @vitest-environment jsdom
//
// atelier#2905 — a host that owns the form gets no second <form> inside it.
//
// Atelier's create and edit pages wrap the renderer in their own <form> (their
// Create / Save buttons submit it) and pass `hideSubmit`. The renderer also
// wrapped its fields in a <form>, so the page carried a <form> inside a <form>.
// HTML forbids that: the browser drops the inner form when it parses the
// server's HTML, the DOM no longer matches what Svelte rendered, and every
// create page failed to hydrate (DEV 2026-12-03: "Failed to hydrate:
// HierarchyRequestError", Svelte's `node_invalid_placement_ssr: <form>`).
// Contract pinned here:
//   - `hideSubmit` (the host owns submit): the fields sit in a labelled group,
//     never a <form>;
//   - otherwise the renderer keeps its own labelled <form>, as before.

import { flushSync, mount, unmount } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import ActionFormRenderer from "../components/ActionFormRenderer.svelte";

const ACTION = { key: "__create", label: "New occurrence" };
const PARAMETERS = [{ key: "what_happened", label: "What happened", param_type: "string" }];

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;

afterEach(() => {
  if (component) unmount(component);
  target?.remove();
  component = undefined;
  target = undefined;
});

function render(props: Record<string, unknown>) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(ActionFormRenderer, {
    target,
    props: { action: ACTION, parameters: PARAMETERS, mode: "admin-execute", ...props },
  });
  flushSync();
  return target;
}

describe("ActionFormRenderer inside a host's form", () => {
  it("renders no <form> when the host owns submit (hideSubmit)", () => {
    const root = render({ hideSubmit: true });
    expect(root.querySelector("form")).toBeNull();
    const group = root.querySelector(".rendered-form");
    expect(group?.getAttribute("role")).toBe("group");
    expect(group?.getAttribute("aria-label")).toBe("New occurrence");
    expect(root.textContent).toContain("What happened");
  });

  it("keeps its own labelled <form> when it owns submit", () => {
    const root = render({});
    const form = root.querySelector("form.rendered-form");
    expect(form).not.toBeNull();
    expect(form?.getAttribute("aria-label")).toBe("New occurrence");
  });
});
