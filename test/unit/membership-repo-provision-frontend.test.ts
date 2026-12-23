import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client, CommonJS export
import client from "../../public/js/membership-repo-provision.js";

const free = {
  ok: true, action: "create_free_repo", namespace: "customers", repo: "user-usr-m1",
  template: "templates/user-brain-template", fork: "shallow", tier: "free",
  quota_bytes: 4 * 1024 * 1024, repos: [{ repo: "user-usr-m1", quota_bytes: 4 * 1024 * 1024 }],
  repo_count: 1, max_repo_count: 1, per_repo_cap_bytes: 32 * 1024 * 1024,
  logical_quota_bytes: 4 * 1024 * 1024, allocation: "single_repo",
  physical_reserved_bytes: 0, segment_growth: "none",
  upgrade_sku: "storage_expanded", upgrade_available: true,
  real_repo_created: false, state: "pending_creation", awaiting_helmsman_nod: true,
  price: null, purchasable: false,
};

function fetchOf(result: unknown, capture?: (body: any) => void) {
  return async (_url: string, init: any) => {
    capture?.(JSON.parse(init.body));
    return { status: 200, json: async () => ({ ok: true, result }) };
  };
}

describe("membership auto repo provision frontend", () => {
  it("calls repo_provision face and renders pending free repo honestly", async () => {
    let body: any;
    const r = await client.callRepoProvision(fetchOf(free, (b) => (body = b)));
    expect(body).toMatchObject({ column: "membership-switch", method: "repo_provision", args: [] });
    const html = client.renderProvision(r);
    expect(html).toContain("注册自动建免费仓");
    expect(html).toContain("user-usr-m1");
    expect(html).toContain("免费档 · 4 MB");
    expect(html).toContain("待开通");
    expect(html).toContain("升级会员自动扩容 · 价格待定");
    expect(html).not.toContain("已开通</span>");
  });

  it("expanded provisioned and admin render without upgrade hint", () => {
    const expanded = { ...free, action: "already_provisioned", tier: "expanded", quota_bytes: 1024 * 1024 * 1024, logical_quota_bytes: 1024 * 1024 * 1024, allocation: "pooled_on_demand", segment_growth: "on_demand", repos: [{ repo: "user-usr-m1", quota_bytes: 32 * 1024 * 1024 }], repo_count: 1, max_repo_count: 32, upgrade_available: false, state: "provisioned", awaiting_helmsman_nod: false };
    const html = client.renderProvision(client.validateProvision(expanded));
    expect(html).toContain("扩容档 · 1 GB · 按需扩仓");
    expect(html).toContain("已开通");
    expect(html).not.toContain("升级会员自动扩容");
    const admin = { ...expanded, tier: "admin", quota_bytes: null, logical_quota_bytes: null, allocation: "admin_unlimited", segment_growth: "none", max_repo_count: null, repos: [{ repo: "user-usr-m1", quota_bytes: null }], repo_count: 1 };
    expect(client.renderProvision(client.validateProvision(admin))).toContain("管理员 · 不限");
  });

  it("malformed or fake-created payloads refused whole", () => {
    for (const bad of [
      { ...free, price: 100 }, { ...free, purchasable: true },
      { ...free, real_repo_created: true }, { ...free, namespace: "templates" },
      { ...free, repo: "../etc" }, { ...free, tier: "vip" },
      { ...free, state: "provisioned" }, { ...free, upgrade_available: false },
      { ok: false },
    ]) expect(() => client.validateProvision(bad)).toThrow("bad_repo_provision_response");
  });

  it("index wired under storage section", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-membership-repo"');
    expect(html).toContain('src="js/membership-repo-provision.js"');
    expect(html.indexOf('id="cockpit-membership-repo"')).toBeGreaterThan(html.indexOf('id="cockpit-membership-storage"'));
  });
});

describe("repo provision capacity label exact (no rounding)", () => {
  it("fmtBytes matches storage/package exact rule", () => {
    const MB = 1024 * 1024, GB = 1024 * MB;
    expect(client.fmtBytes(1025 * MB)).toBe("1025 MB");
    expect(client.fmtBytes(300 * MB + 12345)).toBe(`${300 * MB + 12345} 字节`);
    expect(client.fmtBytes(1.5 * GB)).toBe("1.5 GB");
    expect(client.fmtBytes(4 * MB)).toBe("4 MB");
    expect(client.fmtBytes(1.5)).toBe("未知");
    expect(client.fmtBytes(null)).toBe("不限");
  });
});
