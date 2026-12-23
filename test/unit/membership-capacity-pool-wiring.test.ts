import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import { meterCapacityPool } from "../../src/lib/capacity-pool-core";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-capacity-pool.js";

// capacity_pool: backend+whitelist exist (admin-only unified CF
// pool metering) but no frontend client/section ever showed it.
describe("capacity pool wiring (price=null, not deployed)", () => {
  it("wired: whitelist+backend+mount+section+nav+defer", () => {
    const html = readFileSync("public/index.html", "utf8");
    const backends = readFileSync("src/lib/cockpit-ui-backends-batch10.ts", "utf8");
    expect(UI_WHITELIST["membership-switch"]).toContain("capacity_pool");
    expect(backends).toMatch(/\bcapacity_pool\s*:/);
    const js = readFileSync("public/js/membership-capacity-pool.js", "utf8");
    expect(js).toContain('method: "capacity_pool"');
    expect(js).toContain("DOMContentLoaded");
    expect(js).toContain("cockpit-membership-capacity-pool");
    expect(html).toContain('id="cockpit-membership-capacity-pool"');
    expect(html).toContain('href="#cockpit-membership-capacity-pool-head"');
    expect(html).toContain('src="js/membership-capacity-pool.js" defer');
  });

  it("mount renders pool plan, fail-closed on bad price/admin-only", async () => {
    const plan = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    const el: any = { innerHTML: "" };
    const msg: any = { textContent: "x" };
    const okFetch = async () => ({ ok: true, json: async () => ({ ok: true, result: plan }) });
    await client.mount(el, msg, okFetch);
    expect(el.innerHTML).toContain("统一容量池");
    expect(msg.textContent).toBe("");
    const el2: any = { innerHTML: "" };
    const msg2: any = { textContent: "" };
    const badFetch = async () => ({
      ok: true,
      json: async () => ({ ok: true, result: { ...plan, price: 1999 } }),
    });
    await client.mount(el2, msg2, badFetch);
    expect(el2.innerHTML).toBe("");
    expect(msg2.textContent).toContain("暂不可用");
    const el3: any = { innerHTML: "" };
    const msg3: any = { textContent: "" };
    const adminFetch = async () => ({
      ok: true,
      json: async () => ({ ok: true, result: { ok: false, reason: "admin_only", price: null } }),
    });
    await client.mount(el3, msg3, adminFetch);
    expect(el3.innerHTML).toBe("");
    expect(msg3.textContent).toContain("暂不可用");
  });
});

describe("capacity pool render/validate depth", () => {
  it("renders utilization/state/overage/logical/oversubscription/tiers", () => {
    const plan: any = meterCapacityPool({
      repos: [
        { tier: "free", usedBytes: 4 * 1024 * 1024 },
        { tier: "expanded", usedBytes: 32 * 1024 * 1024 },
        { tier: "admin", usedBytes: 1024 },
      ],
      opsUsedToday: 900,
      logicalQuotas: [4 * 1024 * 1024, 1024 * 1024 * 1024],
    });
    const html = client.renderCapacityPool(plan);
    expect(html).toContain("利用率");
    expect(html).toContain("逻辑承诺");
    expect(html).toContain("超订");
    expect(html).toContain("免费仓 1");
    expect(html).toContain("付费仓 1");
    expect(html).not.toContain("undefined");
    expect(html).not.toContain("NaN");
  });
  it("fail-closed on inconsistent/NaN/missing fields", () => {
    const plan: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    for (const bad of [
      { ...plan, used_bytes: NaN },
      { ...plan, headroom_bytes: 1 },
      { ...plan, repo_count: undefined },
      { ...plan, ops_used_today: -1 },
      { ...plan, state: "ok", overage_bytes: 5 },
      { ...plan, repos_by_tier: { free: 9, expanded: 0, admin: 0 } },
      { ...plan, admission_new_free_repo: "yes" },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity pool depth wiring", () => {
  it("renders per-tier usage and ops/repo headroom; lies fail closed", () => {
    const plan: any = meterCapacityPool({
      repos: [
        { tier: "free", usedBytes: 4 * 1024 * 1024 },
        { tier: "expanded", usedBytes: 32 * 1024 * 1024 },
      ],
      opsUsedToday: 900,
      logicalQuotas: [1024 * 1024 * 1024],
    });
    const html = client.renderCapacityPool(plan);
    expect(html).toContain("分档用量");
    expect(html).toContain("操作余量");
    expect(html).toContain("仓余量");
    expect(html).not.toContain("undefined");
    const zeroByte: any = meterCapacityPool({ repos: [{ tier: "free", usedBytes: 0 }], opsUsedToday: 0 });
    expect(client.validateCapacityPool(zeroByte)).toBe(zeroByte);
    for (const bad of [
      { ...plan, admission_new_free_repo: false },
      { ...plan, oversubscription_ratio: 999 },
      { ...plan, used_bytes_by_tier: { free: 0, expanded: 0, admin: 0 } },
      { ...plan, ops_headroom_today: 999 },
      { ...plan, ops_state: "ok" },
      { ...plan, repo_headroom: 0 },
      { ...plan, logical_vs_pool_ratio: 1 },
      { ...plan, per_user_quota: "physical_reserved" },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity pool tier share wiring", () => {
  it("renders tier share/dominant; share lies fail closed", () => {
    const plan: any = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 4 * 1024 * 1024 },
      { tier: "expanded", usedBytes: 32 * 1024 * 1024 },
    ], opsUsedToday: 0 });
    const html = client.renderCapacityPool(plan);
    expect(html).toContain("分档占比");
    expect(html).toContain("最大用量档");
    expect(html).toContain("付费");
    expect(html).not.toContain("undefined");
    for (const bad of [
      { ...plan, used_share_by_tier: { free: 0.9, expanded: 0.1, admin: 0 } },
      { ...plan, pool_share_by_tier: { free: 0, expanded: 0, admin: 0 } },
      { ...plan, avg_used_bytes_by_tier: { free: 0, expanded: 0, admin: 0 } },
      { ...plan, dominant_tier: "free" },
      { ...plan, dominant_tier: undefined },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});
