import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import { DELETION_RETENTION_DAYS, planDeletionLifecycle } from "../../src/lib/deletion-lifecycle-core";

const member = { userId: "usr-m1", role: "member" as const, exp: 1_900_000_000 };
const DAY = 86_400_000;
function fakeEnv() {
  const DB = { prepare() { return {
    bind() { return this; },
    async run() { return { success: true, meta: { changes: 0 } }; },
    async first() { return null; },
    async all() { return { results: [] }; },
  }; } };
  return { DB } as never;
}

describe("deletion lifecycle face (LIUDI073, plan-only, deletes nothing)", () => {
  it("whitelist admits deletion_lifecycle; user delete = 30d recoverable then eligible, no real deletion", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("deletion_lifecycle");
    expect(DELETION_RETENTION_DAYS).toBe(30);
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const t0 = 1_800_000_000_000;
    const r = (await b.deletion_lifecycle("user_delete_account", t0, t0 + DAY, { session: member })) as any;
    expect(r).toMatchObject({
      ok: true, trigger: "user_delete_account", state: "retention_recoverable",
      retention_days: 30, delete_after: t0 + 30 * DAY, recoverable: true,
      immediate_delete: false, data_deleted: false, real_deletion_performed: false,
      audit_required: true, price: null,
    });
    const late = planDeletionLifecycle({ trigger: "user_delete_account", requestedAt: t0, now: t0 + 31 * DAY }) as any;
    expect(late).toMatchObject({ state: "eligible_for_deletion", recoverable: false, data_deleted: false, real_deletion_performed: false });
  });
  it("refund / entitlement expiry downgrade readonly+export, never immediate delete", async () => {
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    for (const trigger of ["refund", "entitlement_expired"]) {
      const r = (await b.deletion_lifecycle(trigger, { session: member })) as any;
      expect(r).toMatchObject({
        ok: true, trigger, state: "downgrade_readonly_export", readonly: true,
        export_available: true, delete_after: null, immediate_delete: false,
        data_deleted: false, real_deletion_performed: false, price: null,
      });
    }
  });
  it("garbage trigger / bad timestamps fail closed, nothing deleted", async () => {
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    for (const args of [["wipe_everything"], ["user_delete_account", -1], ["user_delete_account", "now"], ["user_delete_account", 1_800_000_000_000, Number.NaN]]) {
      const r = (await b.deletion_lifecycle(...args, { session: member })) as any;
      expect(r.ok).toBe(false);
      expect(r.data_deleted ?? false).toBe(false);
    }
    expect(planDeletionLifecycle({ trigger: "delete" })).toMatchObject({ ok: false });
  });
});
