// @vitest-environment jsdom
//
// atelier#2838 batch 5 — a map popup's close button is named in the host's
// language.
//
// MapPopup wrote its close button's accessible name as "Close", so every map
// popup (the Atelier console's marker card, the portal's, and MapCluster's
// pile chooser) announced English on a Portuguese page, the same class as the
// map search placeholder (RC6). `closeLabel` names it, as Modal and SealChip
// already do; unset → "Close", unchanged.

import { createRawSnippet, flushSync, mount, unmount } from "svelte";
import { afterEach, expect, it } from "vitest";
import MapPopup from "../components/MapPopup.svelte";

let target: HTMLElement | undefined;
let app: Record<string, unknown> | undefined;

afterEach(() => {
  if (app) unmount(app);
  target?.remove();
  app = undefined;
  target = undefined;
});

const children = createRawSnippet(() => ({
  render: () => `<strong>Rua Formosa, Viseu</strong>`,
}));

function closeButton(props: Record<string, unknown>) {
  target = document.createElement("div");
  document.body.appendChild(target);
  app = mount(MapPopup, {
    target,
    props: { visible: true, children, onclose: () => {}, ...props },
  }) as Record<string, unknown>;
  flushSync();
  const button = target.querySelector(".map-popup-close");
  expect(button, "the close button renders").not.toBeNull();
  return button!;
}

it("names the close button in the host's words", () => {
  expect(closeButton({ closeLabel: "Fechar" }).getAttribute("aria-label")).toBe("Fechar");
});

it("keeps today's English when unset", () => {
  expect(closeButton({}).getAttribute("aria-label")).toBe("Close");
});
