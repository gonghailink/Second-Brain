import { describe, expect, it } from "vitest";
import {
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_POSITIONS,
  NOTIFICATION_SORT_MODES,
  currentNotificationClaim,
  notificationBadgeText,
  notificationSummary,
  planCockpitNotification,
  validateNotificationClaim,
} from "../../src/lib/cockpit-notification-core";

const good = () => ({ ...currentNotificationClaim() });
const withCounts = (unread: number, total: number) => ({
  ...good(),
  unread_count: unread,
  total_count: total,
  visible_count: Math.min(total, 20),
});

describe("cockpit-notification-core 严格校验", () => {
  it("当前声明过校验, 空通知明标暂无、零未读无徽章", () => {
    expect(validateNotificationClaim(good()).ok).toBe(true);
    expect(notificationSummary(good())).toBe("暂无通知");
    expect(notificationBadgeText(good())).toBe("");
  });

  it("计数摘要与徽章封顶", () => {
    expect(notificationSummary(withCounts(3, 10)))
      .toBe("通知10·未读3");
    expect(notificationBadgeText(withCounts(3, 10))).toBe("3");
    expect(notificationBadgeText(withCounts(99, 99))).toBe("99");
    expect(notificationBadgeText(withCounts(100, 200))).toBe("99+");
    expect(notificationBadgeText(
      { ...withCounts(5, 5), show_badge: false },
    )).toBe("");
    expect(notificationSummary(
      { ...withCounts(1, 2), do_not_disturb: true },
    )).toBe("通知2·未读1·免打扰");
  });

  it("四 position / 三 sort / 五 category 逐一合法, 大小写敏感", () => {
    for (const position of NOTIFICATION_POSITIONS) {
      expect(validateNotificationClaim({ ...good(), position }).ok)
        .toBe(true);
    }
    for (const sort_mode of NOTIFICATION_SORT_MODES) {
      expect(validateNotificationClaim({ ...good(), sort_mode }).ok)
        .toBe(true);
    }
    for (const active_category of NOTIFICATION_CATEGORIES) {
      expect(validateNotificationClaim(
        { ...good(), active_category },
      ).ok).toBe(true);
    }
    expect(validateNotificationClaim(
      { ...good(), position: "Top-Right" },
    ).ok).toBe(false);
    expect(validateNotificationClaim(
      { ...good(), sort_mode: "newest" },
    ).ok).toBe(false);
    expect(validateNotificationClaim(
      { ...good(), active_category: "promo" },
    ).ok).toBe(false);
  });

  it("边界与越界/非整数/非有限", () => {
    expect(validateNotificationClaim(withCounts(9999, 9999)).ok)
      .toBe(true);
    expect(validateNotificationClaim(
      { ...good(), total_count: 10000 },
    ).ok).toBe(false);
    expect(validateNotificationClaim(
      { ...good(), unread_count: -1 },
    ).ok).toBe(false);
    expect(validateNotificationClaim(
      { ...good(), unread_count: 1.5 },
    ).ok).toBe(false);
    expect(validateNotificationClaim(
      { ...good(), max_items: 0 },
    ).ok).toBe(false);
    expect(validateNotificationClaim(
      { ...good(), max_items: 100 },
    ).ok).toBe(true);
    expect(validateNotificationClaim(
      { ...good(), visible_count: Number.NaN },
    ).ok).toBe(false);
    expect(validateNotificationClaim(
      { ...good(), total_count: Infinity },
    ).ok).toBe(false);
  });

  it("计数对版: 未读/可见不超总数与上限, 开了不全藏", () => {
    expect(validateNotificationClaim(withCounts(11, 10)).ok)
      .toBe(false);
    expect(validateNotificationClaim(
      { ...withCounts(0, 5), visible_count: 6 },
    ).ok).toBe(false);
    expect(validateNotificationClaim(
      { ...withCounts(0, 50), visible_count: 21 },
    ).ok).toBe(false);
    expect(validateNotificationClaim(
      { ...withCounts(0, 5), visible_count: 0 },
    ).ok).toBe(false);
    expect(validateNotificationClaim(
      { ...withCounts(0, 5), visible_count: 0, enabled: false },
    ).ok).toBe(true);
  });

  it("字符串数/boolean 冒充数与非 boolean 拒", () => {
    expect(validateNotificationClaim(
      { ...good(), unread_count: "3" },
    ).ok).toBe(false);
    expect(validateNotificationClaim(
      { ...good(), total_count: true },
    ).ok).toBe(false);
    expect(validateNotificationClaim({ ...good(), enabled: 1 }).ok)
      .toBe(false);
    expect(validateNotificationClaim(
      { ...good(), show_badge: "true" },
    ).ok).toBe(false);
    expect(validateNotificationClaim(
      { ...good(), do_not_disturb: 0 },
    ).ok).toBe(false);
  });

  it("免打扰与声音手势门钉死", () => {
    expect(validateNotificationClaim({
      ...good(), do_not_disturb: true,
      sound_enabled: true, user_gesture: true,
    }).ok).toBe(false);
    expect(validateNotificationClaim({
      ...good(), sound_enabled: true, user_gesture: false,
    }).ok).toBe(false);
    expect(validateNotificationClaim({
      ...good(), sound_enabled: true, user_gesture: true,
    }).ok).toBe(true);
    expect(validateNotificationClaim({
      ...good(), do_not_disturb: true, sound_enabled: false,
    }).ok).toBe(true);
  });

  it("facade/accepted/purchasable/price 冒充拒", () => {
    expect(validateNotificationClaim(
      { ...good(), facade_ready: true },
    ).ok).toBe(false);
    expect(validateNotificationClaim(
      { ...good(), accepted: true },
    ).ok).toBe(false);
    expect(validateNotificationClaim(
      { ...good(), purchasable: true },
    ).ok).toBe(false);
    expect(validateNotificationClaim({ ...good(), price: 0 }).ok)
      .toBe(false);
    expect(validateNotificationClaim(
      { ...good(), price: "null" },
    ).ok).toBe(false);
  });

  it("缺失/多余/同形字/零宽/全角键拒", () => {
    const missing: Record<string, unknown> = { ...good() };
    delete missing.unread_count;
    expect(validateNotificationClaim(missing).ok).toBe(false);
    expect(validateNotificationClaim({ ...good(), extra: 1 }).ok)
      .toBe(false);
    expect(validateNotificationClaim(
      { ...good(), "unread_сount": 1 },
    ).ok).toBe(false);
    expect(validateNotificationClaim(
      { ...good(), "unread_count​": 1 },
    ).ok).toBe(false);
    expect(validateNotificationClaim(
      { ...good(), "ｕnread_count": 1 },
    ).ok).toBe(false);
    expect(validateNotificationClaim(
      { ...good(), "тotal_count": 1 },
    ).ok).toBe(false);
    expect(validateNotificationClaim(
      { ...good(), "ԁo_not_disturb": false },
    ).ok).toBe(false);
  });

  it("非对象 fail-closed 与 disabled 空摘要", () => {
    for (const bad of [null, undefined, 1, "x", [], true]) {
      expect(validateNotificationClaim(bad).ok).toBe(false);
      expect(notificationBadgeText(bad)).toBe("");
      expect(notificationSummary(bad)).toBe("");
    }
    const off = { ...withCounts(9, 9), enabled: false };
    expect(notificationBadgeText(off)).toBe("");
    expect(notificationSummary(off)).toBe("");
  });

  it("plan 严格与 reducedMotion", () => {
    const p = planCockpitNotification(
      { unreadCount: 120, totalCount: 200 },
    );
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.badge_text).toBe("99+");
      expect(p.claim.visible_count).toBe(20);
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitNotification().ok).toBe(true);
    expect(planCockpitNotification(
      { doNotDisturb: true, reducedMotion: true },
    ).ok).toBe(true);
    expect(planCockpitNotification(
      { unreadCount: 5, totalCount: 3 },
    ).ok).toBe(false);
    expect(planCockpitNotification({ unreadCount: -1 }).ok)
      .toBe(false);
    expect(planCockpitNotification({ bogus: 1 } as never).ok)
      .toBe(false);
  });
});
