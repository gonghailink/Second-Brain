import { describe, expect, it } from "vitest";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { buildCockpitBackendsBatch8 } from "../../src/lib/cockpit-ui-backends-batch8";
import { connectedColumns } from "../../src/lib/cockpit-ui-api-core";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };

function fakeEnv() {
  const calls: { sql: string; binds: unknown[] }[] = [];
  const ledger: Record<string, unknown>[] = [];
  const DB = {
    prepare(sql: string) {
      const call = { sql, binds: [] as unknown[] };
      calls.push(call);
      return {
        bind(...b: unknown[]) {
          call.binds = b;
          return this;
        },
        async run() {
          const b = call.binds;
          ledger.push({ id: b[0], actor_id: b[1], target_user_id: b[2], event: b[3], payload: b[4], created_at: b[5] });
          return { success: true };
        },
        async all() {
          if (sql.includes("admin_events")) {
            const [role, uid, , , limit] = call.binds as [string, string, string, string, number];
            const rows = ledger.filter((r) => {
              const pl = JSON.parse(String(r.payload));
              return role === "admin" || r.actor_id === uid || pl.creator === uid || pl.assignee === uid;
            }).slice().reverse().slice(0, limit)
              .map((r) => ({ id: r.id, actor_id: r.actor_id, event: r.event, created_at: r.created_at, entry_id: JSON.parse(String(r.payload)).order_id }));
            return { results: rows };
          }
          return {
            results: [
              { source: "aladdin", entries: 7, latest_at: 99 },
              { source: "unlabelled", entries: 2, latest_at: 88 },
            ],
          };
        },
        async first() {
          if (sql.includes("admin_events")) {
            const oid = call.binds[0];
            const rows = ledger.filter((r) => JSON.parse(String(r.payload)).order_id === oid);
            return rows.length ? rows[rows.length - 1] : null;
          }
          return null;
        },
      };
    },
  };
  return { env: { DB } as never, calls, ledger };
}

describe("cockpit UI backends batch8 (UI注入七)", () => {
  it("batch8 connects exactly erp/data-sale", () => {
    const { env } = fakeEnv();
    expect(connectedColumns(buildCockpitBackendsBatch8(env))).toEqual([
      "data-sale",
      "erp",
    ]);
  });

  it("full factory now connects 20/20 columns", () => {
    const { env } = fakeEnv();
    expect(connectedColumns(buildCockpitBackends(env))).toHaveLength(20);
  });

  it("erp work orders run on ledger: create assign advance approve, audit readback", async () => {
    const { env, ledger } = fakeEnv();
    const b = buildCockpitBackendsBatch8(env);
    const c = (await b.erp!.create("修水管", { session: member })) as { ok: boolean; state: string; order_id: string; price: null };
    expect(c.ok).toBe(true); expect(c.state).toBe("erp_order_created"); expect(c.price).toBeNull();
    const badApprove = (await b.erp!.approve(c.order_id, { session: admin })) as { ok: boolean };
    expect(badApprove.ok).toBe(false); // not advanced yet
    const asg = (await b.erp!.assign(c.order_id, "usr-m", { session: member })) as { ok: boolean; state: string };
    expect(asg.state).toBe("erp_order_assigned");
    const adv = (await b.erp!.advance(c.order_id, { session: member })) as { ok: boolean; state: string };
    expect(adv.state).toBe("erp_order_advanced");
    const memberApprove = (await b.erp!.approve(c.order_id, { session: member })) as { ok: boolean };
    expect(memberApprove.ok).toBe(false); // admin only
    const apv = (await b.erp!.approve(c.order_id, { session: admin })) as { ok: boolean; state: string };
    expect(apv.state).toBe("erp_order_approved");
    expect(ledger).toHaveLength(4);
    const r = (await b.erp!.audit_log(50, { session: member })) as { events: { event: string }[]; reserved_never_auto: boolean; write_actions: string };
    expect(r.events.map((e) => e.event)).toEqual(["erp_order_approved", "erp_order_advanced", "erp_order_assigned", "erp_order_created"]);
    expect(r.reserved_never_auto).toBe(true);
    expect(r.write_actions).toBe("connected_ledger");
    const stranger = { userId: "usr-z", role: "member" as const, exp: 1_900_000_000 };
    const hidden = (await b.erp!.audit_log(50, { session: stranger })) as { events: unknown[] };
    expect(hidden.events).toHaveLength(0);
    const ghost = (await b.erp!.advance(c.order_id, { session: stranger })) as { ok: boolean };
    expect(ghost.ok).toBe(false);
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
