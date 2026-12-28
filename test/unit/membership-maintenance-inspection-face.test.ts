import { describe, expect, it } from "vitest";
import { planMaintenanceInspectionFace } from "../../src/lib/membership-maintenance-inspection-face-core";

const NOW = Date.parse("2026-12-23T21:00:00+08:00");
const H = 3600_000;
const events = [
  { actor_id: "sys", target_user_id: "u1", event: "payment_apply_failed", payload: "{}", created_at: NOW - H },
  { actor_id: "sys", target_user_id: "u2", event: "membership_order_expired", payload: "{}", created_at: NOW - 2 * H },
  { actor_id: "sys", target_user_id: "u3", event: "membership_data_permission_denied", payload: "not-json", created_at: NOW - 3 * H },
  { actor_id: "sys", target_user_id: "u4", event: "payment_apply_failed", payload: "{}", created_at: NOW - 48 * H },
];
const dbOf = (stale: number, corrupt = false) => ({
  prepare: (sql: string) => ({
    bind: (...args: unknown[]) => ({
      all: async () => ({ results: sql.includes("admin_events") ? events.filter((e) => e.created_at >= (args.at(-1) as number)) : [] }),
      first: async () => sql.includes("membership_orders")
        ? { n: stale }
        : corrupt ? { config_json: "{bad", version: 1, updated_at: NOW } : null,
      run: async () => ({ meta: { changes: 1 } }),
    }),
    first: async () => corrupt ? { config_json: "{bad", version: 1, updated_at: NOW } : null,
  }),
});
const admin = { userId: "owner", role: "admin" };

describe("maintenance inspection face", () => {
  it("one face: sentinel categories in window + stale pending, verdict yellow", async () => {
    const f: any = await planMaintenanceInspectionFace(dbOf(2) as never, admin, NOW);
    expect(f.ok).toBe(true);
    expect(f.counts).toEqual({ failure: 1, expiry: 1, denial: 1, stale_pending: 2, corrupt_config: 0 });
    expect(f.verdict).toBe("yellow");
    expect(f.attention).toBe(5);
    expect(f.latest.failure.at_ms).toBe(NOW - H);
    expect(f.price).toBeNull();
  });
  it("member refused by name", async () => {
    const f: any = await planMaintenanceInspectionFace(dbOf(0) as never, { userId: "u1", role: "member" }, NOW);
    expect(f).toEqual({ ok: false, reason: "admin_only", price: null, sellable: 0 });
  });
  it("corrupt config named red, other signals still serve", async () => {
    const f: any = await planMaintenanceInspectionFace(dbOf(0, true) as never, admin, NOW);
    expect(f.verdict).toBe("red");
    expect(f.counts.corrupt_config).toBeGreaterThan(0);
    expect(f.counts.failure).toBe(1);
  });
  it("quiet window: green, honest zeros", async () => {
    const quiet = { prepare: (sql: string) => ({ bind: () => ({ all: async () => ({ results: [] }), first: async () => sql.includes("membership_orders") ? { n: 0 } : null, run: async () => ({ meta: {} }) }), first: async () => null }) };
    const f: any = await planMaintenanceInspectionFace(quiet as never, admin, NOW);
    expect(f.verdict).toBe("green");
    expect(f.attention).toBe(0);
  });

  it("stored pollution: future/NaN rows never fake latest, lone target nulled, NaN stale never green", async () => {
    const polluted = [
      { actor_id: "sys", target_user_id: "future", event: "payment_apply_failed", payload: "{}", created_at: NOW + 24 * H },
      { actor_id: "sys", target_user_id: "nan", event: "payment_apply_failed", payload: "{}", created_at: NaN },
      { actor_id: "sys", target_user_id: "\ud800bad", event: "payment_apply_failed", payload: "{}", created_at: NOW - H },
      { actor_id: "sys", target_user_id: "u\u{1f600}", event: "membership_order_expired", payload: "{}", created_at: NOW - H },
    ];
    const db = { prepare: (sql: string) => ({ bind: () => ({ all: async () => ({ results: sql.includes("admin_events") ? polluted : [] }), first: async () => sql.includes("membership_orders") ? { n: NaN } : null, run: async () => ({ meta: {} }) }), first: async () => null }) };
    const f: any = await planMaintenanceInspectionFace(db as never, admin, NOW, NaN);
    expect(f.window_hours).toBe(24);
    expect(f.counts.failure).toBe(1);
    expect(f.latest.failure).toEqual({ event: "payment_apply_failed", target_user_id: null, at_ms: NOW - H });
    expect(f.latest.expiry.target_user_id).toBe("u\u{1f600}");
    expect(f.counts.stale_pending).toBe(0);
    expect(f.verdict).toBe("yellow");
    expect(Number.isFinite(f.attention)).toBe(true);
    expect(JSON.stringify(f)).not.toContain("\ud800");
  });
});
