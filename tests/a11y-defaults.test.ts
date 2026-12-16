// @vitest-environment jsdom
//
// atelier#1891 — accessibility defaults the Atelier admin worked around, now
// the components' own (the admin can drop the workarounds):
//
//   - FileUpload is named by what it shows. A fixed English
//     `aria-label="Upload files"` replaced its visible text (axe
//     label-content-name-mismatch, WCAG 2.5.3).
//   - JsonEditor names CodeMirror's editable `.cm-content`. The name sat on a
//     plain wrapper `div`, so the textbox had none (axe aria-input-field-name,
//     aria-prohibited-attr).
//   - DateTimePicker's hour and minute selects take the picker's language or
//     the host's names. They were a fixed English "Hour" / "Minute".
//   - MapDisplay and MapHeatmap are named groups. They were `role="img"`
//     around their zoom buttons (axe nested-interactive), named in English.
//   - Combobox's list, when it has no label, takes the host's name. It was a
//     fixed English "Options".
//   - An icon a host renders into Button, Badge, EmptyState, FileUpload,
//     BottomNavItem or SidebarItem is decorative: hidden, so an icon
//     library's unnamed `<svg role="img">` fails nothing (axe svg-img-alt,
//     atelier#1884).

import axe from "axe-core";
import { enUS } from "date-fns/locale/en-US";
import { es } from "date-fns/locale/es";
import { pt } from "date-fns/locale/pt";
import { createRawSnippet, flushSync, mount, unmount } from "svelte";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import ActionFormRenderer from "../components/ActionFormRenderer.svelte";
import Badge from "../components/Badge.svelte";
import BottomNavItem from "../components/BottomNavItem.svelte";
import Button from "../components/Button.svelte";
import Combobox from "../components/Combobox.svelte";
import DateTimePicker from "../components/DateTimePicker.svelte";
import EmptyState from "../components/EmptyState.svelte";
import FileUpload from "../components/FileUpload.svelte";
import JsonEditor from "../components/JsonEditor.svelte";
import MapCluster from "../components/MapCluster.svelte";
import MapDisplay from "../components/MapDisplay.svelte";
import MapHeatmap from "../components/MapHeatmap.svelte";
import JsonEditorErrorHarness from "./fixtures/JsonEditorErrorHarness.svelte";
import SidebarAbbrHarness from "./fixtures/SidebarAbbrHarness.svelte";

beforeAll(() => {
  // jsdom gaps OpenLayers, watchTheme and the Combobox rely on (as in
  // map-zoom-control-a11y.test.ts and combobox-aria-references.test.ts).
  (globalThis as any).ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener() {},
    removeEventListener() {},
  })) as unknown as typeof window.matchMedia;
  const noop = () => {};
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get: (t, k) =>
      k in t
        ? t[k]
        : k === "createLinearGradient"
          ? () => ({ addColorStop: noop })
          : k === "getImageData"
            ? () => ({ data: new Uint8ClampedArray(256 * 4) })
            : noop,
    set: (t, k, v) => ((t[k] = v), true),
  });
  HTMLCanvasElement.prototype.getContext = (() => ctx) as any;
  Element.prototype.scrollIntoView ??= () => {};
});

const mounted: Record<string, unknown>[] = [];
let target: HTMLElement | undefined;

afterEach(() => {
  while (mounted.length) unmount(mounted.pop()!);
  target?.remove();
  target = undefined;
  vi.restoreAllMocks();
});

function render(Component: unknown, props: Record<string, unknown> = {}): HTMLElement {
  target ??= document.body.appendChild(document.createElement("main"));
  const box = target.appendChild(document.createElement("div"));
  mounted.push(mount(Component as never, { target: box, props }) as Record<string, unknown>);
  flushSync();
  return box;
}

