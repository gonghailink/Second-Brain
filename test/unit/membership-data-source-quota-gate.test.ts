import { describe, expect, it } from "vitest";
import { decideDataSourceSelect } from "../../src/lib/data-source-quota-gate-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";

describe("data source quota gate by tier", () => {
  it("free: no source at all", () => {
    const r = decideDataSourceSelect({ entitlements: {}, source_kind: "platform", sources_used: 0 }) as any;
    expect(r).toMatchObject({ allowed: false, reason: "source_quota_zero", tier: "free", quota: 0 });
  });
  it("entry iot: select 1 platform source, second refused, own not in tier", () => {
    const ok = decideDataSourceSelect({ entitlements: { iot_connect: true }, source_kind: "platform", sources_used: 0 }) as any;
    expect(ok).toMatchObject({ allowed: true, tier: "entry", quota: 1, remaining_after: 0 });
    const full = decideDataSourceSelect({ entitlements: { iot_connect: true }, source_kind: "platform", sources_used: 1 }) as any;
    expect(full).toMatchObject({ allowed: false, reason: "source_quota_exhausted", quota: 1 });
    const own = decideDataSourceSelect({ entitlements: { iot_connect: true }, source_kind: "own", sources_used: 0 }) as any;
    expect(own).toMatchObject({ allowed: false, reason: "own_source_not_in_tier" });
  });
  it("medium iot+storage: own sources unlimited, platform refused", () => {
    const own = decideDataSourceSelect({ entitlements: { iot_connect: true, storage_expanded: true }, source_kind: "own", sources_used: 50 }) as any;
    expect(own).toMatchObject({ allowed: true, tier: "medium", quota: null, remaining_after: null });
    const plat = decideDataSourceSelect({ entitlements: { iot_connect: true, storage_expanded: true }, source_kind: "platform", sources_used: 0 }) as any;
    expect(plat).toMatchObject({ allowed: false, reason: "platform_data_not_in_tier" });
  });
  it("advanced iot+data: all sources; admin superset; non-boolean fail closed", () => {
    for (const kind of ["own", "platform"]) {
      const a = decideDataSourceSelect({ entitlements: { iot_connect: true, data_interface: true }, source_kind: kind, sources_used: 99 }) as any;
      expect(a).toMatchObject({ allowed: true, tier: "advanced", quota: null });
    }
    const adm = decideDataSourceSelect({ role: "admin", entitlements: {}, source_kind: "platform", sources_used: 0 }) as any;
    expect(adm).toMatchObject({ allowed: true, tier: "advanced" });
    const fake = decideDataSourceSelect({ entitlements: { iot_connect: "yes" } as never, source_kind: "platform", sources_used: 0 }) as any;
    expect(fake.allowed).toBe(false);
    const badKind = decideDataSourceSelect({ entitlements: { iot_connect: true, data_interface: true }, source_kind: "bus", sources_used: 0 }) as any;
    expect(badKind).toMatchObject({ allowed: false, reason: "invalid_source_kind" });
  });
  it("configured quota retune applies without release", () => {
    const config = { tiers: { free: { data_source_quota: 0 }, entry: { data_source_quota: 3 }, medium: { data_source_quota: 5 }, advanced: { data_source_quota: null } } } as never;
    const e = decideDataSourceSelect({ entitlements: { iot_connect: true }, source_kind: "platform", sources_used: 2, config }) as any;
    expect(e).toMatchObject({ allowed: true, quota: 3, remaining_after: 0 });
    const m = decideDataSourceSelect({ entitlements: { iot_connect: true, storage_expanded: true }, source_kind: "own", sources_used: 5, config }) as any;
    expect(m).toMatchObject({ allowed: false, reason: "source_quota_exhausted", quota: 5 });
  });
});

function fakeEnv(grants: string[], selected: { source_id: string; source_kind: string }[]) {
  const inserted: unknown[][] = [];
  const db = {
    prepare(sql: string) {
      return {
        async first() { return null; },
        bind(...args: unknown[]) {
          return {
            async all() {
              if (args.includes("data_source_selected")) {
                return { results: selected.map((s) => ({ payload: JSON.stringify(s), created_at: Date.now() - 1000 })) };
              }
              if (sql.includes("membership_entitlement_set")) {
                return { results: grants.map((f) => ({
                  id: `e-${f}`, actor_id: "admin", target_user_id: args[0],
                  workspace_id: "", event: "membership_entitlement_set",
                  payload: JSON.stringify({ feature: f, action: "grant" }),
                  created_at: 1,
                })) };
              }
              return { results: [] };
            },
            async first() { return null; },
            async run() { inserted.push(args); return { meta: { changes: 1 } }; },
          };
        },
      };
    },
  };
  return { env: { DB: db } as never, inserted };
}
const ctx = (role = "member") => ({ session: { userId: "usr-1", role } });

describe("select_data_source backend wiring", () => {
  it("entry selects first platform source, ledger written", async () => {
    const { env, inserted } = fakeEnv(["iot_connect"], []);
    const b = buildCockpitBackendsBatch10(env) as any;
    const r = await b["membership-switch"].select_data_source("usgs", "platform", ctx());
    expect(r).toMatchObject({ ok: true, tier: "entry", source_quota: 1, sources_used: 1, price: null });
    expect(inserted.length).toBe(1);
  });
  it("entry at quota / free / medium-platform refused no write; reselect idempotent", async () => {
    const full = fakeEnv(["iot_connect"], [{ source_id: "usgs", source_kind: "platform" }]);
    const b1 = buildCockpitBackendsBatch10(full.env) as any;
    const r1 = await b1["membership-switch"].select_data_source("eia", "platform", ctx());
    expect(r1).toMatchObject({ ok: false, reason: "source_quota_exhausted", source_quota: 1, sources_used: 1 });
    expect(full.inserted.length).toBe(0);
    const again = await b1["membership-switch"].select_data_source("usgs", "platform", ctx());
    expect(again).toMatchObject({ ok: true, duplicate: true, sources_used: 1 });
    expect(full.inserted.length).toBe(0);
    const free = fakeEnv([], []);
    const b2 = buildCockpitBackendsBatch10(free.env) as any;
    expect((await b2["membership-switch"].select_data_source("usgs", "platform", ctx())).ok).toBe(false);
    expect(free.inserted.length).toBe(0);
    const med = fakeEnv(["iot_connect", "storage_expanded"], []);
    const b3 = buildCockpitBackendsBatch10(med.env) as any;
    const r3 = await b3["membership-switch"].select_data_source("my-feed", "own", ctx());
    expect(r3).toMatchObject({ ok: true, tier: "medium", source_quota: null });
    const r4 = await b3["membership-switch"].select_data_source("usgs", "platform", ctx());
    expect(r4).toMatchObject({ ok: false, reason: "platform_data_not_in_tier" });
    expect(med.inserted.length).toBe(1);
  });
});
