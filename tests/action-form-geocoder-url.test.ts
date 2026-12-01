// @vitest-environment jsdom
//
// The renderer's map fields geocode against the HOST's geocoder, never a
// hard-wired third party.
//
// `ActionFormRenderer` mounts `MapPicker` in three branches (a `geometry`
// param in point mode, a `geometry` param in a shape mode, and a legacy `geo`
// param). None forwarded `searchProviderUrl`, so the picker's `GeoSearch`
// always fell back to public Nominatim: every form map in a host that runs its
// own Nominatim-compatible geocoder still sent the person's typed address and
// pin to openstreetmap.org from the browser.
//
// Contract pinned here (the REAL MapPicker + GeoSearch, with `fetch` stubbed):
//   - `geocoderUrl` (a Nominatim-compatible `/search` URL) reaches GeoSearch's
//     forward search in every branch, and its reverse geocode (`/reverse`) in
//     the two point branches (a shape-mode picker never reverse-geocodes);
//   - unset → today's default (nominatim.openstreetmap.org), unchanged;
//   - `ui_schema.map.geocoder_url` applies per parameter when the host sets
//     none; the host's `geocoderUrl` WINS over it (the no-third-party-egress
//     rule is the host's policy; a declaration cannot route around it);
//   - the sibling-`address` convention (the picker's resolved address fills a
//     parameter keyed `address`) now holds for a `geometry` point param too,
//     not only the legacy `geo` param; the reverse geocode of the pin a form
//     OPENS with never overwrites a stored address (it only fills the search
//     box). (jsdom has no canvas, so the map never
//     initialises and a pick cannot move the pin here; the pin side is
//     MapPicker's, covered in tests/map-picker-shapes.test.ts.)

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ActionFormRenderer from "../components/ActionFormRenderer.svelte";
import { mapGeocoderUrl } from "../components/action-form-renderer-widgets";

const HOST = "https://geocoder.host.example/search";
const HOST_REVERSE = "https://geocoder.host.example/reverse";
const DECLARED = "https://declared.example/geo/search";
const NOMINATIM = "https://nominatim.openstreetmap.org/search";
const NOMINATIM_REVERSE = "https://nominatim.openstreetmap.org/reverse";

const LISBON: [number, number] = [-9.1393, 38.7223];
const REVERSED = "Rua Augusta 1, 1100-053 Lisboa";
const PICKED = "Praça do Comércio, Lisboa";

const SQUARE = [
  [
    [-9.14, 38.72],
    [-9.13, 38.72],
    [-9.13, 38.73],
    [-9.14, 38.73],
    [-9.14, 38.72],
  ],
];

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;
let fetchMock: ReturnType<typeof vi.fn>;
let seen: Record<string, unknown>[] = [];

