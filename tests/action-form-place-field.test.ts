// @vitest-environment jsdom
//
// atelier#2905 D41 #3 — ActionFormRenderer mounts the Place field
// (PlaceField) in the slot of a relationship parameter that carries a
// top-level `place_field: { point, address }` (the form-surface.v1 field
// summary; the host lifts it from `ui_schema` for a raw action parameter).
// The two partner parameters it names stay form values and payload keys, but
// render nowhere on their own. The field's changes land on the three keys:
// the anchor gets the place id (or null), the point partner a GeoJSON Point
// (a `geo` partner: [lon, lat]) or null, the address partner the typed text
// or null. A parameter without `place_field` renders exactly as before.
//
// MapPicker is the recording stub (jsdom has no canvas). The geocoder is the
// real components/geocoder.js over a stubbed fetch.

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../components/MapPicker.svelte", async () => ({
  default: (await import("./fixtures/MapPickerStub.svelte")).default,
}));

import ActionFormRenderer from "../components/ActionFormRenderer.svelte";

type Stub = { props: Record<string, any> };
const g = globalThis as unknown as { __mapPickerStubs?: Stub[] };

const GEOCODER = "/bff/geocoder/search";
const HIT_POINT: [number, number] = [-8.1972, 39.4632];
const HIT_LABEL = "Rua do Carmo 14, Abrantes";
const PIN: [number, number] = [-8.185, 39.455];
const CARMO = {
  value: "p1",
  label: "Largo do Carmo",
  point: [-8.1903, 39.4611] as [number, number],
};

const anchor = {
  key: "place",
  label: "Place",
  type: "relationship",
  widget: "combobox",
  order: 40,
  relationship: {
    relCode: "place",
    targetTypeCode: "onto_location",
    targetDisplayName: "Places",
    cardinality: "many_to_one",
  },
  search_near: "point",
  hint: "Or drop a pin on the map. The organization comes from the place.",
  place_field: { point: "point", address: "address" },
};
const point = {
  key: "point",
  label: "Point on the map",
  type: "geometry",
  widget: "geometry",
  order: 50,
  hint: "The point hint",
  ui_schema: { map: { initial_center: [-8.2, 39.46] } },
};
const address = {
  key: "address",
  label: "Address",
  type: "string",
  order: 60,
  hint: "The address hint",
  fill_from_map: false,
};

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;
let seen: Record<string, unknown>[] = [];
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  seen = [];
  g.__mapPickerStubs = [];
  fetchMock = vi.fn(async () => ({
    ok: true,
    json: async () => [
      {
        lon: String(HIT_POINT[0]),
        lat: String(HIT_POINT[1]),
        display_name: HIT_LABEL,
      },
    ],
  }));
  vi.stubGlobal("fetch", fetchMock);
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
  parameters: Record<string, unknown>[] | null,
  props: Record<string, unknown> = {},
) {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(ActionFormRenderer, {
    target,
    props: {
      action: { key: "__create", label: "New occurrence" },
      mode: "admin-execute",
      ...(parameters ? { parameters } : {}),
      searchEntities: vi.fn(async () => [CARMO]),
      geocoderUrl: GEOCODER,
      onchange: (payload: Record<string, unknown>) => seen.push(payload),
      ...props,
    },
  });
  flushSync();
  return target;
}

// The server contract carries the flat `parameters` union beside the
// compiled `sections` (see action-form-sections-layout.test.ts).
function schemaOf(
  sections: Array<{ key: string; label: string; parameters: Record<string, unknown>[] }>,
) {
  return {
    action: { key: "__create", label: "New occurrence" },
    sections,
    parameters: sections.flatMap((section) => section.parameters),
  };
}

function raw(): Record<string, unknown> {
  const last = seen[seen.length - 1] as {
    form?: { raw_values?: Record<string, unknown> };
  };
  return last?.form?.raw_values ?? {};
}

function maps(): Stub[] {
  return g.__mapPickerStubs ?? [];
}

function placeInput(): HTMLInputElement {
  const inputs = [
    ...target!.querySelectorAll("input[role='combobox']"),
  ] as HTMLInputElement[];
  expect(inputs.length).toBe(1);
  return inputs[0];
}

