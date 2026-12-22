import { describe, expect, it } from "vitest";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { buildCockpitBackendsBatch8 } from "../../src/lib/cockpit-ui-backends-batch8";
import { connectedColumns } from "../../src/lib/cockpit-ui-api-core";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };

function fakeEnv() {
  const calls: { sql: string; binds: unknown[] }[] = [];
  const DB = {
    prepare(sql: string) {
      const call = { sql, binds: [] as unknown[] };
      calls.push(call);
      return {
        bind(...b: unknown[]) {
          call.binds = b;
          return this;
        },
        async all() {
          if (sql.includes("entry_events")) {
            return {
              results: [
                { id: "ev1", entry_id: "e1", actor_id: "usr-x", event: "update", created_at: 42 },
              ],
            };
          }
          return {
            results: [
              { source: "aladdin", entries: 7, latest_at: 99 },
              { source: "unlabelled", entries: 2, latest_at: 88 },
            ],
          };
        },
        async first() {
          return null;
        },
      };
    },
  };
  return { env: { DB } as never, calls };
}

describe("cockpit UI backends batch8 (UI注入七)", () => {
  it("batch8 connects exactly erp/data-sale", () => {
    const { env } = fakeEnv();
    expect(connectedColumns(buildCockpitBackendsBatch8(env))).toEqual([
      "data-sale",
      "erp",
    ]);
  });

  it("full factory now connects 19/20 columns", () => {
    const { env } = fakeEnv();
    expect(connectedColumns(buildCockpitBackends(env))).toHaveLength(19);
  });

  it("erp audit face is session-scoped metadata, writes stay 503", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch8(env);
    const r = (await b.erp!.audit_log(50, { session: member })) as {
      events: unknown[];
      reserved_never_auto: boolean;
      write_actions: string;
    };
    expect(r.events).toHaveLength(1);
    expect(r.reserved_never_auto).toBe(true);
    expect(r.write_actions).toBe("not_connected_503");
    expect(calls[0].binds).toEqual(["usr-m", 50]);
    expect(calls[0].sql).not.toContain("payload");
    expect(calls[0].sql).not.toContain("content");
  });

  it("data-sale catalogue metadata, sellable honestly 0 pricing null", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch8(env);
    const c = (await b["data-sale"]!.catalogue({ session: member })) as {
      total_entries: number;
      sellable: number;
      pricing: null;
    };
    expect(c.total_entries).toBe(9);
    expect(c.sellable).toBe(0);
    expect(c.pricing).toBeNull();
    const g = (await b["data-sale"]!.sellable_gate({ session: member })) as {
      sellable: boolean;
      blockers: string[];
      transactions: number;
    };
    expect(g.sellable).toBe(false);
    expect(g.blockers).toEqual(["PRICING_NULL", "NOT_UPLOADED"]);
    expect(g.transactions).toBe(0);
    const a = (await b["data-sale"]!.attribution({ session: member })) as {
      attribution: { source: string }[];
    };
    expect(a.attribution.map((x) => x.source)).toEqual(["aladdin", "unlabelled"]);
    for (const call of calls) {
      expect(call.binds[0]).toBe("usr-m");
      expect(call.sql).not.toContain("payload");
    }
  });

  it("missing session throws before any query", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch8(env);
    await expect(b.erp!.audit_log()).rejects.toThrow("no_session");
    await expect(b["data-sale"]!.catalogue()).rejects.toThrow("no_session");
    expect(calls).toHaveLength(0);
  });
});
