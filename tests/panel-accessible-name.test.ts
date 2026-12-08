// @vitest-environment jsdom
// Panel names itself as Modal does: from `title` (aria-label) or a `header`
// snippet (aria-labelledby). With neither it had no accessible name in any
// mode: a dialog announced only "dialog", and a modeless `region` with no
// name is not exposed as a landmark at all. An untitled panel names itself
// with `aria-label` or `aria-labelledby` passed through, and a panel opened
// with no name at all warns, as Modal does.

import { afterEach, describe, expect, it, vi } from "vitest";
import { createRawSnippet, flushSync, mount, unmount } from "svelte";
import Panel from "../components/Panel.svelte";

let target: HTMLElement | undefined;
let app: Record<string, unknown> | undefined;

afterEach(() => {
  if (app) unmount(app);
  target?.remove();
  app = undefined;
  target = undefined;
  vi.restoreAllMocks();
});

function open(props: Record<string, unknown>) {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  target = document.createElement("div");
  document.body.appendChild(target);
  app = mount(Panel, {
    target,
    props: { open: true, onclose: () => {}, ...props },
  });
  flushSync();
  const panel = target.querySelector("aside") as HTMLElement;
  const warned = warn.mock.calls.some((c) =>
    String(c[0]).includes("<Panel> has no accessible name"),
  );
  return { panel, warned };
}

const header = createRawSnippet(() => ({
  render: () => "<span>Custom header</span>",
}));

const MODES = {
  dialog: {},
  modeless: { modeless: true },
  persistent: { persistent: true },
};

describe("Panel's accessible name", () => {
  for (const [mode, flags] of Object.entries(MODES)) {
    describe(`${mode} mode`, () => {
      it("a titled panel is named by its title, with no warning", () => {
        const { panel, warned } = open({ ...flags, title: "History" });
        expect(panel.getAttribute("aria-label")).toBe("History");
        expect(warned).toBe(false);
      });

      it("a header snippet names it, with no warning", () => {
        const { panel, warned } = open({ ...flags, header });
        const id = panel.getAttribute("aria-labelledby");
        expect(id && document.getElementById(id)?.textContent).toBe(
          "Custom header",
        );
        expect(warned).toBe(false);
      });

      it("an untitled panel is named by the aria-label passed to it, with no warning", () => {
        const { panel, warned } = open({ ...flags, "aria-label": "Filters" });
        expect(panel.getAttribute("aria-label")).toBe("Filters");
        expect(warned).toBe(false);
      });

      it("an untitled panel can point aria-labelledby at its own content, with no warning", () => {
        const { panel, warned } = open({
          ...flags,
          "aria-labelledby": "filters-heading",
        });
        expect(panel.getAttribute("aria-labelledby")).toBe("filters-heading");
        expect(warned).toBe(false);
      });

      it("a panel opened with no name at all warns", () => {
        const { panel, warned } = open({ ...flags });
        expect(panel.hasAttribute("aria-label")).toBe(false);
        expect(panel.hasAttribute("aria-labelledby")).toBe(false);
        expect(warned).toBe(true);
      });
    });
  }

  it("a closed panel with no name does not warn", () => {
    const { warned } = open({ open: false });
    expect(warned).toBe(false);
  });
});
