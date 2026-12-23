import { describe, expect, it } from "vitest";
import client from "../../public/js/membership-lightup-moment.js";
import {
  decideLightupSeen, planLightupFace,
} from "../../src/lib/membership-lightup-moment-core";

const ev = (id: string, event: string, payload: any, created: number) => ({
  id, event, payload: JSON.stringify(payload), created_at: created,
});
const dbOf = (events: any[]) => ({
  prepare: () => ({
    bind: () => ({ all: async () => ({ results: events }) }),
  }),
});
const grant = (id: string, feature: string, at: number, extra: any = {}) =>
  ev(id, "membership_entitlement_set",
    { feature, action: "grant", ...extra }, at);

describe("lightup moment ceremony face", () => {
  it("new switch grant lights up once with glow config", async () => {
    const r: any = await planLightupFace(dbOf([
      grant("e1", "marketing_copy", 100),
      grant("e2", "tier:medium", 200),
    ]) as any, { userId: "u1", role: "member" });
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.pending_count).toBe(2);
    const sw = r.pending.find((p: any) => p.feature === "marketing_copy");
    expect(sw.kind).toBe("switch_on");
    expect(sw.name_zh).toContain("营销");
    expect(sw.glow.color).toBe("#22d3ee");
    expect(sw.glow.duration_ms).toBeGreaterThan(0);
    expect(sw.glow.sound).toBe(false);
    const tier = r.pending.find((p: any) => p.kind === "tier_upgrade");
    expect(tier.glow.color).toBe("#f59e0b");
    expect(r.summary_zh).toContain("点亮");
  });
  it("seen, revoked, expired, unknown grants do not light", async () => {
    const r: any = await planLightupFace(dbOf([
      grant("e1", "marketing_copy", 100),
      ev("s1", "lightup_moment_seen", { moment_id: "e1" }, 150),
      grant("e2", "content_review", 100),
      ev("e3", "membership_entitlement_set",
        { feature: "content_review", action: "revoke" }, 200),
      grant("e4", "health_center", 100, { expires_at: 50 }),
      grant("e5", "video_creation", 100),
      { id: "bad", event: "membership_entitlement_set",
        payload: "bad", created_at: 300 },
    ]) as any, { userId: "u1", role: "member" }, undefined, 1000);
    expect(r.pending_count).toBe(0);
    expect(r.pending).toEqual([]);
  });
  it("re-grant after revoke lights again; seen gate idempotent", async () => {
    const r: any = await planLightupFace(dbOf([
      grant("e1", "marketing_copy", 100),
      ev("e2", "membership_entitlement_set",
        { feature: "marketing_copy", action: "revoke" }, 200),
      grant("e3", "marketing_copy", 300),
    ]) as any, { userId: "u1", role: "member" });
    expect(r.pending_count).toBe(1);
    expect(r.pending[0].moment_id).toBe("e3");
    expect(decideLightupSeen("e3", ["e3"]))
      .toMatchObject({ ok: true, already_seen: false });
    expect(decideLightupSeen("nope", ["e3"]))
      .toMatchObject({ ok: false, reason: "unknown_lightup_moment" });
    expect(decideLightupSeen("", ["e3"]).ok).toBe(false);
    expect(decideLightupSeen(42, ["e3"]).ok).toBe(false);
  });
  it("other user refused; admin audit reads; frontend fail-closed",
    async () => {
      const r: any = await planLightupFace(dbOf([]) as any,
        { userId: "u1", role: "member" }, "u2");
      expect(r.ok).toBe(false);
      const a: any = await planLightupFace(dbOf([
        grant("e1", "marketing_copy", 100),
      ]) as any, { userId: "root", role: "admin" }, "u2");
      expect(a.ok).toBe(true);
      expect(a.pending_count).toBe(1);
      expect(client.validFace({ ok: true, price: 9 })).toBe(false);
      expect(client.validFace({
        ok: true, price: null, purchasable: false,
        pending_count: 1, pending: [], summary_zh: "x",
      })).toBe(false);
    });
});
