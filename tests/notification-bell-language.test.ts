// @vitest-environment jsdom
//
// The bell said "Notifications", "Mark all read", "Just now" and "No notifications"
// in English whatever language its reader had chosen.

import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import NotificationBell from "../components/NotificationBell.svelte";

let app: Record<string, unknown> | undefined;

beforeEach(() => vi.useFakeTimers({ now: new Date("2026-12-11T12:00:00Z"), toFake: ["Date"] }));
afterEach(() => {
  if (app) unmount(app);
  app = undefined;
  document.body.innerHTML = "";
  vi.useRealTimers();
});

const at = (id: string, createdAt: string) => ({ id, message: id, eventType: "x", createdAt });
const THREE = [
  at("a", "2026-12-11T11:59:40Z"),
  at("b", "2026-12-11T11:55:00Z"),
  at("c", "2026-12-11T09:00:00Z"),
  at("d", "2026-12-09T12:00:00Z"),
];

function open(props: Record<string, unknown>) {
  app = mount(NotificationBell, { target: document.body, props }) as Record<string, unknown>;
  flushSync();
  const button = document.querySelector<HTMLButtonElement>(".notification-bell button")!;
  button.click();
  flushSync();
  return {
    name: button.getAttribute("aria-label"),
    region: document.querySelector(".notification-panel")!.getAttribute("aria-label"),
    text: document.querySelector(".notification-panel")!.textContent!.replace(/\s+/g, " ").trim(),
    times: [...document.querySelectorAll(".notification-item-time")].map((t) => t.textContent),
  };
}

describe("NotificationBell", () => {
  it("speaks the language its host gives it", () => {
    const bell = open({
      notifications: THREE,
      unreadCount: 4,
      onmarkallread: () => {},
      label: "Notificações",
      markAllReadLabel: "Marcar todas como lidas",
      locale: "pt-PT",
    });
    expect([bell.name, bell.region]).toEqual(["Notificações", "Notificações"]);
    expect(bell.text).toContain("Notificações Marcar todas como lidas");
    expect(bell.times[0]).toBe("agora");
    for (const time of bell.times.slice(1)) expect(time).toMatch(/^há \d/);
    expect(bell.text).not.toMatch(/ago|Notifications|Mark all/);
  });

  it("says there is nothing in that language too", () => {
    const bell = open({ emptyHeading: "Sem notificações", emptyBody: "Está tudo em dia" });
    expect(bell.text).toContain("Sem notificações");
    expect(bell.text).toContain("Está tudo em dia");
  });

  it("keeps its words for a host that gives none", () => {
    const bell = open({ notifications: THREE, unreadCount: 4, onmarkallread: () => {} });
    expect(bell.name).toBe("Notifications");
    expect(bell.text).toContain("Mark all read");
    expect(bell.times).toEqual(["Just now", "5m ago", "3h ago", "2d ago"]);
  });

  it("falls back to its own words for a locale nobody knows", () => {
    expect(open({ notifications: THREE, locale: "not a locale" }).times[1]).toBe("5m ago");
  });
});
