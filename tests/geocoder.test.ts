// @vitest-environment jsdom
//
// atelier#2905 D41 #3 — GeoSearch's Nominatim calls move into a pure module,
// `components/geocoder.js`, so the Place field (PlaceField) geocodes with the
// SAME rules: the forward query (q, format, limit 6, addressdetails, viewbox
// as a bias), the trailing-`/search` → `/reverse` rule, and options labelled
// with the address alone (0.66.0: never the raw OSM `type`/`class`).
// GeoSearch's own behaviour is pinned by geo-search-*.test.ts and
// action-form-geocoder-url.test.ts; the last test here proves GeoSearch
// calls this module rather than a copy of it.

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../components/geocoder.js", async (importOriginal) => {
  const real = (await importOriginal()) as Record<
    string,
    (...a: unknown[]) => unknown
  >;
  return {
    ...real,
    forwardGeocode: vi.fn(real.forwardGeocode),
    reverseGeocode: vi.fn(real.reverseGeocode),
  };
});

import * as geocoder from "../components/geocoder.js";
import GeoSearch from "../components/GeoSearch.svelte";

const URL_ = "https://geocoder.example/search";
let fetchMock: ReturnType<typeof vi.fn>;
let body: unknown;
let ok = true;

beforeEach(() => {
  ok = true;
  body = [];
  fetchMock = vi.fn(
    async () => ({ ok, json: async () => body }) as unknown as Response,
  );
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("forwardGeocode", () => {
  it("builds GeoSearch's exact query and sends Accept: application/json", async () => {
    await geocoder.forwardGeocode(URL_, "rua do carmo 14");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      `${URL_}?q=rua+do+carmo+14&format=json&limit=6&addressdetails=1`,
    );
    expect(init).toEqual({ headers: { Accept: "application/json" } });
  });

  it("adds the viewbox as a bias (bounded=0), and takes a limit", async () => {
    await geocoder.forwardGeocode(URL_, "carmo", {
      viewbox: [-8.3, 39.4, -8.1, 39.5],
      limit: 3,
    });
    expect(fetchMock.mock.calls[0][0]).toBe(
      `${URL_}?q=carmo&format=json&limit=3&addressdetails=1&viewbox=-8.3%2C39.4%2C-8.1%2C39.5&bounded=0`,
    );
  });

  it("returns each hit as its address alone, with its point", async () => {
    body = [
      {
        lon: "-8.1972",
        lat: "39.4632",
        display_name: "Rua do Carmo 14, Abrantes",
        type: "house",
        class: "place",
      },
    ];
    const hits = await geocoder.forwardGeocode(URL_, "carmo");
    expect(hits).toEqual([
      {
        value: "-8.1972,39.4632",
        label: "Rua do Carmo 14, Abrantes",
        point: [-8.1972, 39.4632],
      },
    ]);
  });

  it("a refused request answers no hits", async () => {
    ok = false;
    expect(await geocoder.forwardGeocode(URL_, "carmo")).toEqual([]);
  });

  it("a network failure rejects (the caller decides what a failure shows)", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("offline"));
    await expect(geocoder.forwardGeocode(URL_, "carmo")).rejects.toThrow(
      "offline",
    );
  });
});

describe("reverseGeocode", () => {
  it.each([
    [
      "/bff/search_app/public/geocoder/search",
      "/bff/search_app/public/geocoder/reverse",
    ],
    ["https://search.example/geo/search", "https://search.example/geo/reverse"],
    ["https://geocoder.example/search/", "https://geocoder.example/reverse/"],
    [
      "https://nominatim.openstreetmap.org/search",
      "https://nominatim.openstreetmap.org/reverse",
    ],
  ])("%s reverse-geocodes at %s", async (provider, reverse) => {
    body = { display_name: "Rua Direita 12, Viseu", type: "house" };
    const name = await geocoder.reverseGeocode(provider, -7.9125, 40.6566);
    expect(fetchMock.mock.calls[0][0]).toBe(
      `${reverse}?lon=-7.9125&lat=40.6566&format=json`,
    );
    expect(name).toBe("Rua Direita 12, Viseu");
  });

  it("no display name, or a refused request, answers null", async () => {
    body = {};
    expect(await geocoder.reverseGeocode(URL_, 1, 2)).toBeNull();
    ok = false;
    expect(await geocoder.reverseGeocode(URL_, 1, 2)).toBeNull();
  });
});

describe("GeoSearch geocodes through the module", () => {
  let target: HTMLElement | undefined;
  let component: Record<string, unknown> | undefined;

  afterEach(() => {
    if (component) unmount(component);
    component = undefined;
    target?.remove();
  });

  it("its forward search and reverse geocode are the module's", async () => {
    body = { display_name: "Rua Direita 12, Viseu" };
    target = document.createElement("div");
    document.body.appendChild(target);
    component = mount(GeoSearch, {
      target,
      props: { providerUrl: URL_, coords: [-7.9125, 40.6566] },
    });
    flushSync();
    await vi.waitFor(() =>
      expect(geocoder.reverseGeocode).toHaveBeenCalledWith(
        URL_,
        -7.9125,
        40.6566,
      ),
    );

    body = [];
    const input = target.querySelector(
      "input[role='combobox']",
    ) as HTMLInputElement;
    input.focus();
    input.value = "rua direita";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    flushSync();
    await vi.waitFor(
      () =>
        expect(geocoder.forwardGeocode).toHaveBeenCalledWith(
          URL_,
          "rua direita",
          {
            viewbox: undefined,
            limit: 6,
          },
        ),
      { timeout: 3000 },
    );
  });

  it("with no providerUrl, it searches DEFAULT_GEOCODER_URL", async () => {
    // GeoSearch's default is a string literal so its published prop type is
    // `string` (geocoder-url-host-types.test.ts); this pins it to the constant.
    target = document.createElement("div");
    document.body.appendChild(target);
    component = mount(GeoSearch, { target, props: {} });
    flushSync();
    const input = target.querySelector(
      "input[role='combobox']",
    ) as HTMLInputElement;
    input.focus();
    input.value = "rua direita";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    flushSync();
    await vi.waitFor(
      () =>
        expect(geocoder.forwardGeocode).toHaveBeenCalledWith(
          geocoder.DEFAULT_GEOCODER_URL,
          "rua direita",
          { viewbox: undefined, limit: 6 },
        ),
      { timeout: 3000 },
    );
  });
});
