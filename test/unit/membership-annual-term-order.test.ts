import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { adminSetTierValue, defaultTierConfig } from "../../src/lib/membership-tier-config-core";

// 年付执法: tier order was hardcoded period=month — annual
// pay-10-use-12 never reached the order ledger. Term arg now
// reads flexible-pricing term_months_paid (numeric config,
// annual default 10, quarterly/semiannual null=pending).
const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
function pricedJson(cents: number): string {
  const r = adminSetTierValue(defaultTierConfig(), {
    actor_is_admin: true, actor: "usr-a", field: "entry:monthly_cents",
    value: cents, at: new Date().toISOString(), reason: "定价",
  });
  if (!r.ok) throw new Error(r.reason);
  return JSON.stringify(r.config);
}
function backend() {
  const inserts: unknown[][] = [];
  const DB = {
    prepare(sql: string) {
      const call = { binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async run() {
          if (sql.includes("INSERT INTO membership_orders")) inserts.push(call.binds);
          return { success: true, meta: { changes: 1 } };
        },
        async first() {
          if (sql.includes("membership_tier_config")) {
            const j = pricedJson(1000);
            return { config_json: j, version: JSON.parse(j).version, updated_at: Date.now() };
          }
          return null;
        },
        async all() { return { results: [] }; },
      };
    },
  };
  return { b: buildCockpitBackendsBatch10({ DB } as never)["membership-switch"]!, inserts };
}
describe("annual term order enforcement", () => {
  it("annual: period=year, pay10 use12, due=10x monthly", async () => {
    const { b, inserts } = backend();
    const r: any = await b.place_order("tier:entry", "annual", { session: member });
    expect(r.ok).toBe(true);
    expect(r.term).toBe("annual");
    expect(r.months_paid).toBe(10);
    expect(r.months_granted).toBe(12);
    expect(r.term_due_cents).toBe(10000);
    expect(r.price).toBeNull();
    expect(inserts[0]).toContain("year");
  });
  it("quarterly unset discount: ORDER_TERM_PENDING, no row", async () => {
    const { b, inserts } = backend();
    const r: any = await b.place_order("tier:entry", "quarterly", { session: member });
    expect(r.ok).toBe(false);
    expect(r.code).toBe("ORDER_TERM_PENDING");
    expect(inserts).toHaveLength(0);
  });
  it("junk term rejected, no row; default stays monthly", async () => {
    const { b, inserts } = backend();
    const bad: any = await b.place_order("tier:entry", "weekly", { session: member });
    expect(bad.ok).toBe(false);
    expect(inserts).toHaveLength(0);
    const r: any = await b.place_order("tier:entry", { session: member });
    expect(r.term).toBe("monthly");
    expect(r.months_paid).toBe(1);
    expect(inserts[0]).toContain("month");
  });
});
