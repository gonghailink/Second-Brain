import { describe, expect, it } from "vitest";
import { planUpgradeProration } from "../../src/lib/membership-upgrade-proration-core";

// 升级补差执法: 套餐只声明 immediate_prorated, 下单闸此前对
// 中途升级按目标档全价落单, 剩余天数已付价值被吞。补差 =
// (目标月价-当前月价) x 剩余天数/30, 向上取整到分。
const now = "2026-12-23T00:00:00.000Z";
describe("升级补差", () => {
  it("mid-term upgrade: prorated diff by remaining days", () => {
    const r = planUpgradeProration({
      current_tier: "entry", target_tier: "medium",
      current_monthly_cents: 1200, target_monthly_cents: 3000,
      expires_at: "2027-01-07T00:00:00.000Z", now, // 15 days left
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.kind).toBe("prorated");
    expect(r.remaining_days).toBe(15);
    expect(r.due_cents).toBe(900); // 1800*15/30
    expect(r.price).toBeNull();
  });
  it("free or expired: full target price", () => {
    const free = planUpgradeProration({
      current_tier: "free", target_tier: "entry",
      current_monthly_cents: 0, target_monthly_cents: 1200,
      expires_at: null, now,
    });
    expect(free.ok && free.due_cents).toBe(1200);
    expect(free.ok && free.kind).toBe("full");
    const expired = planUpgradeProration({
      current_tier: "entry", target_tier: "advanced",
      current_monthly_cents: 1200, target_monthly_cents: 6000,
      expires_at: "2026-12-01T00:00:00.000Z", now,
    });
    expect(expired.ok && expired.due_cents).toBe(6000);
  });
  it("annual remainder over 30 days scales past one month diff", () => {
    const r = planUpgradeProration({
      current_tier: "medium", target_tier: "advanced",
      current_monthly_cents: 3000, target_monthly_cents: 6000,
      expires_at: "2027-02-21T00:00:00.000Z", now, // 60 days
    });
    expect(r.ok && r.due_cents).toBe(6000);
  });
  it("downgrade/equal/corrupt price fail closed", () => {
    expect(planUpgradeProration({
      current_tier: "medium", target_tier: "entry",
      current_monthly_cents: 3000, target_monthly_cents: 1200,
      expires_at: null, now,
    }).ok).toBe(false);
    expect(planUpgradeProration({
      current_tier: "entry", target_tier: "medium",
      current_monthly_cents: 3000, target_monthly_cents: 1200,
      expires_at: "2027-01-07T00:00:00.000Z", now,
    }).ok).toBe(false);
    expect(planUpgradeProration({
      current_tier: "entry", target_tier: "medium",
      current_monthly_cents: -1, target_monthly_cents: 1200,
      expires_at: null, now,
    }).ok).toBe(false);
  });
});
