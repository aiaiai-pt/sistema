// @vitest-environment jsdom
//
// atelier#2905 D41 #3 — PlaceField: one "Place" field over three action
// parameters (`place`, `point`, `address`). One input searches two groups
// (the municipality's known places, and the platform geocoder's addresses),
// and the map under it takes a pin. The contract (lane ui,
// place-group-contract.md §1) has ONE write rule: at most one of `place` and
// `point` is set. `address` is the person's own words: only their typing
// writes it, never a pick, a pin or a geocode.
//
//   the person                 | place     | point      | address
//   picks a known place        | its id    | null       | the input's text
//   picks an address           | null      | the hit    | the input's text
//   drops a pin                | null      | the pin    | unchanged
//   types without picking      | unchanged | unchanged  | the input's text
//   presses Clear              | null      | null       | unchanged
//   empties the input          | unchanged | unchanged  | null
//
// MapPicker is the recording stub (jsdom has no canvas; MapPicker's own
// behaviour is pinned in map-picker-*.test.ts). The geocoder is the REAL
// components/geocoder.js over a stubbed fetch.

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../components/MapPicker.svelte", async () => ({
  default: (await import("./fixtures/MapPickerStub.svelte")).default,
}));

import Harness from "./fixtures/PlaceFieldHarness.svelte";
import { DEFAULT_GEOCODER_URL } from "../components/geocoder.js";

type LonLat = [number, number];
type Value = {
  place: string | null;
  point: LonLat | null;
  address: string | null;
};
type Emit = { next: Value; cause: string };
type Stub = { props: Record<string, any> };
const g = globalThis as unknown as {
  __placeFieldEmits: Emit[];
  __mapPickerStubs?: Stub[];
};

const GEOCODER = "https://geocoder.example/search";
const CARMO_PLACE = {
  value: "p1",
  label: "Largo do Carmo",
  point: [-8.1903, 39.4611] as LonLat,
};
const HIT_POINT: LonLat = [-8.1972, 39.4632];
const HIT_LABEL = "Rua do Carmo 14, Abrantes";
const PIN: LonLat = [-8.185, 39.455];
const UNAVAILABLE =
  "Places could not be searched. Addresses and the map still work.";

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;
let fetchMock: ReturnType<typeof vi.fn>;
let searchPlaces: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  g.__mapPickerStubs = [];
  fetchMock = vi.fn(async () => ({
    ok: true,
    json: async () => [
      {
        lon: String(HIT_POINT[0]),
        lat: String(HIT_POINT[1]),
        display_name: HIT_LABEL,
        type: "house",
      },
    ],
  }));
  vi.stubGlobal("fetch", fetchMock);
  searchPlaces = vi.fn(async () => [CARMO_PLACE]);
});