/** axe on `el`, every rule including the experimental ones (label in name). */
async function audit(el: Element) {
  const results = await axe.run(el, {
    rules: {
      // jsdom does no layout or style resolution: contrast is measured on the
      // tokens (default-text-contrast.test.ts).
      "color-contrast": { enabled: false },
      "label-content-name-mismatch": { enabled: true },
    },
  });
  return results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 80)).join(" | ")}`);
}

/** What an icon library draws: an `<svg role="img">` with no name. */
const icon = createRawSnippet(() => ({
  render: () => `<svg role="img" viewBox="0 0 16 16"><rect width="16" height="16"></rect></svg>`,
}));
/** The least an ActionFormRenderer needs (as in action-form-renderer-widgets.test.ts). */
const FORM = { action: { key: "__create", label: "Nova" }, mode: "admin-execute" };
const text = (t: string) => createRawSnippet(() => ({ render: () => `<span>${t}</span>` }));

describe("FileUpload is named by what it shows", () => {
  it("has no name that hides its visible text", async () => {
    const box = render(FileUpload, { dropLabel: "Largue ficheiros aqui ou clique para procurar", icon });
    const button = box.querySelector("button[data-ds='file-upload']")!;
    expect(button.hasAttribute("aria-label")).toBe(false);
    expect(await audit(box)).toEqual([]);
  });

  it("keeps a name the host passes", () => {
    const box = render(FileUpload, { "aria-label": "Carregar logótipo" });
    expect(box.querySelector("button")!.getAttribute("aria-label")).toBe("Carregar logótipo");
  });

  it("names the drop zone of an ActionFormRenderer file field by its drop text", () => {
    const box = render(ActionFormRenderer, {
      ...FORM,
      parameters: [{ key: "anexo", label: "Anexo", type: "file", widget: "file" }],
      uploadFile: async () => ({ key: "k" }),
      dropLabel: "Largue ficheiros aqui",
    });
    const button = box.querySelector("button[data-ds='file-upload']")!;
    expect(button.hasAttribute("aria-label")).toBe(false);
    expect(button.textContent).toContain("Largue ficheiros aqui");
  });
});

describe("JsonEditor names the editable content", () => {
  it("labels CodeMirror's textbox by the editor's label, and nothing on the wrapper", async () => {
    const box = render(JsonEditor, { label: "Medições", value: { a: 1 }, help: "Um objeto JSON" });
    const content = box.querySelector(".cm-content")!;
    const label = box.querySelector(".json-editor-label")!;
    expect(content.getAttribute("aria-labelledby")).toBe(label.id);
    expect(document.getElementById(content.getAttribute("aria-describedby")!)?.textContent).toBe("Um objeto JSON");
    const surface = box.querySelector(".json-editor-surface")!;
    expect(surface.hasAttribute("aria-labelledby")).toBe(false);
    expect(await audit(box)).toEqual([]);
  });

  it("describes the content by an error that comes later", () => {
    const box = document.body.appendChild(document.createElement("div"));
    const harness = mount(JsonEditorErrorHarness, { target: box }) as { setError: (m?: string) => void };
    mounted.push(harness as unknown as Record<string, unknown>);
    flushSync();
    const content = box.querySelector(".cm-content")!;
    expect(content.hasAttribute("aria-describedby")).toBe(false);
    harness.setError("Invalid JSON");
    flushSync();
    const describedBy = content.getAttribute("aria-describedby");
    expect(describedBy && document.getElementById(describedBy)?.textContent).toBe("Invalid JSON");
    box.remove();
  });
});

describe("DateTimePicker's time selects speak the page's language", () => {
  const names = (box: Element) => [...box.querySelectorAll("select")].map((s) => s.getAttribute("aria-label"));
  const at = new Date(2026, 11, 16, 9, 15);

  it("English by default", () => {
    expect(names(render(DateTimePicker, { label: "When", value: at, locale: enUS }))).toEqual(["Hour", "Minute"]);
  });

  it("from the picker's locale: Portuguese and Spanish", () => {
    expect(names(render(DateTimePicker, { label: "Quando", value: at, locale: pt }))).toEqual(["Hora", "Minuto"]);
    expect(names(render(DateTimePicker, { label: "Cuándo", value: at, locale: es }))).toEqual(["Hora", "Minuto"]);
  });

  it("the host's names win", () => {
    expect(
      names(render(DateTimePicker, { label: "When", value: at, hourLabel: "Heure", minuteLabel: "Minute(s)" })),
    ).toEqual(["Heure", "Minute(s)"]);
  });

  it("an ActionFormRenderer passes its time labels and its date locale", () => {
    const parameters = [{ key: "observed_at", label: "Vistoria", type: "datetime" }];
    expect(names(render(ActionFormRenderer, { ...FORM, parameters, dateLocale: pt }))).toEqual(["Hora", "Minuto"]);
    expect(
      names(render(ActionFormRenderer, { ...FORM, parameters, timeHourLabel: "Ora", timeMinuteLabel: "Minuto (it)" })),
    ).toEqual(["Ora", "Minuto (it)"]);
  });
});

describe("maps are named groups around their zoom buttons", () => {
  for (const [name, Component, fallback, props] of [
    ["MapDisplay", MapDisplay, "Map", { center: [-7.91, 40.66], zoom: 14 }],
    ["MapHeatmap", MapHeatmap, "Heatmap", { points: [] }],
  ] as const) {
    it(`${name}: a group, named "${fallback}" by default or by \`label\``, async () => {
      const box = render(Component, { ...props });
      const map = box.querySelector("[data-ds]")!;
      await vi.waitFor(() => expect(map.querySelector(".ol-zoom-in"), "the zoom buttons are inside").not.toBeNull(), {
        timeout: 3000,
      });
      expect(map.getAttribute("role")).toBe("group");
      expect(map.getAttribute("aria-label")).toBe(fallback);
      expect(await audit(box)).toEqual([]);
      const named = render(Component, { ...props, label: "Localização" });
      expect(named.querySelector("[data-ds]")!.getAttribute("aria-label")).toBe("Localização");
    });
  }

  it("MapCluster takes its name from `label`", () => {
    const box = render(MapCluster, { label: "Mapa de ocorrências", markers: [] });
    expect(box.querySelector("[data-ds='map-cluster']")!.getAttribute("aria-label")).toBe("Mapa de ocorrências");
  });
});

