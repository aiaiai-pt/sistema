// @vitest-environment jsdom
//
// atelier#1274 — a time between the steps still shows.
//
// DateTimePicker offers minutes in steps (`minuteStep`, 5 by default). A value
// whose minute falls between them (13:29, written by an API or another client)
// matched no option, so the minute box opened empty: on Atelier's schedule edit
// form "Starts at" read "13 : __" for a schedule that runs at 13:29. The value
// itself was kept; only the box lied.
//
// Contract pinned here (the REAL DateTimePicker):
//   - a minute between the steps is shown, as its own option, in order;
//   - the stepped options are all still offered;
//   - a minute on a step adds nothing;
//   - changing the hour keeps the minute.

import { flushSync, mount, unmount } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import DateTimePicker from "../components/DateTimePicker.svelte";

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;

afterEach(() => {
  if (component) unmount(component);
  component = undefined;
  target?.remove();
  target = undefined;
});

function render(value: Date, onchange?: (d: Date) => void) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(DateTimePicker, {
    target,
    props: { label: "Starts at", value, onchange },
  });
  flushSync();
  const [hour, minute] = Array.from(target.querySelectorAll("select"));
  return { hour, minute };
}

const texts = (select: HTMLSelectElement) =>
  Array.from(select.options).map((o) => o.textContent?.trim());

describe("DateTimePicker: a minute between the steps", () => {
  it("shows 13:29 as 29, not an empty box", () => {
    const { minute } = render(new Date(2026, 11, 11, 13, 29));
    expect(minute.selectedIndex).toBeGreaterThanOrEqual(0);
    expect(minute.options[minute.selectedIndex].textContent?.trim()).toBe("29");
    expect(minute.value).toBe("29");
  });

  it("keeps every stepped minute, with 29 in its place", () => {
    const { minute } = render(new Date(2026, 11, 11, 13, 29));
    const shown = texts(minute);
    expect(shown).toHaveLength(13);
    expect(shown.slice(5, 8)).toEqual(["25", "29", "30"]);
  });

  it("adds nothing for a minute on a step", () => {
    const { minute } = render(new Date(2026, 11, 11, 13, 30));
    expect(texts(minute)).toHaveLength(12);
    expect(minute.value).toBe("30");
  });

  it("keeps the minute when the hour changes", () => {
    const seen: Date[] = [];
    const { hour } = render(new Date(2026, 11, 11, 13, 29), (d) =>
      seen.push(d),
    );
    hour.value = "14";
    hour.dispatchEvent(new Event("change", { bubbles: true }));
    flushSync();
    expect(seen.at(-1)?.getHours()).toBe(14);
    expect(seen.at(-1)?.getMinutes()).toBe(29);
  });
});
