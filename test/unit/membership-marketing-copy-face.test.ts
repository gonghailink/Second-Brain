import { describe, expect, it } from "vitest";
import client from "../../public/js/membership-marketing-copy.js";
import {
  decideMarketingCopyCreate, planMarketingCopyFace,
} from "../../src/lib/membership-marketing-copy-face-core";

const ev = (payload: any, created: number) => ({
  event: "marketing_copy_created",
  payload: JSON.stringify(payload), created_at: created,
});
const dbOf = (events: any[]) => ({
  prepare: () => ({
    bind: () => ({ all: async () => ({ results: events }) }),
  }),
});
const events = [
  ev({ copy_id: "c1", category: "product", title: "新品文案" }, 100),
  ev({ copy_id: "c2", category: "social", title: "社媒帖" }, 200),
  ev({ copy_id: "c1", category: "product", title: "新品文案" }, 300),
  { event: "marketing_copy_created", payload: "bad", created_at: 400 },
  ev({ copy_id: "c3", category: "video", title: "视频稿" }, 500),
];

describe("marketing copy switch face", () => {
  it("switch on: categories, own copies, counts", async () => {
    const r: any = await planMarketingCopyFace(dbOf(events) as any,
      { userId: "u1", role: "member" },
      { allowed: true, reason: "advanced_entitlement" });
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.can_create).toBe(true);
    expect(r.total_count).toBe(2);
    expect(r.categories.length).toBe(6);
    expect(r.counts.product).toBe(1);
    expect(r.copies[0].title).toBe("新品文案");
  });
  it("switch off: preview only, create refused named", async () => {
    const r: any = await planMarketingCopyFace(dbOf(events) as any,
      { userId: "u1", role: "member" },
      { allowed: false, reason: "switch_off" });
    expect(r.can_create).toBe(false);
    expect(r.can_create_reason).toBe("switch_off");
    expect(r.copies).toEqual([]);
    expect(decideMarketingCopyCreate(
      { allowed: false, reason: "switch_off" }, "product", "x"))
      .toMatchObject({ ok: false, reason: "marketing_copy_switch_off" });
  });
  it("create gate: bad category/title fail-closed, admin passes", () => {
    expect(decideMarketingCopyCreate(
      { allowed: true }, "video", "x").ok).toBe(false);
    expect(decideMarketingCopyCreate(
      { allowed: true }, "ad", "  ").ok).toBe(false);
    expect(decideMarketingCopyCreate(
      { allowed: true, reason: "admin_superset_no_membership_gate" },
      "email", "邮件稿")).toMatchObject({ ok: true, category: "email" });
    expect(decideMarketingCopyCreate(
      { allowed: "yes" }, "ad", "x").ok).toBe(false);
  });
  it("other user refused; frontend fail-closed", async () => {
    const r: any = await planMarketingCopyFace(dbOf(events) as any,
      { userId: "u1", role: "member" }, { allowed: true }, "u2");
    expect(r.ok).toBe(false);
    expect(client.validFace({ ok: true, price: 9 })).toBe(false);
  });
});
