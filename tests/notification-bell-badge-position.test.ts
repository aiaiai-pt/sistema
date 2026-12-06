// @vitest-environment jsdom
//
// The notification bell's unread badge is absolutely positioned relative to the
// trigger. When anchored by its inline-end edge (`right: -2px` in LTR), every
// extra digit pushes it LEFT, over the bell icon — a 2-digit count covers the
// icon. The badge should be anchored by its inline-start edge so extra digits
// grow AWAY from the icon.
//
// jsdom does no layout, so this cannot measure real pixel overlap. It pins
// the CSS property that determines the anchor edge: `inset-inline-start` must
// be set (anchored at the start, grows outward) and `right` / `inset-inline-end`
// must NOT position the badge (which would make it grow inward over the icon).

import { flushSync, mount, unmount } from "svelte";
import { afterEach, describe, expect, it } from "vitest";
import Harness from "./fixtures/NotificationBellBadgeHarness.svelte";
import { injectComponentCss } from "./fixtures/component-css";

let target: HTMLElement | undefined;
let app: Record<string, unknown> | undefined;
const cleanups: (() => void)[] = [];

afterEach(() => {
  if (app) unmount(app);
  target?.remove();
  app = undefined;
  target = undefined;
  cleanups.splice(0).forEach((c) => c());
});

function renderBell(count: number) {
  target = document.createElement("div");
  document.body.appendChild(target);
  app = mount(Harness, { target, props: { count } }) as Record<string, unknown>;
  flushSync();

  const bell = target.querySelector("[data-testid='bell']") as HTMLElement;
  const badgeWrapper = target.querySelector(
    ".notification-bell-badge",
  ) as HTMLElement;
  const trigger = target.querySelector(
    ".notification-bell-trigger",
  ) as HTMLElement;

  if (bell)
    cleanups.push(
      injectComponentCss("components/NotificationBell.svelte", bell),
    );

  return { bell, badgeWrapper, trigger };
}

describe("badge positioning", () => {
  it("the badge wrapper is anchored by inset-inline-start, not right/inset-inline-end", () => {
    const { badgeWrapper } = renderBell(51);
    expect(badgeWrapper, "badge should render for count > 0").toBeTruthy();

    const style = getComputedStyle(badgeWrapper!);

    // The badge MUST be anchored at its inline-start edge so it grows outward.
    // `inset-inline-start` being set means the start edge is pinned.
    const inlineStart = style.getPropertyValue("inset-inline-start");
    expect(
      inlineStart,
      "inset-inline-start should be set (badge anchored at start, grows outward)",
    ).not.toBe("");

    // `right` and `inset-inline-end` must NOT be the positioning anchor.
    // If `right` is set, the badge's end edge is fixed and the start edge moves
    // LEFT over the icon for wider content.
    const right = style.getPropertyValue("right");
    const inlineEnd = style.getPropertyValue("inset-inline-end");
    const hasEndAnchor =
      (right !== "" && right !== "auto") ||
      (inlineEnd !== "" && inlineEnd !== "auto");

    expect(
      hasEndAnchor,
      "right/inset-inline-end should be auto/unset (the badge must not be anchored at the end edge)",
    ).toBe(false);
  });

  it("the badge appears for all count variants (1, 51, 150→99+)", () => {
    for (const count of [1, 51, 150]) {
      // Clean up previous render
      if (app) unmount(app);
      target?.remove();
      cleanups.splice(0).forEach((c) => c());
      app = undefined;
      target = undefined;

      const { badgeWrapper } = renderBell(count);
      expect(
        badgeWrapper,
        `badge should render for count ${count}`,
      ).toBeTruthy();
    }
  });

  it("the trigger container does not use overflow hidden (badge must not be clipped)", () => {
    const { trigger } = renderBell(51);
    expect(trigger).toBeTruthy();
    const style = getComputedStyle(trigger!);
    expect(style.overflow).not.toBe("hidden");
  });
});
