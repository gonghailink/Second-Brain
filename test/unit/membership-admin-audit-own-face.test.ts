import { describe, expect, it } from "vitest";
import { planAdminAuditFace } from "../../src/lib/membership-admin-audit-face-core";

// Own-face: session read once from own enumerable data
// descriptors; switch-row query carries the SQL time window
// + payload guard so future/text-time polluted rows cannot
// eat the LIMIT before the JS rebuild ever sees real rows.
const at = Date.now() - 60_000;
const genuine = {
  actor_id: "owner", target_user_id: "u9",
  event: "developer_switch_opened",
  payload: JSON.stringify({ feature: "data_😀" }),
  created_at: at,
};
const dbOf = (rows: any[], seen: { sql?: string; binds?: unknown[] } = {}) => ({
  prepare: (sql: string) => ({
    bind: (...binds: unknown[]) => {
      if (sql.includes("admin_events")) { seen.sql = sql; seen.binds = binds; }
      return {
        all: async () => ({ results: rows }),
        first: async () => null,
        run: async () => ({ meta: { changes: 1 } }),
      };
    },
    first: async () => null,
  }),
});
const admin = { userId: "owner", role: "admin" };

describe("admin audit own face", () => {
  it("inherited/hidden/accessor admin never impersonates; getter never called", async () => {
    const inherited: any = Object.create({ userId: "owner", role: "admin" });
    expect(await planAdminAuditFace(dbOf([genuine]) as never, inherited))
      .toEqual({ ok: false, reason: "admin_only", price: null, sellable: 0, purchasable: false });
    const hidden: any = { userId: "owner" };
    Object.defineProperty(hidden, "role", { value: "admin", enumerable: false });
    expect((await planAdminAuditFace(dbOf([genuine]) as never, hidden) as any).reason)
      .toBe("admin_only");
    let calls = 0;
    const accessor: any = { userId: "owner" };
    Object.defineProperty(accessor, "role", {
      enumerable: true, get() { calls++; return "admin"; },
    });
    expect((await planAdminAuditFace(dbOf([genuine]) as never, accessor) as any).reason)
      .toBe("admin_only");
    expect(calls).toBe(0);
    // inherited userId with own admin role still refused
    const half: any = Object.create({ userId: "owner" });
    half.role = "admin";
    expect((await planAdminAuditFace(dbOf([genuine]) as never, half) as any).reason)
      .toBe("admin_only");
  });
  it("SQL window + payload guard with ceiling bind before limit; astral kept", async () => {
    const seen: { sql?: string; binds?: unknown[] } = {};
    const f: any = await planAdminAuditFace(dbOf([genuine], seen) as never, admin, 50);
    expect(f.ok).toBe(true);
    expect(seen.sql).toContain("created_at > 0 AND created_at <= ?");
    expect(seen.sql).toContain("length(payload) BETWEEN 1 AND 16384");
    const binds = seen.binds!;
    expect(binds.at(-1)).toBe(50);
    const ceiling = binds.at(-2) as number;
    expect(ceiling).toBeGreaterThan(Date.now());
    expect(ceiling).toBeLessThanOrEqual(Date.now() + 60_000);
    expect(f.counts.switch).toBe(1);
    expect(f.timeline[0].field).toBe("data_😀");
    expect(JSON.stringify(f)).not.toContain("\ufffd");
    expect(f.price).toBeNull();
    expect(f.purchasable).toBe(false);
  });
  it("row fields read own-once: inherited row identity dropped, clean admin serves", async () => {
    const ghost: any = Object.create(genuine);
    const f: any = await planAdminAuditFace(dbOf([ghost, genuine]) as never, admin);
    expect(f.ok).toBe(true);
    expect(f.counts.switch).toBe(1);
    expect(f.timeline[0].actor).toBe("owner");
  });
});
