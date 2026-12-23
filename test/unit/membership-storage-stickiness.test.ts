import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client, CommonJS export
import client from "../../public/js/membership-storage-stickiness.js";

const GiB = 1024 * 1024 * 1024;
const MiB = 1024 * 1024;
const member = { userId: "usr-m1", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a1", role: "admin" as const, exp: 1_900_000_000 };
function fakeEnv(ent: Record<string, unknown>[] = []) {
  const DB = { prepare(sql: string) { const c = { binds: [] as unknown[] }; return {
    bind(...b: unknown[]) { c.binds = b; return this; },
    async run() { return { success: true, meta: { changes: 0 } }; },
    async first() { return null; },
    async all() { return { results: sql.includes("admin_events") ? ent.map((payload, i) => ({ id: `ev-${i}`, actor_id: "usr-a1", target_user_id: c.binds[0], workspace_id: "ws", event: "membership_entitlement_set", payload: JSON.stringify(payload), created_at: Date.now() - i })) : [] }; },
  }; } };
  return { DB } as never;
}
const paid = () => fakeEnv([{ feature: "storage_expanded", action: "grant", expires_at: null }]);

describe("paid 1G use-freely stickiness face (掌舵人 2026-12-23)", () => {
  it("whitelist admits storage_stickiness", () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("storage_stickiness");
  });

  it("paid: 1G unrestricted within quota, no throttling, milestone + remaining articles", async () => {
    const b = buildCockpitBackendsBatch10(paid())["membership-switch"]!;
    const r = (await b.storage_stickiness(40 * MiB, 5000, { session: member })) as any;
    expect(r).toMatchObject({
      ok: true, tier: "expanded", quota_bytes: GiB, used_bytes: 40 * MiB,
      remaining_bytes: GiB - 40 * MiB, item_count: 5000,
      use_freely: true, throttling: false, warning_threshold_ratio: 0.9,
      stage: "growing", over_quota: false,
      on_downgrade: "readonly_export", data_deleted_on_downgrade: false,
      price: null, purchasable: false,
    });
    expect(r.estimated_remaining_articles).toBeGreaterThan(100000);
    expect(r.headline_zh).toContain("1G随便用");
    const html = client.renderStickiness(client.validateStickiness(r));
    expect(html).toContain("1G随便用");
    expect(html).toContain("不限速");
    expect(html).toContain("5000");
  });

  it("free: not use-freely, upgrade hint; near-full paid warns only at 90%", async () => {
    const free = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const rf = (await free.storage_stickiness(3 * MiB, 100, { session: member })) as any;
    expect(rf).toMatchObject({ tier: "free", use_freely: false, quota_bytes: 4 * MiB, price: null });
    const b = buildCockpitBackendsBatch10(paid())["membership-switch"]!;
    const near = (await b.storage_stickiness(Math.floor(GiB * 0.95), 90000, { session: member })) as any;
    expect(near).toMatchObject({ stage: "near_full", use_freely: true, throttling: false });
    const over = (await b.storage_stickiness(GiB + 1, 1, { session: member })) as any;
    expect(over).toMatchObject({ stage: "over_quota", over_quota: true, remaining_bytes: 0 });
  });

  it("admin unlimited; junk usage refused; bad payload fail-closed", async () => {
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.storage_stickiness(123, 7, { session: admin })) as any;
    expect(r).toMatchObject({ tier: "admin", quota_bytes: null, use_freely: true, price: null });
    for (const junk of [[-1, 0], [Number.NaN, 0], [0, -1], ["x", 0], [0, 1.5e12]])
      expect(await b.storage_stickiness(junk[0], junk[1], { session: member }))
        .toMatchObject({ ok: false, price: null });
    const good = (await buildCockpitBackendsBatch10(paid())["membership-switch"]!
      .storage_stickiness(0, 0, { session: member })) as any;
    for (const bad of [
      { ...good, price: 9 }, { ...good, purchasable: true },
      { ...good, throttling: true }, { ...good, quota_bytes: 50 * MiB },
      { ...good, data_deleted_on_downgrade: true },
      { ...good, remaining_bytes: GiB + 1 },
    ]) expect(() => client.validateStickiness(bad)).toThrow("bad_storage_stickiness_response");
  });

  it("homepage mounts stickiness section + script once", () => {
    const page = readFileSync("public/index.html", "utf8");
    expect(page).toContain('id="cockpit-membership-storage-stickiness"');
    expect(page).toContain('<script src="js/membership-storage-stickiness.js" defer></script>');
  });
});
