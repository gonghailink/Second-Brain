import { describe, expect, it } from "vitest";
import { planRootingStickiness, evaluateRootingStickiness } from "../../src/lib/rooting-stickiness-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-rooting-stickiness.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
const GiB = 1024 ** 3;

describe("rooting stickiness metrics, raise only after rooted (price=null)", () => {
  it("plan: aggregate metrics only, never reads content, never auto-raises", () => {
    const r = planRootingStickiness() as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.metrics_aggregate_only).toBe(true);
    expect(r.content_read).toBe(false);
    expect(r.auto_raise).toBe(false);
    expect(r.requires_approval).toBe(true);
    expect(r.rooted_threshold).toBe(70);
    expect(r.metrics.map((m: any) => m.key)).toEqual([
      "tenure_days", "storage_ratio", "groups", "iot_devices", "data_sources", "active_days_30",
    ]);
    expect(r.metrics.reduce((s: number, m: any) => s + m.weight, 0)).toBe(100);
  });

  it("score stages: new user landing, rooted user inseparable", () => {
    const fresh = evaluateRootingStickiness({
      tenure_days: 2, storage_used_bytes: 1024, quota_bytes: GiB,
      groups: 0, iot_devices: 0, data_sources: 0, active_days_30: 2,
    }) as any;
    expect(fresh.stage).toBe("landing");
    expect(fresh.rooted).toBe(false);
    expect(fresh.raise_eligible_signal).toBe(false);

    const rooted = evaluateRootingStickiness({
      tenure_days: 180, storage_used_bytes: GiB / 2, quota_bytes: GiB,
      groups: 10, iot_devices: 5, data_sources: 5, active_days_30: 25,
    }) as any;
    expect(rooted.score).toBeGreaterThanOrEqual(70);
    expect(rooted.rooted).toBe(true);
    expect(rooted.stage).toBe("inseparable");
    // signal only: raise still approval-gated, never automatic
    expect(rooted.auto_raise).toBe(false);
    expect(rooted.requires_approval).toBe(true);
    expect(rooted.price).toBeNull();
  });

  it("garbage metrics fail closed", () => {
    const base = { tenure_days: 10, storage_used_bytes: 1, quota_bytes: GiB, groups: 1, iot_devices: 1, data_sources: 1, active_days_30: 5 };
    for (const bad of [
      { ...base, tenure_days: -1 },
      { ...base, quota_bytes: 0 },
      { ...base, storage_used_bytes: GiB * 2 },
      { ...base, groups: 1.5 },
      { ...base, active_days_30: 31 },
      { ...base, iot_devices: "3" as never },
      null as never,
    ]) expect(() => evaluateRootingStickiness(bad)).toThrow("bad_rooting_input");
  });

  it("backend face whitelisted, price null", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("rooting_stickiness");
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.rooting_stickiness({ session: member })) as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.content_read).toBe(false);
  });

  it("frontend validates fail-closed and renders stickiness", () => {
    const r = planRootingStickiness() as any;
    const html = client.renderRootingStickiness(r);
    expect(html).toContain("落地生根");
    expect(html).toContain("粘性");
    expect(html).toContain("价格待定");
    for (const bad of [
      { ...r, price: 25 },
      { ...r, purchasable: true },
      { ...r, content_read: true },
      { ...r, auto_raise: true },
      { ...r, metrics: r.metrics.slice(0, 3) },
      null,
    ]) expect(() => client.validateRootingStickiness(bad)).toThrow("bad_rooting_response");
    const page = readFileSync("public/index.html", "utf8");
    expect(page).toContain('id="cockpit-membership-rooting-stickiness"');
    expect(page).toContain('<script src="js/membership-rooting-stickiness.js" defer></script>');
  });
});