describe("Combobox's list takes the host's name when the field has no label", () => {
  function openList(box: Element) {
    const input = box.querySelector<HTMLInputElement>("input[role='combobox']")!;
    input.focus();
    input.dispatchEvent(new FocusEvent("focus"));
    flushSync();
    return document.getElementById(input.getAttribute("aria-controls") ?? "");
  }
  const items = [{ value: "a", label: "Aveiro" }];

  it("English by default, the host's name when passed, the label when there is one", () => {
    expect(openList(render(Combobox, { items, "aria-label": "x" }))?.getAttribute("aria-label")).toBe("Options");
    expect(openList(render(Combobox, { items, optionsLabel: "Opções" }))?.getAttribute("aria-label")).toBe("Opções");
    expect(openList(render(Combobox, { items, label: "Freguesia", optionsLabel: "Opções" }))?.getAttribute("aria-label")).toBe(
      "Freguesia",
    );
  });
});

describe("a host's icon is decorative where the component is named otherwise", () => {
  it("Button: beside its label, and icon-only with an aria-label", async () => {
    const box = render(Button, { icon, children: text("Guardar") });
    render(Button, { icon, iconOnly: true, "aria-label": "Fechar" });
    for (const wrap of box.parentElement!.querySelectorAll(".btn-icon-wrap")) {
      expect(wrap.getAttribute("aria-hidden")).toBe("true");
    }
    expect(await audit(target!)).toEqual([]);
  });

  it("Button: icon-only with no name keeps the icon (it may name the button) and warns", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const box = render(Button, { icon, iconOnly: true });
    expect(box.querySelector(".btn-icon-wrap")!.hasAttribute("aria-hidden")).toBe(false);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("<Button iconOnly> has no name"));
  });

  it("Badge, EmptyState, FileUpload and BottomNavItem", async () => {
    render(Badge, { icon, children: text("Aberto") });
    render(EmptyState, { icon, heading: "Sem resultados" });
    render(FileUpload, { icon });
    render(BottomNavItem, { icon, label: "Início", href: "/" });
    expect(await audit(target!)).toEqual([]);
  });

  it("SidebarItem: expanded, and collapsed with a label", async () => {
    render(SidebarAbbrHarness, { collapsed: false });
    render(SidebarAbbrHarness, { collapsed: true });
    for (const wrap of target!.querySelectorAll(".nav-icon-wrap")) {
      expect(wrap.getAttribute("aria-hidden")).toBe("true");
    }
  });
});
