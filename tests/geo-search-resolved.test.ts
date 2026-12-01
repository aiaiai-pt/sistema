// @vitest-environment jsdom
//
// GeoSearch's `onresolved` says WHICH path resolved the address, so MapPicker
// can tell a person's pick or map click from the reverse geocode of the pin a
// form opens with (which must only fill the search box, never `onaddress`):
//   - reverse geocode → (label, { source: "reverse", coords: [lon, lat] });
//   - forward pick    → (label, { source: "pick" }).
// The first argument is unchanged, so one-argument consumers keep working.

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import GeoSearch from "../components/GeoSearch.svelte";

const URL_BASE = "https://geocoder.host.example/search";

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: unknown) => {
      const url = String(input);
      const body = url.includes("/reverse")
        ? { display_name: "Rua Augusta 1, Lisboa", type: "house" }
        : [
            {
              lon: "-9.1365",
              lat: "38.7075",
              display_name: "Praça do Comércio",
              type: "square",
              class: "place",
            },
          ];
      return { ok: true, json: async () => body } as unknown as Response;
    }),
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

function render(props: Record<string, unknown>) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(GeoSearch, {
    target,
    props: { providerUrl: URL_BASE, ...props },
  });
  flushSync();
  return target;
}

it("a reverse geocode reports its source and the reversed coords", async () => {
  const onresolved = vi.fn();
  render({ coords: [-9.1393, 38.7223], onresolved });
  await vi.waitFor(() => expect(onresolved).toHaveBeenCalled(), {
    timeout: 3000,
  });
  expect(onresolved).toHaveBeenCalledWith("Rua Augusta 1, Lisboa", {
    source: "reverse",
    coords: [-9.1393, 38.7223],
  });
});

it("a forward pick reports source 'pick'", async () => {
  const onresolved = vi.fn();
  const t = render({ onresolved });
  const input = t.querySelector("input[role='combobox']") as HTMLInputElement;
  input.focus();
  input.value = "Praça";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  flushSync();
  const option = await vi.waitFor(
    () => {
      const found = [...t.querySelectorAll("[role='option']")].find((o) =>
        o.textContent?.includes("Praça do Comércio"),
      );
      expect(found).toBeTruthy();
      return found as HTMLElement;
    },
    { timeout: 3000 },
  );
  option.dispatchEvent(
    new MouseEvent("mousedown", { bubbles: true, cancelable: true }),
  );
  flushSync();
  expect(onresolved).toHaveBeenCalledWith("Praça do Comércio", {
    source: "pick",
  });
});