async function type(text: string, wait = 700) {
  const el = placeInput();
  el.focus();
  flushSync();
  el.value = text;
  el.dispatchEvent(new Event("input", { bubbles: true }));
  flushSync();
  await vi.advanceTimersByTimeAsync(wait);
  flushSync();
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

describe("a parameter with place_field renders one Place field", () => {
  it.each([
    ["action parameters", () => render([anchor, point, address])],
    [
      "form-surface sections",
      () =>
        render(null, {
          schema: schemaOf([
            { key: "where", label: "Where", parameters: [anchor, point, address] },
          ]),
        }),
    ],
  ])(
    "%s: one input and one map; the partners render nowhere else",
    (_name, doRender) => {
      const t = doRender();
      expect(placeInput().placeholder).toBe(
        "Address or place, as the person said it",
      );
      expect(maps()).toHaveLength(1);
      expect(maps()[0].props.search).toBe(false);
      expect(t.querySelector("input[name='address']")).toBeNull();
      expect(t.textContent).not.toContain("Point on the map");
      expect(t.textContent).not.toContain("The point hint");
      expect(t.textContent).not.toContain("The address hint");
      expect(t.textContent).toContain(
        "Or drop a pin on the map. The organization comes from the place.",
      );
      // The partners are still payload keys.
      expect(Object.keys(raw())).toEqual(
        expect.arrayContaining(["place", "point", "address"]),
      );
    },
  );

  it("a section left with only claimed partners does not render", () => {
    const t = render(null, {
      schema: schemaOf([
        { key: "where", label: "Where", parameters: [anchor] },
        { key: "extra", label: "Map details", parameters: [point, address] },
      ]),
    });
    expect(t.textContent).toContain("Where");
    expect(t.textContent).not.toContain("Map details");
  });
});

describe("the field's changes land on the three keys", () => {
  it("type, pick an address, drop a pin, pick a known place", async () => {
    const searchEntities = vi.fn(async () => [CARMO]);
    render([anchor, point, address], {
      searchEntities,
      geocoderViewbox: [-8.3, 39.4, -8.1, 39.5],
    });

    await type("rua do carmo 14");
    expect(raw()).toMatchObject({
      place: null,
      point: null,
      address: "rua do carmo 14",
    });
    expect(searchEntities).toHaveBeenCalledWith(
      "onto_location",
      "rua do carmo 14",
      undefined,
    );
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      `${GEOCODER}?q=rua+do+carmo+14&format=json&limit=6&addressdetails=1&viewbox=-8.3%2C39.4%2C-8.1%2C39.5&bounded=0`,
    );

    pick(HIT_LABEL);
    expect(raw()).toMatchObject({
      place: null,
      point: { type: "Point", coordinates: HIT_POINT },
      address: "rua do carmo 14",
    });
    expect(maps()[0].props.value).toEqual(HIT_POINT);

    maps()[0].props.onchange(PIN);
    flushSync();
    expect(raw()).toMatchObject({
      place: null,
      point: { type: "Point", coordinates: PIN },
      address: "rua do carmo 14",
    });

    // Reopen the list (the pin did not search again) and pick the known place.
    placeInput().dispatchEvent(
      new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }),
    );
    flushSync();
    pick("Largo do Carmo");
    expect(raw()).toMatchObject({
      place: "p1",
      point: null,
      address: "rua do carmo 14",
    });
    // The option's point shows the picked place on the map.
    expect(maps()[0].props.value).toEqual(CARMO.point);
    expect(target!.querySelector("[role='status']")?.textContent?.trim()).toBe(
      "Place: Largo do Carmo",
    );
  });

  it("emptying the input sends no address", async () => {
    render([anchor, point, { ...address, default_value: "junto ao mercado" }]);
    expect(placeInput().value).toBe("junto ao mercado");
    await type("", 0);
    expect(raw().address).toBeNull();
  });

  it("a `geo` point partner stores [lon, lat]", () => {
    render([
      { ...anchor, default_value: "p0" },
      { key: "point", label: "Point", type: "geo", order: 50 },
      address,
    ]);
    expect(maps()).toHaveLength(1);
    expect(maps()[0].props.search).toBe(false);
    maps()[0].props.onchange(PIN);
    flushSync();
    expect(raw()).toMatchObject({ place: null, point: PIN });
  });

  it("a stored place is named on the choice line through hydrateEntities", async () => {
    const hydrateEntities = vi.fn(async () => [
      { value: "p9", label: "Rossio" },
    ]);
    render([{ ...anchor, default_value: "p9" }, point, address], {
      hydrateEntities,
    });
    await vi.advanceTimersByTimeAsync(0);
    flushSync();
    expect(hydrateEntities).toHaveBeenCalledWith("onto_location", ["p9"]);
    expect(target!.querySelector("[role='status']")?.textContent?.trim()).toBe(
      "Place: Rossio",
    );
  });
});

