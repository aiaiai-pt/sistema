// @vitest-environment jsdom
//
// atelier#2905 (portal lane) — GeoSearch built its reverse-geocode URL by
// replacing the FIRST "/search" in the geocoder URL, so any URL with
// "/search" before its last path segment reverse-geocoded against the wrong
// path: a BFF route such as `/bff/search_app/public/geocoder/search` became
// `/bff/reverse_app/public/geocoder/search`, and a host named
// `search.example` became `reverse.example`. Only the trailing `/search`
// segment is the endpoint; `/reverse` replaces that one.

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import GeoSearch from "../components/GeoSearch.svelte";

const COORDS: [number, number] = [-7.9125, 40.6566];
const QUERY = `lon=${COORDS[0]}&lat=${COORDS[1]}&format=json`;

let target: HTMLElement | undefined;
let component: Record<string, unknown> | undefined;
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn(async () => ({
    ok: true,
    json: async () => ({ display_name: "Rua Direita 12, Viseu" }),
  }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  if (component) unmount(component);
  component = undefined;
  target?.remove();
  vi.unstubAllGlobals();
});

it.each([
  [
    "a BFF route with /search earlier in its path",
    "/bff/search_app/public/geocoder/search",
    "/bff/search_app/public/geocoder/reverse",
  ],
  [
    "a host whose name starts with search",
    "https://search.example/geo/search",
    "https://search.example/geo/reverse",
  ],
  [
    "a trailing slash",
    "https://geocoder.example/search/",
    "https://geocoder.example/reverse/",
  ],
  [
    "the default (public Nominatim)",
    "https://nominatim.openstreetmap.org/search",
    "https://nominatim.openstreetmap.org/reverse",
  ],
])("%s: reverse geocodes at the endpoint beside /search", async (_name, providerUrl, reverse) => {
  target = document.createElement("div");
  document.body.appendChild(target);
  component = mount(GeoSearch, { target, props: { providerUrl, coords: COORDS } });
  flushSync();
  await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled(), { timeout: 3000 });
  expect(String(fetchMock.mock.calls[0][0])).toBe(`${reverse}?${QUERY}`);
});