beforeEach(() => {
  seen = [];
  fetchMock = vi.fn(async (input: unknown) => {
    const url = String(input);
    const body = url.includes("/reverse")
      ? { display_name: REVERSED, type: "house" }
      : [
          {
            lon: "-9.1365",
            lat: "38.7075",
            display_name: PICKED,
            type: "square",
            class: "place",
          },
        ];
    return { ok: true, json: async () => body } as unknown as Response;
  });
  vi.stubGlobal("fetch", fetchMock);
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

function render(
  parameters: Record<string, unknown>[],
  props: Record<string, unknown> = {},
) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(ActionFormRenderer, {
    target,
    props: {
      action: { key: "__create", label: "New occurrence" },
      mode: "admin-execute",
      parameters,
      onchange: (payload: Record<string, unknown>) => seen.push(payload),
      ...props,
    },
  });
  flushSync();
  return target;
}

/** Every URL GeoSearch fetched (the stub sees nothing else in these forms). */
function fetched(): string[] {
  return fetchMock.mock.calls.map((call) => String(call[0]));
}

function rawValues(): Record<string, unknown> {
  const last = seen[seen.length - 1] as {
    form?: { raw_values?: Record<string, unknown> };
  };
  return last?.form?.raw_values ?? {};
}

/** Type into the picker's GeoSearch box and wait for its debounced fetch. */
async function search(t: HTMLElement, query: string) {
  const input = t.querySelector(
    "input[role='combobox']",
  ) as HTMLInputElement | null;
  expect(input, "GeoSearch input renders").not.toBeNull();
  input!.focus();
  input!.value = query;
  input!.dispatchEvent(new Event("input", { bubbles: true }));
  flushSync();
  await vi.waitFor(
    () =>
      expect(
        fetched().some((u) =>
          u.includes(`q=${encodeURIComponent(query).replace(/%20/g, "+")}`),
        ),
      ).toBe(true),
    { timeout: 3000, interval: 25 },
  );
}

const pointGeometry = {
  key: "location",
  label: "Location",
  type: "geometry",
  widget: "geometry",
  default_value: { type: "Point", coordinates: LISBON },
};
const polygonGeometry = {
  key: "area",
  label: "Area",
  type: "geometry",
  widget: "geometry",
  geometry_type: "Polygon",
  default_value: { type: "Polygon", coordinates: SQUARE },
};
const legacyGeo = {
  key: "location",
  label: "Location",
  type: "geo",
  default_value: LISBON,
};
const address = { key: "address", label: "Address", type: "string" };

const POINT_BRANCHES: [string, Record<string, unknown>][] = [
  ["geometry (point mode)", pointGeometry],
  ["geo (legacy)", legacyGeo],
];
const ALL_BRANCHES: [string, Record<string, unknown>][] = [
  ...POINT_BRANCHES,
  ["geometry (shape mode)", polygonGeometry],
];

describe("geocoderUrl reaches every map field's GeoSearch", () => {
  it.each(POINT_BRANCHES)(
    "%s: the reverse geocode of the pin goes to the host",
    async (_name, param) => {
      render([param], { geocoderUrl: HOST });
      await vi.waitFor(() => expect(fetched().length).toBeGreaterThan(0), {
        timeout: 3000,
      });
      expect(fetched()).toEqual([
        `${HOST_REVERSE}?lon=${LISBON[0]}&lat=${LISBON[1]}&format=json`,
      ]);
    },
  );

  it.each(ALL_BRANCHES)(
    "%s: a typed search goes to the host",
    async (_name, param) => {
      const t = render([param], { geocoderUrl: HOST });
      await search(t, "Rua Augusta");
      const forward = fetched().filter((u) => !u.includes("/reverse"));
      expect(forward.length).toBeGreaterThan(0);
      for (const url of forward)
        expect(url.startsWith(`${HOST}?`), url).toBe(true);
      expect(
        fetched().some((u) => u.includes("openstreetmap.org")),
        "no request to public Nominatim",
      ).toBe(false);
    },
  );
});

describe("geocoderUrl unset keeps today's default", () => {
  it.each(POINT_BRANCHES)(
    "%s: reverse geocodes against public Nominatim",
    async (_name, param) => {
      render([param]);
      await vi.waitFor(() => expect(fetched().length).toBeGreaterThan(0), {
        timeout: 3000,
      });
      expect(fetched()[0].startsWith(`${NOMINATIM_REVERSE}?`)).toBe(true);
    },
  );

  it.each(ALL_BRANCHES)(
    "%s: searches public Nominatim",
    async (_name, param) => {
      const t = render([param]);
      await search(t, "Rua Augusta");
      const forward = fetched().filter((u) => !u.includes("/reverse"));
      for (const url of forward)
        expect(url.startsWith(`${NOMINATIM}?`), url).toBe(true);
    },
  );
});

describe("ui_schema.map.geocoder_url (per parameter)", () => {
  const declared = (param: Record<string, unknown>) => ({
    ...param,
    ui_schema: { map: { geocoder_url: DECLARED } },
  });

  it.each(ALL_BRANCHES)(
    "%s: applies when the host sets none",
    async (_name, param) => {
      const t = render([declared(param)]);
      await search(t, "Rua Augusta");
      const forward = fetched().filter((u) => !u.includes("/reverse"));
      for (const url of forward)
        expect(url.startsWith(`${DECLARED}?`), url).toBe(true);
    },
  );

  it.each(ALL_BRANCHES)(
    "%s: the host's geocoderUrl wins over the declaration",
    async (_name, param) => {
      const t = render([declared(param)], { geocoderUrl: HOST });
      await search(t, "Rua Augusta");
      expect(fetched().length).toBeGreaterThan(0);
      for (const url of fetched())
        expect(url.startsWith("https://geocoder.host.example/"), url).toBe(
          true,
        );
    },
  );
});

describe("sibling address convention", () => {
  it.each(POINT_BRANCHES)(
    "%s: an __update form keeps its stored `address` until the person picks",
    async (_name, param) => {
      // The mount-time reverse geocode of the stored pin only fills the
      // picker's search box; it is not the person settling the pin, so an
      // edit form must not overwrite (and then save) the stored address.
      // A pick afterwards still fills it.
      const stored = "Rua Augusta 1, 2nd floor, by the bakery";
      const t = render([param, { ...address, default_value: stored }], {
        action: { key: "__update", label: "Edit occurrence" },
        geocoderUrl: HOST,
      });
      await vi.waitFor(
        () => expect(fetched().some((u) => u.startsWith(HOST_REVERSE))).toBe(true),
        { timeout: 3000 },
      );
      await new Promise((r) => setTimeout(r, 50));
      flushSync();
      expect(rawValues().address).toBe(stored);
      const field = t.querySelector("input[name='address']") as HTMLInputElement;
      expect(field.value).toBe(stored);

      await search(t, "Praça do Comércio");
      const option = await vi.waitFor(
        () => {
          const found = [...t.querySelectorAll("[role='option']")].find((o) =>
            o.textContent?.includes(PICKED),
          );
          expect(found, "the search result renders as an option").toBeTruthy();
          return found as HTMLElement;
        },
        { timeout: 3000 },
      );
      option.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
      flushSync();
      expect(rawValues().address).toBe(PICKED);
    },
  );

  it.each(POINT_BRANCHES)(
    "%s: a search pick fills `address`",
    async (_name, param) => {
      const t = render([param, address], { geocoderUrl: HOST });
      await vi.waitFor(
        () => expect(fetched().some((u) => u.startsWith(HOST_REVERSE))).toBe(true),
        { timeout: 3000 },
      );
      await search(t, "Praça do Comércio");
      const option = await vi.waitFor(
        () => {
          const found = [...t.querySelectorAll("[role='option']")].find((o) =>
            o.textContent?.includes(PICKED),
          );
          expect(found, "the search result renders as an option").toBeTruthy();
          return found as HTMLElement;
        },
        { timeout: 3000 },
      );
      option.dispatchEvent(
        new MouseEvent("mousedown", { bubbles: true, cancelable: true }),
      );
      flushSync();
      expect(rawValues().address).toBe(PICKED);
    },
  );

  it("geometry (point mode): no `address` parameter → nothing is invented", async () => {
    render([pointGeometry], { geocoderUrl: HOST });
    await vi.waitFor(() => expect(fetched().length).toBeGreaterThan(0), {
      timeout: 3000,
    });
    await new Promise((r) => setTimeout(r, 0));
    expect("address" in rawValues()).toBe(false);
  });

  it("geometry (shape mode) never fills `address` (a search there only pans)", async () => {
    const t = render([polygonGeometry, address], { geocoderUrl: HOST });
    await search(t, "Rua Augusta");
    const option = await vi.waitFor(
      () => {
        const found = [...t.querySelectorAll("[role='option']")].find((o) =>
          o.textContent?.includes(PICKED),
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
    expect(rawValues().address ?? "").toBe("");
  });
});

describe("mapGeocoderUrl (the declaration's reader)", () => {
  it("reads ui_schema.map.geocoder_url, trimmed", () => {
    expect(mapGeocoderUrl({ ui_schema: { map: { geocoder_url: ` ${DECLARED} ` } } })).toBe(DECLARED);
  });

  it.each([
    ["no ui_schema", {}],
    ["no map", { ui_schema: {} }],
    ["map not an object", { ui_schema: { map: "x" } }],
    ["blank", { ui_schema: { map: { geocoder_url: "  " } } }],
    ["not a string", { ui_schema: { map: { geocoder_url: 42 } } }],
  ])("%s → undefined (the picker keeps its default)", (_name, parameter) => {
    expect(mapGeocoderUrl(parameter as Record<string, unknown>)).toBeUndefined();
  });
});
