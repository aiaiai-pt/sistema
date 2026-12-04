// @vitest-environment jsdom
//
// atelier#2838 (D3:lifecycle-drawer:numeric-date-format) — a form's dates
// can read in the host's language, unambiguously.
//
// DatePicker displays `dd/MM/yyyy` unless told otherwise, and ActionFormRenderer
// gave its pickers no locale and no format; DateTimePicker declared a
// `displayFormat` it never applied and passed its DatePicker only `locale`. On
// an English Atelier console the lifecycle drawer read "Effective date
// 03/12/2026" (12 March, to an English reader) beside console dates written
// "3 Dec 2026".
//
// Contract pinned here (the REAL renderer, DateTimePicker and DatePicker):
//   - ActionFormRenderer `dateLocale` (a date-fns Locale) and `dateFormat` (a
//     date-fns pattern) reach the `date` and `datetime` fields' pickers;
//   - DateTimePicker `dateFormat` reaches its DatePicker;
//   - unset → exactly today's display (`dd/MM/yyyy`, enUS calendar).

import { flushSync, mount, unmount } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { enGB, es, pt } from "date-fns/locale";
import ActionFormRenderer from "../components/ActionFormRenderer.svelte";
import DateTimePicker from "../components/DateTimePicker.svelte";

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;

afterEach(() => {
  if (component) unmount(component);
  component = undefined;
  target?.remove();
  target = undefined;
});

function mountInto(Component: any, props: Record<string, unknown>) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(Component, { target, props });
  flushSync();
  return target;
}

function renderForm(props: Record<string, unknown> = {}) {
  return mountInto(ActionFormRenderer, {
    action: { key: "deactivate_asset", label: "Deactivate" },
    mode: "admin-execute",
    parameters: [
      {
        key: "effective_at",
        label: "Effective date",
        type: "datetime",
        default_value: "2026-12-03T09:00:00",
      },
      {
        key: "inspected_on",
        label: "Inspected on",
        type: "date",
        default_value: "2026-12-03",
      },
    ],
    ...props,
  });
}

/** What each date picker shows, in document order. */
function shown(t: HTMLElement): string[] {
  return [...t.querySelectorAll(".datepicker-value")].map(
    (el) => el.textContent?.trim() ?? "",
  );
}

describe("ActionFormRenderer dates", () => {
  it("shows the host's unambiguous date in its language (datetime and date)", () => {
    const t = renderForm({ dateLocale: enGB, dateFormat: "PP" });
    expect(shown(t)).toEqual(["3 Dec 2026", "3 Dec 2026"]);
  });

  it("follows the host's language", () => {
    expect(shown(renderForm({ dateLocale: es, dateFormat: "PP" }))).toEqual([
      "3 dic 2026",
      "3 dic 2026",
    ]);
  });

  it("names the months in the host's language, in the field and its calendar", async () => {
    const t = renderForm({ dateLocale: pt, dateFormat: "d MMM yyyy" });
    expect(shown(t)).toEqual(["3 dez 2026", "3 dez 2026"]);
    const triggers = t.querySelectorAll<HTMLButtonElement>(".datepicker-trigger");
    triggers[1].click();
    flushSync();
    await vi.waitFor(() =>
      expect(document.querySelector(".datepicker-calendar")?.textContent).toContain(
        "dezembro 2026",
      ),
    );
  });

  it("keeps today's display when the host sets neither", () => {
    expect(shown(renderForm())).toEqual(["03/12/2026", "03/12/2026"]);
  });
});

describe("DateTimePicker dateFormat", () => {
  const value = new Date(2026, 11, 3, 9, 0);

  it("reaches its DatePicker", () => {
    const t = mountInto(DateTimePicker, {
      value,
      dateFormat: "PP",
      locale: enGB,
    });
    expect(shown(t)).toEqual(["3 Dec 2026"]);
  });

  it("defaults to the DatePicker's own format", () => {
    expect(shown(mountInto(DateTimePicker, { value }))).toEqual(["03/12/2026"]);
  });
});
