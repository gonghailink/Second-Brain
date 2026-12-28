import { describe, expect, it } from "vitest";
import { decideIotDeviceConnect } from "../../src/lib/iot-device-connect-gate-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";

describe("iot device connect gate by tier", () => {
  it("free: quota 0 refused", () => {
    const r = decideIotDeviceConnect({ entitlements: {}, devices_used: 0 }) as any;
    expect(r).toMatchObject({ allowed: false, reason: "device_quota_zero", tier: "free", quota: 0 });
  });
  it("entry iot: 2 devices, third refused", () => {
    const ok = decideIotDeviceConnect({ entitlements: { iot_connect: true }, devices_used: 1 }) as any;
    expect(ok).toMatchObject({ allowed: true, tier: "entry", quota: 2, remaining_after: 0 });
    const full = decideIotDeviceConnect({ entitlements: { iot_connect: true }, devices_used: 2 }) as any;
    expect(full).toMatchObject({ allowed: false, reason: "device_quota_exhausted", quota: 2 });
  });
  it("medium iot+storage: 5; advanced iot+data: 100; non-boolean fail closed", () => {
    const m = decideIotDeviceConnect({ entitlements: { iot_connect: true, storage_expanded: true }, devices_used: 4 }) as any;
    expect(m).toMatchObject({ allowed: true, tier: "medium", quota: 5 });
    const a = decideIotDeviceConnect({ entitlements: { iot_connect: true, data_interface: true }, devices_used: 99 }) as any;
    expect(a).toMatchObject({ allowed: true, tier: "advanced", quota: 100 });
    const fake = decideIotDeviceConnect({ entitlements: { iot_connect: "yes" } as never, devices_used: 0 }) as any;
    expect(fake.allowed).toBe(false);
  });
  it("configured quota retune applies without release", () => {
    const config = { tiers: { free: { iot_device_quota: 0 }, entry: { iot_device_quota: 2 }, medium: { iot_device_quota: 8 }, advanced: { iot_device_quota: 100 } } } as never;
    const r = decideIotDeviceConnect({ entitlements: { iot_connect: true, storage_expanded: true }, devices_used: 7, config }) as any;
    expect(r).toMatchObject({ allowed: true, quota: 8, remaining_after: 0 });
  });
});

function fakeEnv(grants: string[], devices: string[]) {
  const inserted: unknown[][] = [];
  const db = {
    prepare(sql: string) {
      return {
        async first() { return null; },
        bind(...args: unknown[]) {
          return {
            async all() {
              if (args.includes("iot_device_connected")) {
                return { results: devices.map((d) => ({ payload: JSON.stringify({ device_id: d }), created_at: Date.now() - 1000 })) };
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

describe("connect_device backend wiring", () => {
  it("entry connects second device, ledger written", async () => {
    const { env, inserted } = fakeEnv(["iot_connect"], ["dev-1"]);
    const b = buildCockpitBackendsBatch10(env) as any;
    const r = await b["membership-switch"].connect_device("dev-2", ctx());
    expect(r).toMatchObject({ ok: true, tier: "entry", device_quota: 2, devices_used: 2, price: null });
    expect(inserted.length).toBe(1);
  });
  it("entry at quota and free refused, no ledger write; reconnect idempotent", async () => {
    const full = fakeEnv(["iot_connect"], ["dev-1", "dev-2"]);
    const b1 = buildCockpitBackendsBatch10(full.env) as any;
    const r1 = await b1["membership-switch"].connect_device("dev-3", ctx());
    expect(r1).toMatchObject({ ok: false, reason: "device_quota_exhausted", device_quota: 2, devices_used: 2 });
    expect(full.inserted.length).toBe(0);
    const again = await b1["membership-switch"].connect_device("dev-1", ctx());
    expect(again).toMatchObject({ ok: true, duplicate: true, devices_used: 2 });
    expect(full.inserted.length).toBe(0);
    const free = fakeEnv([], []);
    const b2 = buildCockpitBackendsBatch10(free.env) as any;
    const r2 = await b2["membership-switch"].connect_device("dev-1", ctx());
    expect(r2.ok).toBe(false);
    expect(free.inserted.length).toBe(0);
  });
});
