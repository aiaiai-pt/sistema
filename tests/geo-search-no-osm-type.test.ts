// @vitest-environment jsdom
//
// atelier#2905 — GeoSearch showed each result's raw OpenStreetMap feature
// type (`type`, or `class` when the type is "yes") as the option's second
// line: always English, an enum value, never something a person asked for
// ("Rua Formosa, … Viseu, Portugal\npedestrian", "Mangualde, Portugal\ncity"
// on Atelier DEV runs 202612031843 / 202612031918). An option is the address
// alone, on both the forward-search and the reverse-geocode paths.

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import GeoSearch from "../components/GeoSearch.svelte";

const URL_BASE = "https://geocoder.host.example/search";

const RESULTS = [
  {
    lon: "-7.9125",
    lat: "40.6566",
    display_name: "Rua Formosa, Santa Cristina, 3500-134 Viseu, Portugal",
    type: "pedestrian",
    class: "highway",
  },
  {
    lon: "-7.7617",
    lat: "40.6040",
    display_name: "Mangualde, Portugal",
    type: "city",
    class: "place",
  },
  {
    lon: "-7.9100",
    lat: "40.6600",
    display_name: "Sé de Viseu, Viseu, Portugal",
    type: "yes",
    class: "building",
  },
];
const REVERSED = "Rua Direita 12, 3500-116 Viseu, Portugal";
const RAW_KINDS = [
  "pedestrian",
  "highway",
  "city",
  "place",
  "yes",
  "building",
  "house",
];

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: unknown) => {
      const body = String(input).includes("/reverse")
        ? { display_name: REVERSED, type: "house", class: "building" }
        : RESULTS;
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

function render(props: Record<string, unknown> = {}) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(GeoSearch, {
    target,
    props: { providerUrl: URL_BASE, ...props },
  });
  flushSync();
  return target;
}

function options(t: HTMLElement): HTMLElement[] {
  return [...t.querySelectorAll<HTMLElement>("[role='option']")];
}

function expectAddressOnly(option: HTMLElement, label: string) {
  expect(option.querySelector(".combobox-item-description"), label).toBeNull();
  const text = (option.textContent ?? "").replace(/\s+/g, " ").trim();
  expect(text).toBe(label);
  for (const kind of RAW_KINDS) expect(text.split(/[ ,]+/)).not.toContain(kind);
}

it("a forward search lists each result as its address alone", async () => {
  const t = render();
  const input = t.querySelector("input[role='combobox']") as HTMLInputElement;
  input.focus();
  input.value = "Viseu";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  flushSync();
  await vi.waitFor(() => expect(options(t)).toHaveLength(RESULTS.length), {
    timeout: 3000,
  });
  options(t).forEach((option, i) =>
    expectAddressOnly(option, RESULTS[i].display_name),
  );
});

it("the reverse-geocoded entry is its address alone", async () => {
  const onresolved = vi.fn();
  const t = render({ coords: [-7.91, 40.66], onresolved });
  await vi.waitFor(() => expect(onresolved).toHaveBeenCalled(), {
    timeout: 3000,
  });
  const input = t.querySelector("input[role='combobox']") as HTMLInputElement;
  input.focus();
  flushSync();
  await vi.waitFor(() => expect(options(t)).toHaveLength(1), { timeout: 3000 });
  expectAddressOnly(options(t)[0], REVERSED);
});
