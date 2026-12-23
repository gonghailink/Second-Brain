import { describe, expect, it } from "vitest";
import { parseChartAddSourceArgs } from "../../src/lib/chart-pref-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";

const member = { session: { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 } };
const admin = { session: { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 } };

function fakeEnv() {
  const rows = new Map<string, unknown[]>();
  const writes: string[] = [];
  const DB = {
    prepare(sql: string) {
      const call = { binds: [] as unknown[] };
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async first() {
          if (sql.includes("SELECT sid FROM chart_sources"))
            return rows.has(`${call.binds[0]}|${call.binds[1]}`) ? { sid: call.binds[1] } : null;
          if (sql.includes("COUNT(*)")) {
            const n = [...rows.keys()].filter((k) => k.startsWith(`${call.binds[0]}|`)).length;
            return { n };
          }
          return { ok: 1 };
        },
        async all() { return { results: [] }; },
        async run() {
          writes.push(sql);
          if (sql.startsWith("INSERT INTO chart_sources"))
            rows.set(`${call.binds[0]}|${call.binds[1]}`, call.binds);
          return { success: true };
        },
      };
    },
  };
  return { env: { DB } as never, rows, writes };
}

describe("chart add_source (用户自添加源登记落表)", () => {
  it("parse: positional + object, garbage refuses", () => {
    expect(parseChartAddSourceArgs(["stablecoin", "user", "my-key"])).toEqual(
      { sid: "stablecoin", kind: "user", keyRef: "my-key", endpointUrl: null });
    expect(parseChartAddSourceArgs([{ sid: "s1", kind: "mother" }])).toEqual(
      { sid: "s1", kind: "mother", keyRef: null, endpointUrl: null });
    expect(() => parseChartAddSourceArgs(["bad sid!", "user", "k"])).toThrow("bad_sid");
    expect(() => parseChartAddSourceArgs(["s1", "evil", "k"])).toThrow("bad_kind");
    expect(() => parseChartAddSourceArgs(["s1", "user"])).toThrow("user_key_ref_required");
    expect(() => parseChartAddSourceArgs([{ sid: "s1", kind: "user", key_ref: "k", x: 1 }]))
      .toThrow("unknown_field:x");
    // key_ref is a reference name, never a credential value
    expect(() => parseChartAddSourceArgs(["s1", "user", "sk-abc123"])).toThrow("bad_key_ref");
    expect(() => parseChartAddSourceArgs(["s1", "user", "a".repeat(48)])).toThrow("bad_key_ref");
  });

  it("backend: user source lands own row, upsert updates, garbage burns no write", async () => {
    const { env, rows, writes } = fakeEnv();
    const chart = buildCockpitBackends(env).chart!;
    const r = await chart.add_source!("stablecoin", "user", "my-key", member) as any;
    expect(r).toMatchObject({ ok: true, sid: "stablecoin", kind: "user", key_ref: "my-key", view_only: true });
    expect(rows.get("usr-m|stablecoin")?.[3]).toBe("my-key");
    await chart.add_source!({ sid: "stablecoin", kind: "user", key_ref: "key-2" }, member);
    expect(rows.size).toBe(1);
    expect(rows.get("usr-m|stablecoin")?.[3]).toBe("key-2");
    const before = writes.length;
    await expect(chart.add_source!("bad sid!", "user", "k", member)).rejects.toThrow("bad_sid");
    expect(writes.length).toBe(before);
  });

  it("backend: mother kind platform-only, admin same path", async () => {
    const { env, rows } = fakeEnv();
    const chart = buildCockpitBackends(env).chart!;
    await expect(chart.add_source!("base", "mother", null, member))
      .rejects.toThrow("mother_platform_only");
    const r = await chart.add_source!("base", "mother", null, admin) as any;
    expect(r.ok).toBe(true);
    expect(rows.has("usr-a|base")).toBe(true);
  });
});