afterEach(() => {
  if (component) unmount(component);
  component = undefined;
  target?.remove();
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function render(
  initial: Partial<Value> = {},
  props: Record<string, unknown> = {},
) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(Harness, {
    target,
    props: {
      initial: { place: null, point: null, address: null, ...initial },
      searchPlaces,
      geocoderUrl: GEOCODER,
      ...props,
    },
  });
  flushSync();
}

function input(): HTMLInputElement {
  return target!.querySelector("input[role='combobox']") as HTMLInputElement;
}

function map(): Stub {
  const stubs = g.__mapPickerStubs ?? [];
  expect(stubs.length).toBe(1);
  return stubs[0];
}

function emits(): Emit[] {
  return g.__placeFieldEmits;
}

function last(): Emit {
  return emits()[emits().length - 1];
}

/** Type as a person does, then let both searches run (the list's 300 ms
 *  debounce, then the geocoder's 400 ms). */
async function type(text: string, wait = 700) {
  const el = input();
  el.focus();
  flushSync();
  el.value = text;
  el.dispatchEvent(new Event("input", { bubbles: true }));
  flushSync();
  await vi.advanceTimersByTimeAsync(wait);
  flushSync();
}

function rows(): string[] {
  const list = document.querySelector("[role='listbox']") as HTMLElement | null;
  return list
    ? [...list.children].map((li) => li.textContent?.trim() ?? "")
    : [];
}

function pick(name: string) {
  const option = [...document.querySelectorAll("[role='option']")].find(
    (el) => el.textContent?.trim() === name,
  ) as HTMLElement | undefined;
  expect(option, `option "${name}"`).toBeTruthy();
  option!.dispatchEvent(
    new MouseEvent("mousedown", { bubbles: true, cancelable: true }),
  );
  flushSync();
}

function choiceLine(): string {
  return (target!.querySelector("[role='status']")?.textContent ?? "").trim();
}

function clear() {
  const button = [...target!.querySelectorAll("button")].find(
    (b) => b.textContent?.trim() === "Clear",
  );
  expect(button, "Clear button").toBeTruthy();
  button!.click();
  flushSync();
}

describe("each choice writes its row of the table", () => {
  it("picks a known place: place = its id, point cleared, address = the typed text", async () => {
    render({ point: PIN });
    await type("carmo");
    expect(searchPlaces).toHaveBeenCalledWith("carmo");
    expect(rows()).toEqual([
      "Places",
      "Largo do Carmo",
      "Addresses",
      HIT_LABEL,
    ]);
    pick("Largo do Carmo");
    expect(last()).toEqual({
      next: { place: "p1", point: null, address: "carmo" },
      cause: "place",
    });
    expect(input().value).toBe("carmo");
    expect(choiceLine()).toBe("Place: Largo do Carmo");
    // The map shows the place's own point; `point` stays null.
    expect(map().props.value).toEqual(CARMO_PLACE.point);
  });

  it("picks an address: point = the hit, place cleared, address = the typed text, never the hit's label", async () => {
    render({ place: "p0" }, { placeLabel: "Rossio" });
    await type("rua do carmo 14");
    pick(HIT_LABEL);
    expect(last()).toEqual({
      next: { place: null, point: HIT_POINT, address: "rua do carmo 14" },
      cause: "address-hit",
    });
    expect(input().value).toBe("rua do carmo 14");
    expect(choiceLine()).toBe(`New place at ${HIT_LABEL}`);
    expect(map().props.value).toEqual(HIT_POINT);
  });

  it("drops a pin: point = the pin, place cleared, address unchanged", () => {
    render(
      { place: "p0", address: "perto da escola" },
      { placeLabel: "Rossio" },
    );
    expect(input().value).toBe("perto da escola");
    map().props.onchange(PIN);
    flushSync();
    expect(last()).toEqual({
      next: { place: null, point: PIN, address: "perto da escola" },
      cause: "pin",
    });
    expect(choiceLine()).toBe("New place at the pin");
    expect(map().props.value).toEqual(PIN);
  });

  it("types without picking: address = the text; place and point unchanged", async () => {
    render({ place: "p0" });
    await type("rua", 0);
    expect(last()).toEqual({
      next: { place: "p0", point: null, address: "rua" },
      cause: "type",
    });
    map().props.onchange(PIN);
    flushSync();
    await type("rua x", 0);
    expect(last()).toEqual({
      next: { place: null, point: PIN, address: "rua x" },
      cause: "type",
    });
  });

  it("Clear: place and point cleared, address unchanged", () => {
    render(
      { place: "p0", address: "junto ao mercado" },
      { placeLabel: "Rossio" },
    );
    expect(choiceLine()).toBe("Place: Rossio");
    clear();
    expect(last()).toEqual({
      next: { place: null, point: null, address: "junto ao mercado" },
      cause: "clear",
    });
    expect(choiceLine()).toBe("");
    expect(map().props.value).toBeUndefined();
  });

  it("emptying the input sends no address (null)", async () => {
    render({ point: PIN, address: "junto ao mercado" });
    await type("", 0);
    expect(last()).toEqual({
      next: { place: null, point: PIN, address: null },
      cause: "type",
    });
  });
});

describe("the write rules at the emitted value", () => {
  it("through any sequence, at most one of place and point is set, and only typing writes address", async () => {
    render();
    await type("carmo");
    pick(HIT_LABEL);
    map().props.onchange(PIN);
    flushSync();
    await type("carmo 14");
    pick("Largo do Carmo");
    map().props.onchange(HIT_POINT);
    flushSync();
    clear();
    await type("carmo");
    pick("Largo do Carmo");

    expect(emits().map((e) => e.cause)).toEqual([
      "type",
      "address-hit",
      "pin",
      "type",
      "place",
      "pin",
      "clear",
      "type",
      "place",
    ]);
    let typed: string | null = null;
    for (const { next, cause } of emits()) {
      expect(
        next.place !== null && next.point !== null,
        JSON.stringify(next),
      ).toBe(false);
      if (cause === "type") typed = next.address;
      else expect(next.address, `${cause} kept the typed text`).toBe(typed);
    }
    expect(emits().some((e) => e.next.address === HIT_LABEL)).toBe(false);
  });

  it("FALLBACK (owner may revise): a value arriving with both set is emitted with the place only", async () => {
    render({ place: "p0", point: PIN, address: "x" }, { placeLabel: "Rossio" });
    expect(choiceLine()).toBe("Place: Rossio");
    await type("xy", 0);
    expect(last()).toEqual({
      next: { place: "p0", point: null, address: "xy" },
      cause: "type",
    });
  });
});

describe("the two groups", () => {
  it("Places from 2 characters; Addresses from 3, 400 ms after the list's own 300 ms", async () => {
    render({}, { geocoderViewbox: [-8.3, 39.4, -8.1, 39.5] });
    await type("ca", 1000);
    expect(searchPlaces).toHaveBeenLastCalledWith("ca");
    expect(fetchMock).not.toHaveBeenCalled();

    await type("car", 300);
    expect(searchPlaces).toHaveBeenLastCalledWith("car");
    await vi.advanceTimersByTimeAsync(399);
    expect(fetchMock).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(
      `${GEOCODER}?q=car&format=json&limit=6&addressdetails=1&viewbox=-8.3%2C39.4%2C-8.1%2C39.5&bounded=0`,
    );
  });

  it("Places search fails: the Places group shows the note, and Addresses still list", async () => {
    searchPlaces.mockRejectedValue(new Error("503"));
    render();
    await type("carmo");
    expect(rows()).toEqual(["Places", UNAVAILABLE, "Addresses", HIT_LABEL]);
    pick(HIT_LABEL);
    expect(last().cause).toBe("address-hit");
  });

  it("an empty Places answer shows no Places group", async () => {
    searchPlaces.mockResolvedValue([]);
    render();
    await type("carmo");
    expect(rows()).toEqual(["Addresses", HIT_LABEL]);
  });

  it("a Places search that never answers never holds back Addresses", async () => {
    searchPlaces.mockReturnValue(new Promise(() => {}));
    render();
    await type("carmo");
    expect(rows()).toEqual(["Addresses", HIT_LABEL]);
  });

  it("no geocoderUrl: Addresses come from DEFAULT_GEOCODER_URL", async () => {
    // The default is a string literal so the published prop type is `string`
    // (geocoder-url-host-types.test.ts); this pins it to the constant.
    render({}, { geocoderUrl: undefined });
    await type("carmo");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(
      String(fetchMock.mock.calls[0][0]).startsWith(`${DEFAULT_GEOCODER_URL}?`),
    ).toBe(true);
  });

  it("no searchPlaces: Addresses and the map only", async () => {
    render({}, { searchPlaces: undefined });
    await type("carmo");
    expect(rows()).toEqual(["Addresses", HIT_LABEL]);
  });
});

describe("the map and the field's chrome", () => {
  it("the map is a point picker with no search of its own, and never writes the address", () => {
    const boundary = {
      type: "Polygon",
      coordinates: [
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 0],
        ],
      ],
    };
    const layers = [
      {
        id: "l1",
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      },
    ];
    render({}, { center: [-8.2, 39.46], boundary, layers });
    const props = map().props;
    expect(props.mode).toBe("point");
    expect(props.search).toBe(false);
    expect(props.onaddress).toBeUndefined();
    expect(props.height).toBe("var(--map-field-height)");
    expect(props.center).toEqual([-8.2, 39.46]);
    expect(props.boundary).toBe(boundary);
    expect(props.layers).toBe(layers);
  });

  it("an address hit outside the boundary is reported, as a pin is", async () => {
    const onoutofbounds = vi.fn();
    const boundary = {
      type: "Polygon",
      coordinates: [
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
          [0, 0],
        ],
      ],
    };
    render({}, { boundary, onoutofbounds });
    await type("carmo");
    pick(HIT_LABEL);
    expect(onoutofbounds).toHaveBeenCalledWith(true, HIT_POINT);
  });

  it("the input is described by the help line and the choice line; the choice line is a status", () => {
    render(
      { place: "p0" },
      { placeLabel: "Rossio", help: "Or drop a pin on the map." },
    );
    const ids = (input().getAttribute("aria-describedby") ?? "").split(" ");
    const help = target!.querySelector(".combobox-help") as HTMLElement;
    const status = target!.querySelector("[role='status']") as HTMLElement;
    expect(help.textContent).toBe("Or drop a pin on the map.");
    expect(ids).toEqual([help.id, status.id]);
    expect(status.textContent?.trim()).toBe("Place: Rossio");
  });

  it("labels translate the field; the Places heading is placesGroupLabel", async () => {
    searchPlaces.mockRejectedValueOnce(new Error("down"));
    render(
      {},
      {
        placesGroupLabel: "Locais",
        labels: {
          placeholder: "Morada ou local, como a pessoa disse",
          addressesGroupLabel: "Moradas",
          placesUnavailableLabel: "Não foi possível pesquisar locais.",
          chosenPlaceLabel: (name: string) => `Local: ${name}`,
          chosenAddressLabel: (label: string) => `Novo local em ${label}`,
          chosenPinLabel: "Novo local no pino",
          clearChoiceLabel: "Limpar",
        },
      },
    );
    expect(input().placeholder).toBe("Morada ou local, como a pessoa disse");
    await type("carmo");
    expect(rows()).toEqual([
      "Locais",
      "Não foi possível pesquisar locais.",
      "Moradas",
      HIT_LABEL,
    ]);
    pick(HIT_LABEL);
    expect(choiceLine()).toBe(`Novo local em ${HIT_LABEL}`);
    map().props.onchange(PIN);
    flushSync();
    expect(choiceLine()).toBe("Novo local no pino");
    expect(
      [...target!.querySelectorAll("button")].map((b) => b.textContent?.trim()),
    ).toContain("Limpar");
  });

  it("English defaults", () => {
    render();
    expect(input().placeholder).toBe("Address or place, as the person said it");
  });
});
