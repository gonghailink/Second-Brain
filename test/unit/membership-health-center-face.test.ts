import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-health-center.js";
import {
  decideHealthCenterRecord, planHealthCenterFace,
} from "../../src/lib/membership-health-center-face-core";

const ev = (payload: any, created: number) => ({
  payload: JSON.stringify(payload), created_at: created,
});
const dbOf = (events: any[]) => ({
  prepare: () => ({ bind: () => ({ all: async () => ({ results: events }) }) }),
});
const events = [
  ev({ entry_id: "h1", category: "sleep", title: "睡了7小时" }, 100),
  ev({ entry_id: "h2", category: "activity", title: "跑步5公里" }, 200),
  ev({ entry_id: "h1", category: "sleep", title: "睡了7小时" }, 300),
  { payload: "bad", created_at: 400 },
  ev({ entry_id: "h3", category: "video", title: "剪视频" }, 500),
];

describe("health center switch face", () => {
  it("switch on: categories, own entries, counts", async () => {
    const r: any = await planHealthCenterFace(dbOf(events) as any,
      { userId: "u1", role: "member" },
      { allowed: true, reason: "advanced_entitlement" });
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.can_record).toBe(true);
    expect(r.total_count).toBe(2);
    expect(r.categories.length).toBe(6);
    expect(r.counts.sleep).toBe(1);
    expect(r.entries[0].title).toBe("睡了7小时");
  });
  it("switch off: preview only, record refused named", async () => {
    const r: any = await planHealthCenterFace(dbOf(events) as any,
      { userId: "u1", role: "member" },
      { allowed: false, reason: "switch_off" });
    expect(r.can_record).toBe(false);
    expect(r.entries).toEqual([]);
    expect(decideHealthCenterRecord({ allowed: false }, "sleep", "x"))
      .toMatchObject({ ok: false, reason: "health_center_switch_off" });
  });
  it("gate: bad category/title/non-bool fail-closed", () => {
    expect(decideHealthCenterRecord({ allowed: true }, "video", "x").ok).toBe(false);
    expect(decideHealthCenterRecord({ allowed: true }, "sleep", " ").ok).toBe(false);
    expect(decideHealthCenterRecord({ allowed: "yes" }, "sleep", "x").ok).toBe(false);
    expect(decideHealthCenterRecord({ allowed: true }, "checkup", "年度体检"))
      .toMatchObject({ ok: true, category: "checkup" });
  });
  it("other user refused incl admin; frontend fail-closed", async () => {
    const r: any = await planHealthCenterFace(dbOf(events) as any,
      { userId: "u1", role: "member" }, { allowed: true }, "u2");
    expect(r.ok).toBe(false);
    const a: any = await planHealthCenterFace(dbOf(events) as any,
      { userId: "admin1", role: "admin" }, { allowed: true }, "u2");
    expect(a.ok).toBe(false);
    expect(client.validFace({ ok: true, price: 9 })).toBe(false);
  });
});
