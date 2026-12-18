// @vitest-environment jsdom
// Modal's dialog takes its name from `title` (aria-label) or a `header`
// snippet (aria-labelledby). With neither, it had no accessible name, and
// nothing said so: a screen reader announced only "dialog". An untitled
// modal names itself the way Popover does, with `aria-label` or
// `aria-labelledby` passed through, and a modal opened with no name at all
// warns, as <Tab> does outside <Tabs>.

import { afterEach, describe, expect, it, vi } from "vitest";
import { createRawSnippet, flushSync, mount, unmount } from "svelte";
import Modal from "../components/Modal.svelte";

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
  app = mount(Modal, {
    target,
    props: { open: true, onclose: () => {}, ...props },
  });
  flushSync();
  const dialog = target.querySelector('[role="dialog"]') as HTMLElement;
  const named = warn.mock.calls.filter((c) =>
    String(c[0]).includes("<Modal> has no accessible name"),
  );
  return { dialog, warned: named.length > 0 };
}

const header = createRawSnippet(() => ({
  render: () => "<span>Custom header</span>",
}));

describe("Modal's accessible name", () => {
  it("a titled modal is named by its title, with no warning", () => {
    const { dialog, warned } = open({ title: "Rename" });
    expect(dialog.getAttribute("aria-label")).toBe("Rename");
    expect(warned).toBe(false);
  });

  it("a header snippet names it, with no warning", () => {
    const { dialog, warned } = open({ header });
    const id = dialog.getAttribute("aria-labelledby");
    expect(id && document.getElementById(id)?.textContent).toBe(
      "Custom header",
    );
    expect(warned).toBe(false);
  });

  it("an untitled modal is named by the aria-label passed to it, with no warning", () => {
    const { dialog, warned } = open({ "aria-label": "Photo preview" });
    expect(dialog.getAttribute("aria-label")).toBe("Photo preview");
    expect(warned).toBe(false);
  });

  it("an untitled modal can point aria-labelledby at its own content, with no warning", () => {
    const { dialog, warned } = open({ "aria-labelledby": "photo-caption" });
    expect(dialog.getAttribute("aria-labelledby")).toBe("photo-caption");
    expect(warned).toBe(false);
  });

  it("a modal opened with no name at all warns", () => {
    const { dialog, warned } = open({});
    expect(dialog.hasAttribute("aria-label")).toBe(false);
    expect(dialog.hasAttribute("aria-labelledby")).toBe(false);
    expect(warned).toBe(true);
  });

  it("a closed modal with no name does not warn", () => {
    const { warned } = open({ open: false });
    expect(warned).toBe(false);
  });
});
