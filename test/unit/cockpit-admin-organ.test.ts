import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch11 } from "../../src/lib/cockpit-ui-backends-batch11";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };

function fakeEnv() {
  let reads = 0;
  const DB = {
    prepare(sql: string) {
      return {
        bind() { return this; },
        async all() {
          reads += 1;
          if (sql.includes("GROUP BY event")) {
            return { results: [
              { event: "erp_order_created", n: 3, latest_at: 300 },
              { event: "collab_channel_posted", n: 2, latest_at: 200 },
              { event: "", n: 9, latest_at: 100 },
            ] };
          }
          return { results: [] };
        },
        async first() {
          reads += 1;
          if (sql.includes("SELECT 1")) return { ok: 1 };
          return { n: 5, latest_at: 300 };
        },
        async run() { return { success: true }; },
      };
    },
  };
  return { env: { DB } as never, reads: () => reads };
}

describe("admin organ gw.admin.overview", () => {
  it("whitelist carries admin overview/health", () => {
    expect(UI_WHITELIST["admin-superset"]!.slice(0,2)).toEqual(["overview", "health"]);
  });
  it("overview counts ledger families, payload excluded", async () => {
    const { env } = fakeEnv();
    const b = buildCockpitBackendsBatch11(env);
    const o = (await b["admin-superset"]!.overview(50, { session: admin })) as {
      ok: boolean; total_events: number; families: unknown[]; payload_included: boolean; price: null;
    };
    expect(o.ok).toBe(true);
    expect(o.families).toHaveLength(2);
    expect(o.total_events).toBe(5);
    expect(o.payload_included).toBe(false);
    expect(o.price).toBeNull();
  });
  it("health reports db up and ledger size", async () => {
    const { env } = fakeEnv();
    const b = buildCockpitBackendsBatch11(env);
    const h = (await b["admin-superset"]!.health({ session: admin })) as {
      ok: boolean; db: string; ledger_events: number; latest_event_at: number;
    };
    expect(h).toMatchObject({ ok: true, db: "up", ledger_events: 5, latest_event_at: 300 });
  });
  it("non-admin refused before any DB read, no counts leaked", async () => {
    const { env, reads } = fakeEnv();
    const b = buildCockpitBackendsBatch11(env);
    const o = (await b["admin-superset"]!.overview(50, { session: member })) as Record<string, unknown>;
    const h = (await b["admin-superset"]!.health({ session: member })) as Record<string, unknown>;
    expect(o).toEqual({ ok: false, reason: "admin_only", price: null });
    expect(h).toEqual({ ok: false, reason: "admin_only", price: null });
    expect(reads()).toBe(0);
  });
});
