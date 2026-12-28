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
    // OFF_RESERVED matrix faces stay off for every role, admin
    // included (ruling 2026-12-20/21, same gate as batch10
    // reservedOffGate); admin superset covers non-reserved faces.
    const a = (await b["membership-switch"]!.can_use("matrix_social", { session: admin })) as {
      allowed: boolean;
      reason: string;
    };
    expect(a.allowed).toBe(false);
    expect(a.reason).toBe("off_reserved");
    const sup = (await b["membership-switch"]!.can_use("advanced_charts", {
      session: admin,
    })) as { allowed: boolean };
    expect(sup.allowed).toBe(true);
    const basic = (await b["membership-switch"]!.can_use("chart_basic", {
      session: member,
    })) as { allowed: boolean };
    expect(basic.allowed).toBe(true);
    const adv = (await b["membership-switch"]!.can_use("advanced_charts", {
      session: member,
    })) as { allowed: boolean; reason: string; price: unknown };
    expect(adv.allowed).toBe(false);
    expect(adv.reason).toBe("switch_off");
    expect(adv.price).toBeNull();
    const reserved = (await b["membership-switch"]!.can_use("matrix_social", {
      session: member,
    })) as { allowed: boolean; reason: string; price: unknown };
    expect(reserved.allowed).toBe(false);
    expect(reserved.reason).toBe("off_reserved");
    expect(reserved.price).toBeNull();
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

  it("malformed feature names are never echoed raw, admin included", async () => {
    const { env } = fakeEnv();
    const b = buildCockpitBackendsBatch4(env);
    for (const bad of ["x\ud800y", "y\udc00", "f".repeat(5000), "", 42, null, {}]) {
      for (const session of [member, admin]) {
        const r = (await b["membership-switch"]!.can_use(bad, { session })) as {
          allowed: boolean;
          feature: unknown;
          reason: string;
        };
        expect(r.allowed).toBe(false);
        expect(r.feature).toBeNull();
        expect(r.reason).toBe("unknown_feature");
        expect(JSON.stringify(r)).not.toContain("\ufffd");
      }
    }
    // A bounded unknown name still echoes for diagnosis, and a
    // smuggled session role is not echoed by the placeholder.
    const unk = (await b["membership-switch"]!.can_use("nope_feature", {
      session: member,
    })) as { feature: unknown };
    expect(unk.feature).toBe("nope_feature");
    const ph = (await b["call-placeholder"]!.placeholder({
      session: { userId: "usr-x", role: "r".repeat(5000), exp: 1 },
    })) as { role: unknown; state: string };
    expect(ph.role).toBeNull();
    expect(ph.state).toBe("OFF_RESERVED");
  });

  it("missing session throws before any query", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch4(env);
    await expect(b["membership-switch"]!.can_use("chart_basic")).rejects.toThrow("no_session");
    expect(calls).toHaveLength(0);
  });
});
