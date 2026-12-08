import { getContext, setContext } from "svelte";

export type SurfaceTone = "canvas" | "tinted" | "brand-solid" | "dark-anchor";
export type BrandIntensity = "expressive" | "operational" | "subtle";
export type WidgetChrome = "card" | "borderless" | "hairline-column" | "overlay-tile";
export type SurfaceDensity = "editorial" | "comfortable" | "compact";

export interface SurfaceContext {
  surfaceTone: SurfaceTone;
  brandIntensity: BrandIntensity;
  chrome: WidgetChrome;
  density: SurfaceDensity;
}

const SURFACE_CONTEXT_KEY = Symbol("aiaiai-ws-surface-context");

export const DEFAULT_SURFACE_CONTEXT: Readonly<SurfaceContext> = Object.freeze({
  surfaceTone: "canvas",
  brandIntensity: "expressive",
  chrome: "card",
  density: "comfortable",
});

export function setSurfaceContext(
  ctx: SurfaceContext | (() => SurfaceContext),
): () => SurfaceContext {
  const getter = typeof ctx === "function" ? ctx : () => ctx;
  return setContext(SURFACE_CONTEXT_KEY, getter);
}

export function getSurfaceContext(): SurfaceContext {
  const getter = getContext<(() => SurfaceContext) | undefined>(SURFACE_CONTEXT_KEY);
  return getter ? getter() : DEFAULT_SURFACE_CONTEXT;
}
