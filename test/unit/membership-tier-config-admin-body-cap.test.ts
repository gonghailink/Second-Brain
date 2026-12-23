import { describe, expect, it } from "vitest";
import {
  handleTierConfigAdminRoute,
  TIER_CONFIG_ADMIN_PATH,
} from "../../src/lib/membership-tier-config-admin-core";
import { defaultTierConfig } from "../../src/lib/membership-tier-config-core";

const admin = { userId: "owner", role: "admin" as const, exp: 9999999999 };

function harness() {
  let stored: any = defaultTierConfig();
  const saves: any[] = [];
  const deps = {
    loadConfig: async () => stored,
    saveConfig: async (c: any) => { saves.push(c); stored = c; },
    now: () => "2026-12-23T16:45:00+08:00",
  };
  return { deps, saves };
}
const post = (body: string) =>
  new Request(`https://mother.example${TIER_CONFIG_ADMIN_PATH}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });

describe("tier-config admin body cap is a byte cap on the stream", () => {
  it("multibyte body over 16384 bytes refused 413 even under 16384 chars", async () => {
    const h = harness();
    // 6000 Chinese chars = 18000 UTF-8 bytes but only ~6050
    // UTF-16 code units: raw.length used to wave it through.
    const body = JSON.stringify({
      field: "medium:iot_device_quota", value: 8, reason: "扩".repeat(6000),
    });
    expect(body.length).toBeLessThan(16384);
    const r = await handleTierConfigAdminRoute(post(body), admin, h.deps);
    expect(r.status).toBe(413);
    const b: any = await r.json();
    expect(b.reason).toBe("body_too_large");
    expect(b.reason_zh).toBeTruthy();
    expect(h.saves).toHaveLength(0);
  });

  it("oversized ASCII body refused 413, nothing saved", async () => {
    const h = harness();
    const body = JSON.stringify({
      field: "medium:iot_device_quota", value: 8, reason: "x".repeat(20000),
    });
    const r = await handleTierConfigAdminRoute(post(body), admin, h.deps);
    expect(r.status).toBe(413);
    expect(h.saves).toHaveLength(0);
  });

  it("normal Chinese body still applies, price=null sellable=0", async () => {
    const h = harness();
    const body = JSON.stringify({
      field: "medium:iot_device_quota", value: 8, reason: "生态扩容",
    });
    const r = await handleTierConfigAdminRoute(post(body), admin, h.deps);
    expect(r.status).toBe(200);
    const b: any = await r.json();
    expect(b.config.tiers.medium.iot_device_quota).toBe(8);
    expect(b.price).toBeNull();
    expect(b.sellable).toBe(0);
    expect(h.saves).toHaveLength(1);
  });
});