describe("the host's props reach the field", () => {
  it("placeFieldLabels translate it; the Places heading is the target type's name", async () => {
    render([anchor, point, address], {
      searchEntities: vi.fn(async () => {
        throw new Error("down");
      }),
      placeFieldLabels: {
        placeholder: "Morada ou local, como a pessoa disse",
        addressesGroupLabel: "Moradas",
        placesUnavailableLabel: "Não foi possível pesquisar locais.",
      },
    });
    expect(placeInput().placeholder).toBe(
      "Morada ou local, como a pessoa disse",
    );
    await type("carmo");
    const list = document.querySelector("[role='listbox']") as HTMLElement;
    expect([...list.children].map((li) => li.textContent?.trim())).toEqual([
      "Places",
      "Não foi possível pesquisar locais.",
      "Moradas",
      HIT_LABEL,
    ]);
  });

  it("the map gets the point partner's centre and the host's boundary and layers", () => {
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
    const layers = [{ id: "l1" }];
    render([anchor, point, address], { boundary, layers });
    const props = maps()[0].props;
    expect(props.center).toEqual([-8.2, 39.46]);
    expect(props.boundary).toBe(boundary);
    expect(props.layers).toBe(layers);
    expect(props.height).toBe("var(--map-field-height)");
  });

  it("the field shows the first server error of place, point or address", () => {
    render([anchor, point, address], {
      fieldErrors: { point: "A place or a point is required." },
    });
    const fieldError = target!.querySelector(".combobox-error-text");
    expect(fieldError?.textContent).toBe("A place or a point is required.");
    expect(target!.querySelectorAll("[role='alert']")).toHaveLength(1);
  });
});

describe("the Place field shows no less than the picker it replaces", () => {
  // Same-named places are told apart only by the option's second line
  // (`description`: the distance, when it was added). a5proofd holds 49
  // places with one name.
  const SAME_NAMED = [
    { value: "p1", label: "Largo do Carmo", description: "120 m · added 3 Dec 2026" },
    { value: "p2", label: "Largo do Carmo", description: "2.4 km · added 1 Nov 2026" },
  ];

  function carmoRows(): string[][] {
    return [...document.querySelectorAll(".combobox-item")]
      .map((li) => [
        li.querySelector(".combobox-item-label")?.textContent?.trim() ?? "",
        li.querySelector(".combobox-item-description")?.textContent?.trim() ?? "",
      ])
      .filter(([label]) => label === "Largo do Carmo");
  }

  it("each known place keeps its second line, as the plain picker shows it", async () => {
    const { place_field: _drop, ...plainAnchor } = anchor;
    render([plainAnchor, point, address], {
      searchEntities: vi.fn(async () => SAME_NAMED),
    });
    await type("carmo");
    const picker = carmoRows();
    unmount(component!);
    component = undefined;
    document.body.innerHTML = "";

    render([anchor, point, address], {
      searchEntities: vi.fn(async () => SAME_NAMED),
    });
    await type("carmo");

    expect(picker).toEqual([
      ["Largo do Carmo", "120 m · added 3 Dec 2026"],
      ["Largo do Carmo", "2.4 km · added 1 Nov 2026"],
    ]);
    expect(carmoRows()).toEqual(picker);
  });
});

describe("the claimed address and the unclaimed form", () => {
  it("another map in the form never fills a claimed address", async () => {
    const site = {
      key: "site",
      label: "Site",
      type: "geometry",
      widget: "geometry",
      order: 70,
    };
    // A claimed address WITHOUT fill_from_map: false — the claim alone keeps
    // every map out of it.
    const { fill_from_map: _drop, ...unflagged } = address;
    render([anchor, point, unflagged, site]);
    await type("perto da escola", 0);
    const siteMap = maps().find((m) => m.props.label === "Site");
    expect(siteMap).toBeTruthy();
    siteMap!.props.onaddress("Rua Qualquer 1, Abrantes");
    flushSync();
    expect(raw().address).toBe("perto da escola");
  });

  it("without place_field the three parameters render as before", () => {
    const { place_field: _drop, ...plainAnchor } = anchor;
    const t = render([plainAnchor, point, address]);
    const combos = t.querySelectorAll("input[role='combobox']");
    expect(combos).toHaveLength(1);
    expect((combos[0] as HTMLInputElement).placeholder).toBe(
      "Search Places...",
    );
    expect(maps()).toHaveLength(1);
    expect(maps()[0].props.label).toBe("Point on the map");
    expect(maps()[0].props.height).toBe("var(--map-field-height)");
    expect(typeof maps()[0].props.onaddress).toBe("function");
    expect(t.querySelector("input[name='address']")).not.toBeNull();
    expect(maps()[0].props.help).toBe("The point hint");
    expect(t.querySelector("[role='status'][id$='-choice']")).toBeNull();
  });
});
