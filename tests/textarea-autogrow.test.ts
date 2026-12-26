// @vitest-environment jsdom
/**
 * Textarea `autoGrow`, `maxRows`, `bare`, and `element` props.
 *
 * Ensures agent chat / instruction inputs expand cleanly to multiline on both
 * user input and programmatic value changes, clamp at `maxRows` with scroll,
 * and embed borderlessly (`bare`) inside custom composer shells.
 */
import { afterEach, describe, expect, it } from "vitest";
import { flushSync, mount, unmount } from "svelte";
import Textarea from "../components/Textarea.svelte";

let target: HTMLElement | undefined;
let app: Record<string, unknown> | undefined;

afterEach(() => {
  if (app) unmount(app);
  target?.remove();
  app = undefined;
  target = undefined;
});

function mountTextarea(props: Record<string, unknown> = {}) {
  target = document.createElement("div");
  document.body.appendChild(target);
  app = mount(Textarea, { target, props }) as Record<string, unknown>;
  flushSync();
  const ta = target.querySelector("textarea") as HTMLTextAreaElement;
  return { root: target, ta };
}

describe("Textarea autoGrow and bare mode", () => {
  it("preserves static default behaviour when autoGrow is false", () => {
    const { ta } = mountTextarea({ label: "Notes", value: "hello" });
    expect(ta.classList.contains("textarea-autogrow")).toBe(false);
    expect(ta.classList.contains("textarea-bare")).toBe(false);
    expect(ta.style.height).toBe("");
    expect(ta.rows).toBe(3);
  });

  it("grows to fit scrollHeight when autoGrow is enabled", () => {
    const { ta } = mountTextarea({
      autoGrow: true,
      rows: 1,
      maxRows: 6,
      value: "First line\nSecond line\nThird line",
    });
    expect(ta.classList.contains("textarea-autogrow")).toBe(true);
    expect(ta.rows).toBe(1);

    // Simulate layout measurement in jsdom (line-height: 20px, 3 lines = 60px)
    Object.defineProperty(ta, "scrollHeight", { configurable: true, get: () => 68 });
    ta.style.lineHeight = "20px";
    ta.style.paddingTop = "4px";
    ta.style.paddingBottom = "4px";
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    flushSync();

    expect(ta.style.height).toBe("68px");
    expect(ta.style.overflowY).toBe("hidden");
  });

  it("clamps at maxRows and enables vertical scrolling when exceeded", () => {
    const { ta } = mountTextarea({
      autoGrow: true,
      rows: 1,
      maxRows: 4,
      value: "line\n".repeat(12),
    });
    Object.defineProperty(ta, "scrollHeight", { configurable: true, get: () => 240 });
    ta.style.lineHeight = "20px";
    ta.style.paddingTop = "4px";
    ta.style.paddingBottom = "4px";
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    flushSync();

    // 4 rows * 20px + 8px padding = 88px max
    expect(ta.style.height).toBe("88px");
    expect(ta.style.overflowY).toBe("auto");
  });

  it("supports bare mode for embedded chat/agent composers without losing semantics", () => {
    const { ta } = mountTextarea({
      bare: true,
      autoGrow: true,
      rows: 1,
      "aria-label": "Message Martha",
      placeholder: "Ask Martha…",
    });
    expect(ta.classList.contains("textarea-bare")).toBe(true);
    expect(ta.classList.contains("textarea-autogrow")).toBe(true);
    expect(ta.getAttribute("aria-label")).toBe("Message Martha");
  });
});
