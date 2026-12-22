import { describe, expect, it } from "vitest";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { buildCockpitBackendsBatch7 } from "../../src/lib/cockpit-ui-backends-batch7";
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
          if (sql.includes("LIKE")) {
            return {
              results: [
                { id: "e1", source: "src-a", created_at: 3 },
                { id: "e2", source: "src-b", created_at: 2 },
                { id: "e3", source: "src-a", created_at: 1 },
              ],
            };
          }
          return {
            results: [
              { id: "ev1", entry_id: "e1", actor_id: "usr-x", event: "update", created_at: 42 },
            ],
          };
        },
        async first() {
          return { entries: 7, events: 11, latest_at: 99 };
        },
      };
    },
  };
  return { env: { DB } as never, calls };
}

describe("cockpit UI backends batch7 (UI注入六)", () => {
  it("batch7 connects exactly guanshi/junshi/matrix-social", () => {
    const { env } = fakeEnv();
    expect(connectedColumns(buildCockpitBackendsBatch7(env))).toEqual([
      "guanshi",
      "junshi",
      "matrix-social",
    ]);
  });

  it("full factory now connects 20/20 columns", () => {
    const { env } = fakeEnv();
    expect(connectedColumns(buildCockpitBackends(env))).toHaveLength(20);
  });

  it("guanshi ask is screening-only, scoped, no content selected", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch7(env);
    const r = (await b.guanshi!.ask("债务", 20, { session: member })) as {
      verdict: string;
      screening_only: boolean;
      helmsman_final: string;
      independent_sources: number;
      missing_signals: string[];
    };
    expect(r.verdict).toBe("待补");
    expect(r.screening_only).toBe(true);
    expect(r.helmsman_final).toBe("pending");
    expect(r.independent_sources).toBe(2);
    expect(r.missing_signals).toEqual(["independent_sources_2_of_3"]);
    expect(calls[0].binds[0]).toBe("usr-m");
    expect(calls[0].sql).not.toContain("e.content AS");
    await expect(b.guanshi!.ask("  ", { session: member })).rejects.toThrow(
      "EMPTY_QUESTION",
    );
  });

  it("junshi assess: no signals stays 待补, fresh labelled signals pass", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch7(env);
    const r0 = (await b.junshi!.assess("state", "债务", [], {
      session: member,
    })) as { verdict: string; reasons: string[]; sold: boolean; supply: { entries: number } };
    expect(r0.verdict).toBe("待补");
    expect(r0.reasons).toContain("NO_SIGNALS_PENDING");
    expect(r0.sold).toBe(false);
    expect(r0.supply.entries).toBe(7);
    const now = Date.now();
    const sig = [1, 2, 3].map((i) => ({
      source: `s${i}`,
      freshness: now,
      color: "green",
    }));
    const r1 = (await b.junshi!.assess("listed", "公司", sig, {
      session: member,
    })) as { verdict: string; green: number; stale: number };
    expect(r1.verdict).toBe("过");
    expect(r1.green).toBe(3);
    expect(r1.stale).toBe(0);
    expect(calls[0].binds).toEqual(["usr-m"]);
    await expect(
      b.junshi!.assess("bad", "x", [], { session: member }),
    ).rejects.toThrow("BAD_LAYER");
  });

  it("matrix-social audit face only, switch default off, no payload", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch7(env);
    const r = (await b["matrix-social"]!.audit_log(50, {
      session: member,
    })) as { switch: string; events: unknown[]; key_storage: string };
    expect(r.switch).toBe("off_default");
    expect(r.events).toHaveLength(1);
    expect(r.key_storage).toBe("user_layer_never_bus");
    expect(calls[0].binds).toEqual(["usr-m", 50]);
    expect(calls[0].sql).not.toContain("payload");
    expect(b["matrix-social"]!.create_group).toBeUndefined();
    expect(b["matrix-social"]!.post).toBeUndefined();
  });

  it("missing session throws before any query", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch7(env);
    await expect(b.guanshi!.ask("x")).rejects.toThrow("no_session");
    await expect(b.junshi!.assess("state", "x", [])).rejects.toThrow("no_session");
    await expect(b["matrix-social"]!.audit_log()).rejects.toThrow("no_session");
    expect(calls).toHaveLength(0);
  });
});
