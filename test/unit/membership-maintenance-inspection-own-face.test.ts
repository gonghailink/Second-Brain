import { describe, expect, it } from "vitest";
import { planMaintenanceInspectionFace } from "../../src/lib/membership-maintenance-inspection-face-core";

const NOW = Date.parse("2026-12-28T11:00:00+08:00");
const H = 3600_000;
const admin = { userId: "owner", role: "admin" };

function dbOf(rows: unknown[] = [], stale: unknown = { n: 0 }) {
  const seen: { sql: string; args: unknown[] }[] = [];
  const db = {
    prepare: (sql: string) => ({
      bind: (...args: unknown[]) => {
        seen.push({ sql, args });
        return {
          all: async () => ({ results: sql.includes("admin_events") ? rows : [] }),
          first: async () => (sql.includes("membership_orders") ? stale : null),
          run: async () => ({ meta: {} }),
        };
      },
      first: async () => null,
    }),
  };
  return { db, seen };
}

describe("maintenance inspection own face", () => {
  it("inherited/hidden/accessor admin does not impersonate, getter never called", async () => {
    let calls = 0;
    const inherited = Object.create({ userId: "owner", role: "admin" });
    const hidden: Record<string, unknown> = { userId: "owner" };
    Object.defineProperty(hidden, "role", { value: "admin", enumerable: false });
    const accessor: Record<string, unknown> = { userId: "owner" };
    Object.defineProperty(accessor, "role", {
      enumerable: true,
      get() { calls += 1; return "admin"; },
    });
    for (const session of [inherited, hidden, accessor, null, [admin]]) {
      const { db, seen } = dbOf();
      const f: any = await planMaintenanceInspectionFace(db as never, session as never, NOW);
      expect(f).toEqual({ ok: false, reason: "admin_only", price: null, sellable: 0 });
      expect(seen).toEqual([]);
    }
    expect(calls).toBe(0);
  });

  it("SQL window guards future/text rows, binds ceiling, dirty row fields dropped, astral kept", async () => {
    const rows = [
      { actor_id: "sys", target_user_id: "u\u{1f600}", event: "payment_apply_failed", created_at: NOW - H },
      Object.create({ event: "payment_apply_failed", created_at: NOW - H, target_user_id: "ghost" }),
      { actor_id: "sys", target_user_id: "bad\u0001id", event: "membership_order_expired", created_at: NOW - 2 * H },
    ];
    const { db, seen } = dbOf(rows, { n: 1 });
    const f: any = await planMaintenanceInspectionFace(db as never, admin, NOW);
    expect(f.ok).toBe(true);
    expect(f.sellable).toBe(0);
    expect(f.counts).toEqual({ failure: 1, expiry: 1, denial: 0, stale_pending: 1, corrupt_config: 0 });
    expect(f.latest.failure.target_user_id).toBe("u\u{1f600}");
    expect(f.latest.expiry.target_user_id).toBeNull();
    const events = seen.find((s) => s.sql.includes("admin_events"))!;
    expect(events.sql).toContain("created_at <= ? AND created_at >= ?");
    expect(events.sql).toContain("length(event) BETWEEN 1 AND 64");
    expect(events.sql).toContain("length(target_user_id) <= 128");
    expect(events.args).toContain(NOW + 60_000);
    const stale = seen.find((s) => s.sql.includes("membership_orders"))!;
    expect(stale.sql).toContain("created_at > 0");
    expect(JSON.stringify(f)).not.toContain("\ud800");
  });

  it("clean admin still serves, inherited stale count unreadable never green", async () => {
    const { db } = dbOf([], Object.create({ n: 0 }));
    const f: any = await planMaintenanceInspectionFace(db as never, admin, NOW);
    expect(f.ok).toBe(true);
    expect(f.counts.stale_pending).toBe(0);
    expect(f.verdict).toBe("yellow");
    expect(f.attention).toBe(1);
  });
});
