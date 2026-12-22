import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch4 } from "../../src/lib/cockpit-ui-backends-batch4";
import { connectedColumns } from "../../src/lib/cockpit-ui-api-core";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };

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
          return {
            results: [
              { id: "e1", tags: "[]", source: "api", created_at: 1, workspace_id: "ws-1" },
            ],
          };
        },
      };
    },
  };
  return { env: { DB } as never, calls };
}

describe("cockpit UI backends batch4 (UI注入四)", () => {
  it("connects exactly membership/call = 2 columns", () => {
    const { env } = fakeEnv();
    expect(connectedColumns(buildCockpitBackendsBatch4(env))).toEqual([
      "call-placeholder",
      "membership-switch",
    ]);
  });

  it("membership: admin superset, basic free, advanced switch_off price null", async () => {
    const { env } = fakeEnv();
    const b = buildCockpitBackendsBatch4(env);
    const a = (await b["membership-switch"]!.can_use("matrix_social", { session: admin })) as {
      allowed: boolean;
    };
    expect(a.allowed).toBe(true);
    const basic = (await b["membership-switch"]!.can_use("chart_basic", {
      session: member,
    })) as { allowed: boolean };
    expect(basic.allowed).toBe(true);
    const adv = (await b["membership-switch"]!.can_use("matrix_social", {
      session: member,
    })) as { allowed: boolean; reason: string; price: unknown };
    expect(adv.allowed).toBe(false);
    expect(adv.reason).toBe("switch_off");
    expect(adv.price).toBeNull();
  });

  it("call placeholder OFF_RESERVED grey even for admin", async () => {
    const { env } = fakeEnv();
    const b = buildCockpitBackendsBatch4(env);
    const r = (await b["call-placeholder"]!.placeholder({ session: admin })) as {
      state: string;
      enabled: boolean;
      grey: boolean;
    };
    expect(r.state).toBe("OFF_RESERVED");
    expect(r.enabled).toBe(false);
    expect(r.grey).toBe(true);
  });

  it("missing session throws before any query", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch4(env);
    await expect(b["membership-switch"]!.can_use("chart_basic")).rejects.toThrow("no_session");
    expect(calls).toHaveLength(0);
  });
});
