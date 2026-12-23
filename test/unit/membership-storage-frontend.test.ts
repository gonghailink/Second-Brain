import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client, CommonJS export
import client from "../../public/js/membership-storage.js";

const free = {
  ok: true, tier: "free", quota_bytes: 4 * 1024 * 1024, used_bytes: 1024 * 1024,
  remaining_bytes: 3 * 1024 * 1024, over_quota: false, usage_ratio: 0.25,
  repo_count: 1, max_repo_count: 1, per_repo_cap_bytes: 32 * 1024 * 1024,
  logical_quota_bytes: 4 * 1024 * 1024, allocation: "single_repo", physical_reserved_bytes: 0,
  upgrade_available: true, upgrade_sku: "storage_expanded", price: null, purchasable: false,
};

function fetchOf(result: unknown, capture?: (body: any) => void) {
  return async (_url: string, init: any) => {
    capture?.(JSON.parse(init.body));
    return { status: 200, json: async () => ({ ok: true, result }) };
  };
}

describe("membership storage capacity frontend", () => {
  it("calls storage_quota face and renders free tier with upgrade hint", async () => {
    let body: any;
    const r = await client.callStorageQuota(fetchOf(free, (b) => (body = b)), 1024 * 1024);
    expect(body).toMatchObject({ column: "membership-switch", method: "storage_quota", args: [1048576] });
    const html = client.renderQuota(r);
    expect(html).toContain("免费档");
    expect(html).toContain("1 MB / 4 MB");
    expect(html).toContain("剩余 3 MB");
    expect(html).toContain("升级会员扩容 · 价格待定");
    expect(html).toContain('aria-valuenow="25"');
  });

  it("expanded and admin tiers render without upgrade hint", () => {
    const expanded = { ...free, tier: "expanded", quota_bytes: 1024 * 1024 * 1024, logical_quota_bytes: 1024 * 1024 * 1024, allocation: "pooled_logical", remaining_bytes: 1023 * 1024 * 1024, usage_ratio: 1 / 1024, repo_count: 1, max_repo_count: 32, upgrade_available: false };
    expect(client.renderQuota(client.validateQuota(expanded))).toContain("扩容档");
    expect(client.renderQuota(expanded)).not.toContain("升级会员扩容");
    const admin = { ...free, tier: "admin", quota_bytes: null, logical_quota_bytes: null, allocation: "admin_unlimited", max_repo_count: null, remaining_bytes: null, usage_ratio: undefined, repo_count: 1, upgrade_available: false };
    expect(client.renderQuota(client.validateQuota(admin))).toContain("不限");
  });

  it("over-quota flags red; malformed payloads refused whole", () => {
    const over = { ...free, used_bytes: 5 * 1024 * 1024, remaining_bytes: 0, over_quota: true, usage_ratio: 1.25 };
    const html = client.renderQuota(client.validateQuota(over));
    expect(html).toContain("已超容量");
    expect(html).toContain('aria-valuenow="100"');
    for (const bad of [
      { ...free, price: 100 }, { ...free, purchasable: true },
      { ...free, tier: "vip" }, { ...free, quota_bytes: 0 },
      { ...free, remaining_bytes: -1 }, { ok: false },
    ]) expect(() => client.validateQuota(bad)).toThrow("bad_storage_quota_response");
  });

  it("junk used_bytes rejected locally with zero requests; index wired", async () => {
    let calls = 0;
    await expect(client.callStorageQuota(async () => { calls++; }, -1)).rejects.toThrow("invalid_used_bytes");
    expect(calls).toBe(0);
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-storage"');
    expect(html).toContain('src="js/membership-storage.js"');
    expect(client.fmtBytes(512)).toBe("512 B");
  });
});
