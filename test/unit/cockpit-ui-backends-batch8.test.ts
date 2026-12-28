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
          const ERP_EVENTS = new Set(["erp_order_created", "erp_order_assigned",
            "erp_order_advanced", "erp_order_approved", "erp_order_rejected"]);
          const parseObj = (raw: unknown) => {
            try {
              const v = JSON.parse(String(raw));
              return v && typeof v === "object" && !Array.isArray(v) ? v : null;
            } catch { return null; }
          };
          // erpLatest scan: return matching rows newest-first raw, so
          // the JS stored-face rebuild is what skips polluted rows.
          if (sql.includes("LIMIT 200")) {
            const oid = call.binds[1];
            return { results: ledger.filter((r) => parseObj(r.payload)?.order_id === oid)
              .slice().reverse() };
          }
          if (sql.includes("ROW_NUMBER")) {
            const [cutoff, role, uid, , limit] =
              call.binds as [number, string, string, string, number];
            const latest = new Map<string, Record<string, unknown>>();
            for (const r of ledger) {
              // Emulate the SQL stored-face window before partitioning.
              if (!ERP_EVENTS.has(String(r.event))) continue;
              if (typeof r.created_at !== "number" || r.created_at <= 0 || r.created_at > cutoff) continue;
              if (String(r.payload).length > 16384) continue;
              const pl = parseObj(r.payload);
              if (!pl) continue;
              if (!(role === "admin" || pl.creator === uid || pl.assignee === uid)) continue;
              latest.set(String(pl.order_id), r);
            }
            return { results: [...latest.values()].reverse().slice(0, limit)
              .map((r) => ({ event: r.event, payload: r.payload, created_at: r.created_at })) };
          }
          if (sql.includes("admin_events")) {
            const [cutoff, role, uid, , , limit] =
              call.binds as [number, string, string, string, string, number];
            const rows = ledger.filter((r) => {
              if (!ERP_EVENTS.has(String(r.event))) return false;
              if (typeof r.created_at !== "number" || r.created_at <= 0 || r.created_at > cutoff) return false;
              if (String(r.payload).length > 16384) return false;
              const pl = parseObj(r.payload);
              if (!pl) return false;
              return role === "admin" || r.actor_id === uid || pl.creator === uid || pl.assignee === uid;
            }).slice().reverse().slice(0, limit)
              .map((r) => ({ id: r.id, actor_id: r.actor_id, event: r.event, created_at: r.created_at, payload: r.payload, entry_id: parseObj(r.payload)?.order_id }));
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
            const rows = ledger.filter((r) => { try { return JSON.parse(String(r.payload))?.order_id === oid; } catch { return false; } });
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

  it("erp overview reads latest per order, scoped, counts by state", async () => {
    const { env } = fakeEnv();
    const b = buildCockpitBackendsBatch8(env);
    const c = (await b.erp!.create("修水管", { session: member })) as { order_id: string };
    await b.erp!.assign(c.order_id, "usr-m", { session: member });
    const o = (await b.erp!.overview(50, { session: member })) as {
      total: number; counts: Record<string, number>;
      orders: { order_id: string; state: string }[]; price: null;
    };
    expect(o.total).toBe(1);
    expect(o.counts).toEqual({ erp_order_assigned: 1 });
    expect(o.orders[0]).toMatchObject({ order_id: c.order_id, state: "erp_order_assigned" });
    expect(o.price).toBeNull();
    const stranger = { userId: "usr-z", role: "member" as const, exp: 1_900_000_000 };
    const hidden = (await b.erp!.overview(50, { session: stranger })) as { total: number };
    expect(hidden.total).toBe(0);
    const all = (await b.erp!.overview(50, { session: admin })) as { total: number; scope: string };
    expect(all.total).toBe(1); expect(all.scope).toBe("admin_panel");
  });


  it("erp stored face: polluted future/unknown/null rows never impersonate state", async () => {
    const { env, ledger } = fakeEnv();
    const b = buildCockpitBackendsBatch8(env);
    const c = (await b.erp!.create("修水管😀", { session: member })) as { order_id: string };
    await b.erp!.assign(c.order_id, "usr-m", { session: member });
    const now = Date.now();
    const pollute = (event: string, payload: unknown, created_at: unknown) =>
      ledger.push({ id: `bad-${ledger.length}`, actor_id: "usr-m", target_user_id: "",
        event, payload: typeof payload === "string" ? payload : JSON.stringify(payload), created_at });
    // Future approved row would previously top latest and freeze the order.
    pollute("erp_order_approved",
      { order_id: c.order_id, title: "假批准", creator: "usr-m", assignee: "usr-m" }, now + 86_400_000);
    pollute("erp_order_hacked",
      { order_id: c.order_id, title: "未知事件", creator: "usr-m", assignee: "usr-m" }, now);
    pollute("erp_order_advanced", "null", now); // previously crashed prev.creator
    pollute("erp_order_advanced",
      { order_id: c.order_id, title: "坏\ud800题", creator: "usr-m", assignee: "usr-m" }, now);
    pollute("erp_order_advanced",
      { order_id: c.order_id, title: "x".repeat(500), creator: "usr-m", assignee: "usr-m" }, now);
    pollute("erp_order_advanced", "y".repeat(20_000), now);
    // Real transition still works from the real assigned row.
    const adv = (await b.erp!.advance(c.order_id, { session: member })) as { ok: boolean; state: string };
    expect(adv).toMatchObject({ ok: true, state: "erp_order_advanced" });
    const o = (await b.erp!.overview(50, { session: member })) as {
      total: number; counts: Record<string, number>;
      orders: { title: string; state: string }[];
    };
    expect(o.total).toBe(1);
    expect(o.counts).toEqual({ erp_order_advanced: 1 });
    expect(o.orders[0].title).toBe("修水管😀"); // astral kept whole
    const audit = (await b.erp!.audit_log(50, { session: member })) as { events: { event: string }[] };
    expect(audit.events.map((e) => e.event)).toEqual(
      ["erp_order_advanced", "erp_order_assigned", "erp_order_created"]);
    expect(JSON.stringify(o)).not.toContain("\ufffd");
    // Lone-surrogate title refused at write, never stored.
    const badTitle = (await b.erp!.create("坏\ud800题", { session: member })) as { ok: boolean };
    expect(badTitle.ok).toBe(false);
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
