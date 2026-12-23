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

describe("capacity pool share render completion", () => {
  it("renders pool share, per-repo avg and dominant share; empty tier avg honest", () => {
    const plan: any = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 4 * 1024 * 1024 },
      { tier: "free", usedBytes: 2 * 1024 * 1024 },
      { tier: "expanded", usedBytes: 32 * 1024 * 1024 },
    ], opsUsedToday: 0 });
    const html = client.renderCapacityPool(plan);
    // pool_share_by_tier / avg_used_bytes_by_tier were validated
    // but never rendered — invisible metering is no metering.
    expect(html).toContain("分档占池");
    expect(html).toContain("33.6%"); // expanded 32MiB / 100MB pool
    expect(html).toContain("分档仓均");
    expect(html).toContain("3.1MB"); // free avg 3MiB
    expect(html).toContain("管理员 无仓");
    expect(html).toMatch(/最大用量档<\/span><span>付费（占已用 84\.2% · 占免费池 33\.6% · 领先第二名免费 27\.3MB · 领先幅度占已用 68\.4% · 其余档（免费 6\.3MB 占已用 15\.8% 占其余档 100.0% 占免费池 6.3% · 管理员 0\.0MB 占已用 0\.0% 占其余档 0.0% 占免费池 0.0%）合计 6\.3MB · 占已用 15\.8% · 占免费池 6.3% · 对余档差占已用 68\.4% · 已超过其余档合计）/);
    expect(html).not.toContain("undefined");
    expect(html).not.toContain("NaN");
    const empty: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    const emptyHtml = client.renderCapacityPool(empty);
    expect(emptyHtml).toContain("暂无用量");
    expect(emptyHtml).not.toContain("NaN");
  });
});

describe("capacity pool bar/blockers/largest render", () => {
  it("renders visual bar, admission blocker reasons, largest repo vs cap", () => {
    const plan: any = meterCapacityPool({ repos: [
      { tier: "expanded", usedBytes: 32 * 1024 * 1024 },
      { tier: "expanded", usedBytes: 32 * 1024 * 1024 },
      { tier: "expanded", usedBytes: 32 * 1024 * 1024 },
    ], opsUsedToday: 1000 });
    expect(plan.admission_new_free_repo).toBe(false);
    expect(plan.admission_blockers).toEqual(expect.arrayContaining(["headroom_below_free_quota", "ops_exhausted"]));
    expect(plan.largest_repo_bytes).toBe(32 * 1024 * 1024);
    expect(plan.repos_at_cap).toBe(3);
    expect(plan.pool_repo_cap_bytes).toBe(32 * 1024 * 1024);
    const html = client.renderCapacityPool(plan);
    expect(html).toContain('role="progressbar"');
    expect(html).toContain("排队原因");
    expect(html).toContain("剩余空间不足免费额度");
    expect(html).toContain("今日操作已耗尽");
    expect(html).toContain("最大单仓");
    expect(html).toContain("已达单仓上限 3 个");
    expect(html).not.toContain("undefined");
    const ok: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    expect(ok.admission_blockers).toEqual([]);
    expect(ok.largest_repo_bytes).toBe(0);
    expect(client.renderCapacityPool(ok)).toContain("可建");
    for (const bad of [
      { ...plan, admission_blockers: [] },
      { ...plan, admission_blockers: ["ops_exhausted"] },
      { ...plan, largest_repo_bytes: 1 },
      { ...plan, repos_at_cap: 0 },
      { ...plan, pool_repo_cap_bytes: 1 },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity bar visible stacked + ops/repo bars", () => {
  it("css gives bar height/fill colors (was invisible: no css)", () => {
    const css = readFileSync("public/css/main.css", "utf8");
    expect(css).toMatch(/\.capacity-bar\{[^}]*height:/);
    expect(css).toContain(".capacity-bar-seg-free");
    expect(css).toContain(".capacity-bar-over_free_pool");
    expect(css).toContain(".capacity-mini-bar");
  });
  it("stacked tier segments + ops/repo mini bars with aria", () => {
    const plan: any = meterCapacityPool({
      repos: [
        { tier: "free", usedBytes: 10 * 1024 * 1024 },
        { tier: "expanded", usedBytes: 30 * 1024 * 1024 },
      ],
      opsUsedToday: 800,
    });
    const html = client.renderCapacityPool(plan);
    expect(html).toContain("capacity-bar-seg-free");
    expect(html).toContain("capacity-bar-seg-expanded");
    expect(html).toContain('aria-label="今日操作利用率"');
    expect(html).toContain('aria-valuenow="80.0"');
    expect(html).toContain('aria-label="仓数量利用率"');
    expect(html).toContain('aria-valuenow="0.2"');
  });
  it("over-pool segments scaled to sum 100", () => {
    const plan: any = meterCapacityPool({
      repos: [
        { tier: "free", usedBytes: 30 * 1024 * 1024 },
        { tier: "free", usedBytes: 30 * 1024 * 1024 },
        { tier: "expanded", usedBytes: 30 * 1024 * 1024 },
        { tier: "expanded", usedBytes: 30 * 1024 * 1024 },
      ],
      opsUsedToday: 0,
    });
    const html = client.renderCapacityPool(plan);
    const widths = [...html.matchAll(/capacity-bar-seg-\w+" style="width:([\d.]+)%"/g)].map((m) => Number(m[1]));
    expect(widths.length).toBe(3);
    expect(widths.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 0);
  });
});

describe("capacity bar legend/aria/forced-colors style", () => {
  it("legend maps seg colors to tiers with pool share, seg title, aria-valuetext zh", () => {
    const plan: any = meterCapacityPool({
      repos: [
        { tier: "free", usedBytes: 10 * 1024 * 1024 },
        { tier: "expanded", usedBytes: 30 * 1024 * 1024 },
        { tier: "admin", usedBytes: 1024 },
      ],
      opsUsedToday: 800,
    });
    const html = client.renderCapacityPool(plan);
    expect(html).toContain("capacity-legend");
    expect(html).toContain("capacity-legend-swatch capacity-bar-seg-free");
    expect(html).toContain("capacity-legend-swatch capacity-bar-seg-expanded");
    expect(html).toContain("capacity-legend-swatch capacity-bar-seg-admin");
    expect(html).toMatch(/免费占池 [\d.]+%/);
    expect(html).toMatch(/付费占池 [\d.]+%/);
    expect(html).toMatch(/title="管理员占池 [\d.]+%"/);
    expect(html).toMatch(/aria-valuetext="[\d.]+% · (正常|接近上限|已超免费池·需付费覆盖)"/);
    expect(html).toMatch(/aria-label="今日操作利用率"[^>]*aria-valuetext="80\.0% · 接近上限"/);
  });
  it("css legend swatches, mini no-overflow, forced-colors keeps bar visible", () => {
    const css = readFileSync("public/css/main.css", "utf8");
    expect(css).toMatch(/\.capacity-legend\{[^}]*flex-wrap:wrap/);
    expect(css).toMatch(/\.capacity-legend-swatch\{[^}]*width:/);
    expect(css).toMatch(/\.capacity-mini-bar\{[^}]*min-width:0/);
    expect(css).toContain("@media (forced-colors:active)");
    expect(css).toMatch(/forced-colors:active\)\{[\s\S]*?\.capacity-bar-seg[^{]*\{forced-color-adjust:none\}/);
  });
});

describe("capacity pool admission queue guidance", () => {
  it("queue says next step per blocker; admitted has none; lies rejected", () => {
    // Blockers named why, but nothing said what to do next:
    // upgrade/wait-release for space+count, retry after daily
    // ops reset for ops. Guidance must track blockers exactly.
    const ok: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    expect(ok.admission_queue_guidance).toEqual([]);
    expect(client.renderCapacityPool(ok)).toContain("排队下一步");
    const ops: any = meterCapacityPool({ repos: [], opsUsedToday: 1000 });
    expect(ops.admission_queue_guidance).toEqual([
      { blocker: "ops_exhausted", action: "retry_next_day", retry: "ops_daily_reset" },
    ]);
    expect(client.renderCapacityPool(ops)).toContain("明日操作重置后重试");
    const full: any = meterCapacityPool({
      repos: Array.from({ length: 1000 }, () => ({ tier: "expanded", usedBytes: 1024 * 1024 })),
      opsUsedToday: 1000,
    });
    expect(full.admission_queue_guidance).toEqual([
      { blocker: "repo_count_full", action: "upgrade_or_wait", retry: "after_space_release" },
      { blocker: "headroom_below_free_quota", action: "upgrade_or_wait", retry: "after_space_release" },
      { blocker: "ops_exhausted", action: "retry_next_day", retry: "ops_daily_reset" },
    ]);
    const html = client.renderCapacityPool(full);
    expect(html).toContain("升级会员或等空间释放后重试");
    expect(html).not.toContain("undefined");
    for (const bad of [
      { ...ops, admission_queue_guidance: [] },
      { ...ops, admission_queue_guidance: [{ blocker: "ops_exhausted", action: "upgrade_or_wait", retry: "after_space_release" }] },
      { ...ok, admission_queue_guidance: [{ blocker: "ops_exhausted", action: "retry_next_day", retry: "ops_daily_reset" }] },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity legend depth (price=null, not deployed)", () => {
  it("legend carries bytes/repos/dominant/headroom; over-pool explains scaling", () => {
    const plan: any = meterCapacityPool({
      repos: [
        { tier: "free", usedBytes: 4 * 1024 * 1024 },
        { tier: "expanded", usedBytes: 32 * 1024 * 1024 },
        { tier: "expanded", usedBytes: 32 * 1024 * 1024 },
      ],
      opsUsedToday: 0,
    });
    const html = client.renderCapacityPool(plan);
    const legend = html.slice(html.indexOf("capacity-legend"), html.indexOf("capacity-mini"));
    expect(legend).toContain("免费占池");
    expect(legend).toContain("4.2MB");
    expect(legend).toContain("1仓");
    expect(legend).toContain("2仓");
    expect(legend).toContain("最大");
    expect(legend).toContain("剩余");
    expect(legend).toContain("capacity-legend-swatch-headroom");
    const css = readFileSync("public/css/main.css", "utf8");
    expect(css).toContain(".capacity-legend-swatch-headroom");
    expect(css).toContain(".capacity-legend-dominant");
    const over: any = meterCapacityPool({
      repos: Array.from({ length: 5 }, () => ({ tier: "expanded", usedBytes: 32 * 1024 * 1024 })),
      opsUsedToday: 0,
    });
    expect(over.state).toBe("over_free_pool");
    const overHtml = client.renderCapacityPool(over);
    expect(overHtml).toContain("条按比例缩放");
    expect(overHtml).toContain("超额");
    const empty: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    const emptyHtml = client.renderCapacityPool(empty);
    expect(emptyHtml).toContain("剩余");
    expect(emptyHtml).toContain("100.0%");
    const emptyLegend = emptyHtml.slice(emptyHtml.indexOf("capacity-legend"), emptyHtml.indexOf("capacity-mini"));
    expect(emptyLegend).not.toContain("最大");
  });
});

describe("capacity legend tie/overage scale (price=null, not deployed)", () => {
  it("tied dominant labelled 并列最大; overage legend carries pool % and bar scale", () => {
    const tie: any = meterCapacityPool({
      repos: [
        { tier: "free", usedBytes: 4 * 1024 * 1024 },
        { tier: "expanded", usedBytes: 4 * 1024 * 1024 },
      ],
      opsUsedToday: 0,
    });
    const tieHtml = client.renderCapacityPool(tie);
    const tieLegend = tieHtml.slice(tieHtml.indexOf("capacity-legend"), tieHtml.indexOf("capacity-mini"));
    expect(tieLegend).toContain("并列最大");
    const over: any = meterCapacityPool({
      repos: Array.from({ length: 5 }, () => ({ tier: "expanded", usedBytes: 32 * 1024 * 1024 })),
      opsUsedToday: 0,
    });
    const overHtml = client.renderCapacityPool(over);
    const overLegend = overHtml.slice(overHtml.indexOf("capacity-legend"), overHtml.indexOf("capacity-mini"));
    // 160MiB used / 100MB pool: overage 67.8MB = 67.8% of pool, bar scaled to 59.6%
    expect(overLegend).toContain("超额占池 67.8%");
    expect(overLegend).toContain("条按比例缩放至 59.6% 显示");
  });
});

describe("capacity pool admission queue summary", () => {
  it("mixed blockers: all must clear, single fix still queues, shortfalls quantified", () => {
    // Per-blocker guidance alone duplicates upgrade_or_wait and
    // never says every leg must clear: upgrading today with ops
    // exhausted (or retrying tomorrow with no space) still
    // queues, and neither shortfall was quantified.
    const ok: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    expect(ok.admission_queue_summary).toEqual({
      admission_capacity_now: 23, admission_capacity_limiting_legs: ["space"],
      admission_capacity_after_ops_reset: 23,
      admission_capacity_after_ops_reset_limiting_legs: ["space"],
      admission_capacity_gain_after_ops_reset: 0,
      admission_capacity_gain_share_of_tomorrow: 0,
      admission_capacity_gain_growth_vs_now: 0,
      admission_capacity_gain_growth_state: "computed",
      queued: false, blocker_count: 0, actions: [],
      all_blockers_must_clear: false, upgrade_alone_admits: false,
      retry_next_day_alone_admits: false,
      space_shortfall_bytes: 0, repo_slots_to_free: 0,
      clearing_horizon: "none", ops_excess_today: 0, ops_reduction_needed_today: 0,
      blockers_after_ops_reset: [], blockers_after_release_or_upgrade: [],
      admits_after_ops_reset: true, admits_after_release_or_upgrade: true,
      remaining_after_ops_reset: { space_shortfall_bytes: 0, repo_slots_to_free: 0 },
      remaining_after_release_or_upgrade: { ops_excess_today: 0, ops_reduction_needed_today: 0 },
    });
    const ops: any = meterCapacityPool({ repos: [], opsUsedToday: 1000 });
    expect(ops.admission_queue_summary.actions).toEqual(["retry_next_day"]);
    expect(ops.admission_queue_summary.retry_next_day_alone_admits).toBe(true);
    expect(ops.admission_queue_summary.upgrade_alone_admits).toBe(false);
    const full: any = meterCapacityPool({
      repos: Array.from({ length: 1000 }, () => ({ tier: "expanded", usedBytes: 1024 * 1024 })),
      opsUsedToday: 1000,
    });
    const s = full.admission_queue_summary;
    expect(s.queued).toBe(true);
    expect(s.blocker_count).toBe(3);
    expect(s.actions).toEqual(["upgrade_or_wait", "retry_next_day"]); // deduped
    expect(s.all_blockers_must_clear).toBe(true);
    expect(s.upgrade_alone_admits).toBe(false);
    expect(s.retry_next_day_alone_admits).toBe(false);
    expect(s.repo_slots_to_free).toBe(1);
    // used 1000MiB vs pool 100,000,000: shortfall = quota - headroom(raw)
    expect(s.space_shortfall_bytes).toBe(4 * 1024 * 1024 - (100000000 - 1000 * 1024 * 1024));
    const html = client.renderCapacityPool(full);
    expect(html).toContain("须全部解除");
    expect(html).toContain("单做一项仍排队");
    expect(html.match(/升级会员或等空间释放后重试/g)).toHaveLength(1);
    for (const bad of [
      { ...full, admission_queue_summary: { ...s, upgrade_alone_admits: true } },
      { ...full, admission_queue_summary: { ...s, actions: ["upgrade_or_wait", "upgrade_or_wait", "retry_next_day"] } },
      { ...full, admission_queue_summary: { ...s, space_shortfall_bytes: 0 } },
      { ...full, admission_queue_summary: { ...s, repo_slots_to_free: 0 } },
      { ...ok, admission_queue_summary: { ...ok.admission_queue_summary, queued: true } },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity legend tie all tiers (price=null, not deployed)", () => {
  it("every tied tier labelled 并列最大 in legend; 最大用量档 row names all tied tiers", () => {
    const tie: any = meterCapacityPool({
      repos: [
        { tier: "free", usedBytes: 4 * 1024 * 1024 },
        { tier: "expanded", usedBytes: 4 * 1024 * 1024 },
        { tier: "admin", usedBytes: 1024 * 1024 },
      ],
      opsUsedToday: 0,
    });
    expect(tie.dominant_tier).toBe("free");
    const html = client.renderCapacityPool(tie);
    const legend = html.slice(html.indexOf("capacity-legend"), html.indexOf("capacity-mini"));
    // Both tied tiers carry the label, not only the fixed-order winner.
    expect(legend.match(/并列最大/g)).toHaveLength(2);
    expect(legend).toMatch(/免费占池[^<]*并列最大/);
    expect(legend).toMatch(/付费占池[^<]*并列最大/);
    expect(legend).not.toMatch(/管理员占池[^<]*最大/);
    // Row must not crown a single tier on a tie.
    expect(html).toMatch(/最大用量档<\/span><span>免费 · 付费 并列最大（各占已用 44\.4% · 各占免费池 4\.2% · 并列最大合计占免费池 8\.4% · 合计占已用 88\.9% · 并列外其余档（管理员 1\.0MB 占已用 11\.1% 占并列外 100\.0% 占免费池 1\.0%）合计 1\.0MB · 占已用 11\.1% · 占免费池 1\.0% · 合计对并列外差 7\.3MB · 占已用 77\.8% · 占免费池 7\.3% · 占并列外 700\.0% · 占并列合计 87\.5% · 已超过并列外合计 · 其余档（付费 4\.2MB 占已用 44\.4% 占其余档 80.0% 占免费池 4.2% · 管理员 1\.0MB 占已用 11\.1% 占其余档 20.0% 占免费池 1.0%）合计 5\.2MB · 占已用 55\.6% · 占免费池 5.2% · 对余档差占已用 -11\.1% · 未超过其余档合计）/);
    // Three-way tie: all three labelled, row names all three.
    const tie3: any = meterCapacityPool({
      repos: [
        { tier: "free", usedBytes: 2 * 1024 * 1024 },
        { tier: "expanded", usedBytes: 2 * 1024 * 1024 },
        { tier: "admin", usedBytes: 2 * 1024 * 1024 },
      ],
      opsUsedToday: 0,
    });
    const html3 = client.renderCapacityPool(tie3);
    const legend3 = html3.slice(html3.indexOf("capacity-legend"), html3.indexOf("capacity-mini"));
    expect(legend3.match(/并列最大/g)).toHaveLength(3);
    expect(html3).toMatch(/最大用量档<\/span><span>免费 · 付费 · 管理员 并列最大（各占已用 33\.3% · 各占免费池 2\.1% · 并列最大合计占免费池 6\.3% · 合计占已用 100\.0% · 并列外其余档（无）合计 0\.0MB · 占已用 0\.0% · 占免费池 0\.0% · 合计对并列外差 6\.3MB · 占已用 100\.0% · 占免费池 6\.3% · 占并列外 — · 占并列合计 100.0% · 已超过并列外合计 · 其余档（付费 2\.1MB 占已用 33\.3% 占其余档 50.0% 占免费池 2.1% · 管理员 2\.1MB 占已用 33\.3% 占其余档 50.0% 占免费池 2.1%）合计 4\.2MB · 占已用 66\.7% · 占免费池 4.2% · 对余档差占已用 -33\.3% · 未超过其余档合计）/);
    // No tie: single 最大 stays single, row unchanged.
    const solo: any = meterCapacityPool({
      repos: [
        { tier: "free", usedBytes: 1024 * 1024 },
        { tier: "expanded", usedBytes: 8 * 1024 * 1024 },
      ],
      opsUsedToday: 0,
    });
    const soloHtml = client.renderCapacityPool(solo);
    const soloLegend = soloHtml.slice(soloHtml.indexOf("capacity-legend"), soloHtml.indexOf("capacity-mini"));
    expect(soloLegend).not.toContain("并列最大");
    expect(soloLegend.match(/· 最大/g)).toHaveLength(1);
    expect(soloHtml).toMatch(/最大用量档<\/span><span>付费（占已用 88\.9% · 占免费池 8\.4% · 领先第二名免费 7\.3MB · 领先幅度占已用 77\.8% · 其余档（免费 1\.0MB 占已用 11\.1% 占其余档 100.0% 占免费池 1.0% · 管理员 0\.0MB 占已用 0\.0% 占其余档 0.0% 占免费池 0.0%）合计 1\.0MB · 占已用 11\.1% · 占免费池 1.0% · 对余档差占已用 77\.8% · 已超过其余档合计）/);
    // Empty pool: zero-byte three-way "tie" must not label 最大.
    const emptyHtml = client.renderCapacityPool(meterCapacityPool({ repos: [], opsUsedToday: 0 }));
    expect(emptyHtml).toMatch(/最大用量档<\/span><span>暂无用量/);
    const emptyLegend = emptyHtml.slice(emptyHtml.indexOf("capacity-legend"), emptyHtml.indexOf("capacity-mini"));
    expect(emptyLegend).not.toContain("最大");
  });
});

describe("capacity queue clearing horizon (price=null, not deployed)", () => {
  it("horizon separates next-day reset from release/upgrade; ops excess quantified", () => {
    // Queue verdict said actions but not the time horizon: ops
    // leg only clears at tomorrow's reset, space/count legs
    // clear on release/upgrade, both together means tomorrow's
    // retry still queues. Ops over-budget was unquantified.
    const ok: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    expect(ok.admission_queue_summary.clearing_horizon).toBe("none");
    expect(ok.admission_queue_summary.ops_excess_today).toBe(0);
    const ops: any = meterCapacityPool({ repos: [], opsUsedToday: 1250 });
    expect(ops.admission_queue_summary.clearing_horizon).toBe("next_day_reset");
    expect(ops.admission_queue_summary.ops_excess_today).toBe(250);
    expect(client.renderCapacityPool(ops)).toContain("排队时限");
    expect(client.renderCapacityPool(ops)).toContain("明日重置后可重试");
    const space: any = meterCapacityPool({
      repos: Array.from({ length: 3 }, () => ({ tier: "expanded", usedBytes: 32 * 1024 * 1024 })),
      opsUsedToday: 0,
    });
    expect(space.admission_queue_summary.clearing_horizon).toBe("release_or_upgrade");
    const both: any = meterCapacityPool({
      repos: Array.from({ length: 3 }, () => ({ tier: "expanded", usedBytes: 32 * 1024 * 1024 })),
      opsUsedToday: 1000,
    });
    expect(both.admission_queue_summary.clearing_horizon).toBe("next_day_and_release");
    expect(client.renderCapacityPool(both)).toContain("明日重试仍排队");
    for (const bad of [
      { ...both, admission_queue_summary: { ...both.admission_queue_summary, clearing_horizon: "next_day_reset" } },
      { ...ops, admission_queue_summary: { ...ops.admission_queue_summary, ops_excess_today: 0 } },
      { ...ok, admission_queue_summary: { ...ok.admission_queue_summary, clearing_horizon: "next_day_reset" } },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity legend tie backend truth (price=null, not deployed)", () => {
  it("frontend rejects dominant_tiers/tie lies fail-closed", () => {
    const tie: any = meterCapacityPool({
      repos: [
        { tier: "free", usedBytes: 4 * 1024 * 1024 },
        { tier: "expanded", usedBytes: 4 * 1024 * 1024 },
        { tier: "admin", usedBytes: 1024 * 1024 },
      ],
      opsUsedToday: 0,
    });
    expect(tie.dominant_tiers).toEqual(["free", "expanded"]);
    expect(client.validateCapacityPool(tie)).toBe(tie);
    for (const bad of [
      { ...tie, dominant_tiers: ["expanded"] },
      { ...tie, dominant_tiers: ["expanded", "free"] },
      { ...tie, dominant_tiers: ["free", "expanded", "admin"] },
      { ...tie, dominant_tiers: undefined },
      { ...tie, dominant_tie: false },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
    const empty: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    expect(empty.dominant_tiers).toEqual([]);
    for (const bad of [
      { ...empty, dominant_tiers: ["free", "expanded", "admin"] },
      { ...empty, dominant_tie: true },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity queue horizon remaining legs (price=null, not deployed)", () => {
  it("names legs remaining after reset / after release; count leg not called space", () => {
    // Horizon said "next_day_and_release" and the row always
    // blamed 空间释放 — even when the surviving leg is repo
    // count only, and never named which legs survive tomorrow's
    // reset or an upgrade/release. User could retry tomorrow
    // (or upgrade) without knowing what still queues them.
    const countOps: any = meterCapacityPool({
      repos: Array.from({ length: 1000 }, () => ({ tier: "free", usedBytes: 0 })),
      opsUsedToday: 1000,
    });
    expect(countOps.admission_blockers).toEqual(["repo_count_full", "ops_exhausted"]);
    expect(countOps.admission_queue_summary.blockers_after_ops_reset)
      .toEqual(["repo_count_full"]);
    expect(countOps.admission_queue_summary.blockers_after_release_or_upgrade)
      .toEqual(["ops_exhausted"]);
    const html = client.renderCapacityPool(countOps);
    expect(html).toContain("明日重置后仍剩：仓数量已满");
    expect(html).not.toContain("须等明日重置且空间释放");
    const spaceOnly: any = meterCapacityPool({
      repos: Array.from({ length: 3 }, () => ({ tier: "expanded", usedBytes: 32 * 1024 * 1024 })),
      opsUsedToday: 0,
    });
    expect(spaceOnly.admission_queue_summary.blockers_after_ops_reset)
      .toEqual(["headroom_below_free_quota"]);
    expect(spaceOnly.admission_queue_summary.blockers_after_release_or_upgrade).toEqual([]);
    expect(client.renderCapacityPool(spaceOnly)).toContain("等剩余空间释放或升级后可重试");
    const ok: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    expect(ok.admission_queue_summary.blockers_after_ops_reset).toEqual([]);
    expect(ok.admission_queue_summary.blockers_after_release_or_upgrade).toEqual([]);
    for (const bad of [
      { ...countOps, admission_queue_summary: { ...countOps.admission_queue_summary, blockers_after_ops_reset: [] } },
      { ...countOps, admission_queue_summary: { ...countOps.admission_queue_summary, blockers_after_release_or_upgrade: [] } },
      { ...ok, admission_queue_summary: { ...ok.admission_queue_summary, blockers_after_ops_reset: ["ops_exhausted"] } },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity dominant margin frontend pin (price=null, not deployed)", () => {
  it("rejects used/margin lies; solo row shows margin over runner-up", () => {
    const solo: any = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 1024 * 1024 },
      { tier: "expanded", usedBytes: 8 * 1024 * 1024 },
      { tier: "admin", usedBytes: 3 * 1024 * 1024 },
    ], opsUsedToday: 0 });
    expect(client.validateCapacityPool(solo)).toBe(solo);
    for (const bad of [
      { ...solo, dominant_used_bytes: 7 * 1024 * 1024 },
      { ...solo, dominant_margin_bytes: 0 },
      { ...solo, dominant_margin_bytes: undefined },
      { ...solo, dominant_tier: "free" },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
    expect(client.renderCapacityPool(solo)).toMatch(/领先第二名管理员 5.2MB/);
    const empty: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    for (const bad of [
      { ...empty, dominant_used_bytes: 0 },
      { ...empty, dominant_margin_bytes: 0 },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity queue remaining legs quantified (price=null, not deployed)", () => {
  it("each clearing path says admits-or-not and quantified remaining shortfall", () => {
    const ok: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    expect(ok.admission_queue_summary.admits_after_ops_reset).toBe(true);
    expect(ok.admission_queue_summary.admits_after_release_or_upgrade).toBe(true);
    expect(ok.admission_queue_summary.remaining_after_ops_reset)
      .toEqual({ space_shortfall_bytes: 0, repo_slots_to_free: 0 });
    expect(ok.admission_queue_summary.remaining_after_release_or_upgrade)
      .toEqual({ ops_excess_today: 0, ops_reduction_needed_today: 0 });
    const ops: any = meterCapacityPool({ repos: [], opsUsedToday: 1005 });
    expect(ops.admission_queue_summary.admits_after_ops_reset).toBe(true);
    expect(ops.admission_queue_summary.admits_after_release_or_upgrade).toBe(false);
    expect(ops.admission_queue_summary.remaining_after_release_or_upgrade)
      .toEqual({ ops_excess_today: 5, ops_reduction_needed_today: 6 });
    const full: any = meterCapacityPool({
      repos: Array.from({ length: 1000 }, () => ({ tier: "expanded", usedBytes: 1024 * 1024 })),
      opsUsedToday: 1000,
    });
    const s = full.admission_queue_summary;
    expect(s.admits_after_ops_reset).toBe(false);
    expect(s.admits_after_release_or_upgrade).toBe(false);
    expect(s.remaining_after_ops_reset).toEqual({
      space_shortfall_bytes: s.space_shortfall_bytes, repo_slots_to_free: 1 });
    const html = client.renderCapacityPool(full);
    expect(html).toContain("剩余腿");
    expect(html).toContain("明日重置后仍排队");
    expect(html).toContain("释放或升级后仍排队");
    for (const bad of [
      { ...full, admission_queue_summary: { ...s, admits_after_ops_reset: true } },
      { ...full, admission_queue_summary: { ...s, admits_after_release_or_upgrade: true } },
      { ...full, admission_queue_summary: { ...s, remaining_after_ops_reset: { space_shortfall_bytes: 0, repo_slots_to_free: 0 } } },
      { ...ops, admission_queue_summary: { ...ops.admission_queue_summary, remaining_after_release_or_upgrade: { ops_excess_today: 0 } } },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity queue ops reduction needed (price=null, not deployed)", () => {
  it("ops exactly at budget quantifies reduction needed, never 超预算0次", () => {
    // ops_excess_today is 0 at exactly 1000 yet the ops leg still
    // blocks: remaining quantification said 超预算 0 次 while queued.
    const exact: any = meterCapacityPool({ repos: [], opsUsedToday: 1000 });
    expect(exact.admission_queue_summary.ops_excess_today).toBe(0);
    expect(exact.admission_queue_summary.ops_reduction_needed_today).toBe(1);
    expect(exact.admission_queue_summary.remaining_after_release_or_upgrade)
      .toEqual({ ops_excess_today: 0, ops_reduction_needed_today: 1 });
    const html = client.renderCapacityPool(exact);
    expect(html).toContain("今日操作须降 1 次");
    expect(html).not.toContain("超预算 0 次");
    const over: any = meterCapacityPool({ repos: [], opsUsedToday: 1250 });
    expect(over.admission_queue_summary.ops_reduction_needed_today).toBe(251);
    expect(client.renderCapacityPool(over)).toContain("今日操作须降 251 次");
    const ok: any = meterCapacityPool({ repos: [], opsUsedToday: 999 });
    expect(ok.admission_queue_summary.ops_reduction_needed_today).toBe(0);
    expect(ok.admission_queue_summary.remaining_after_release_or_upgrade)
      .toEqual({ ops_excess_today: 0, ops_reduction_needed_today: 0 });
    for (const bad of [
      { ...exact, admission_queue_summary: { ...exact.admission_queue_summary, ops_reduction_needed_today: 0 } },
      { ...exact, admission_queue_summary: { ...exact.admission_queue_summary,
        remaining_after_release_or_upgrade: { ops_excess_today: 0, ops_reduction_needed_today: 0 } } },
      { ...ok, admission_queue_summary: { ...ok.admission_queue_summary, ops_reduction_needed_today: 1 } },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity dominant margin runner-up frontend pin (price=null, not deployed)", () => {
  it("rejects runner-up/share lies; solo row names runner-up and margin share", () => {
    const solo: any = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 1024 * 1024 },
      { tier: "expanded", usedBytes: 8 * 1024 * 1024 },
      { tier: "admin", usedBytes: 3 * 1024 * 1024 },
    ], opsUsedToday: 0 });
    expect(client.validateCapacityPool(solo)).toBe(solo);
    for (const bad of [
      { ...solo, runner_up_tiers: ["free"] },
      { ...solo, runner_up_tiers: [] },
      { ...solo, runner_up_used_bytes: 1024 * 1024 },
      { ...solo, runner_up_used_bytes: undefined },
      { ...solo, dominant_margin_share_of_used: 0 },
      { ...solo, dominant_margin_share_of_used: undefined },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
    const html = client.renderCapacityPool(solo);
    expect(html).toContain("领先第二名管理员 5.2MB");
    expect(html).toContain("领先幅度占已用 41.7%");
    const empty: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    for (const bad of [
      { ...empty, runner_up_tiers: ["free"] },
      { ...empty, runner_up_used_bytes: 0 },
      { ...empty, dominant_margin_share_of_used: 0 },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity dominant vs rest frontend pin (price=null, not deployed)", () => {
  it("rejects rest lies; plurality row says not over rest combined", () => {
    const solo: any = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 4 * 1024 * 1024 },
      { tier: "expanded", usedBytes: 3 * 1024 * 1024 },
      { tier: "admin", usedBytes: 3 * 1024 * 1024 },
    ], opsUsedToday: 0 });
    expect(client.validateCapacityPool(solo)).toBe(solo);
    for (const bad of [
      { ...solo, non_dominant_used_bytes: 0 },
      { ...solo, non_dominant_used_bytes: undefined },
      { ...solo, dominant_margin_vs_rest_bytes: 0 },
      { ...solo, dominant_exceeds_rest: true },
      { ...solo, dominant_exceeds_rest: undefined },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
    const html = client.renderCapacityPool(solo);
    expect(html).toContain("其余档（付费 3.1MB 占已用 30.0% 占其余档 50.0% 占免费池 3.1% · 管理员 3.1MB 占已用 30.0% 占其余档 50.0% 占免费池 3.1%）合计 6.3MB");
    expect(html).toContain("未超过其余档合计");
    const empty: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    for (const bad of [
      { ...empty, non_dominant_used_bytes: 0 },
      { ...empty, dominant_margin_vs_rest_bytes: 0 },
      { ...empty, dominant_exceeds_rest: false },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity queue admission capacity now (price=null, not deployed)", () => {
  it("quantifies how many free repos can admit now and the limiting leg(s)", () => {
    // Admission was boolean only: 可建 never said whether 1 or 23
    // more free repos fit before queueing, nor which leg binds.
    const empty: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    // space leg: floor(100,000,000 / 4MiB) = 23 < slots 1000, ops 1000
    expect(empty.admission_queue_summary.admission_capacity_now).toBe(23);
    expect(empty.admission_queue_summary.admission_capacity_limiting_legs).toEqual(["space"]);
    expect(client.renderCapacityPool(empty)).toContain("现在可建免费仓 23 个 · 受限于剩余空间");
    const opsLast: any = meterCapacityPool({ repos: [], opsUsedToday: 999 });
    expect(opsLast.admission_queue_summary.admission_capacity_now).toBe(1);
    expect(opsLast.admission_queue_summary.admission_capacity_limiting_legs).toEqual(["ops_today"]);
    const slotsLast: any = meterCapacityPool({
      repos: Array.from({ length: 999 }, () => ({ tier: "free", usedBytes: 0 })),
      opsUsedToday: 0,
    });
    expect(slotsLast.admission_queue_summary.admission_capacity_now).toBe(1);
    expect(slotsLast.admission_queue_summary.admission_capacity_limiting_legs).toEqual(["repo_slots"]);
    const tie: any = meterCapacityPool({ repos: [], opsUsedToday: 977 });
    expect(tie.admission_queue_summary.admission_capacity_now).toBe(23);
    expect(tie.admission_queue_summary.admission_capacity_limiting_legs).toEqual(["space", "ops_today"]);
    const queued: any = meterCapacityPool({ repos: [], opsUsedToday: 1000 });
    expect(queued.admission_queue_summary.admission_capacity_now).toBe(0);
    expect(queued.admission_queue_summary.admission_capacity_limiting_legs).toEqual(["ops_today"]);
    expect(client.renderCapacityPool(queued)).toContain("现在可建免费仓 0 个 · 受限于今日操作");
    for (const bad of [
      { ...empty, admission_queue_summary: { ...empty.admission_queue_summary, admission_capacity_now: 24 } },
      { ...empty, admission_queue_summary: { ...empty.admission_queue_summary, admission_capacity_limiting_legs: ["ops_today"] } },
      { ...queued, admission_queue_summary: { ...queued.admission_queue_summary, admission_capacity_now: 1 } },
      { ...tie, admission_queue_summary: { ...tie.admission_queue_summary, admission_capacity_limiting_legs: ["space"] } },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity rest tiers named frontend pin (price=null, not deployed)", () => {
  it("rejects rest-name/share lies; row names rest tiers with share", () => {
    const solo: any = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 4 * 1024 * 1024 },
      { tier: "expanded", usedBytes: 3 * 1024 * 1024 },
      { tier: "admin", usedBytes: 3 * 1024 * 1024 },
    ], opsUsedToday: 0 });
    expect(client.validateCapacityPool(solo)).toBe(solo);
    for (const bad of [
      { ...solo, non_dominant_tiers: ["free"] },
      { ...solo, non_dominant_tiers: ["admin", "expanded"] },
      { ...solo, non_dominant_tiers: undefined },
      { ...solo, non_dominant_share_of_used: 0 },
      { ...solo, non_dominant_share_of_used: undefined },
      { ...solo, dominant_margin_vs_rest_share_of_used: 0 },
      { ...solo, dominant_margin_vs_rest_share_of_used: undefined },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
    const html = client.renderCapacityPool(solo);
    expect(html).toContain("其余档（付费 3.1MB 占已用 30.0% 占其余档 50.0% 占免费池 3.1% · 管理员 3.1MB 占已用 30.0% 占其余档 50.0% 占免费池 3.1%）合计 6.3MB · 占已用 60.0%");
    expect(html).toContain("对余档差占已用 -20.0%");
    const empty: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    for (const bad of [
      { ...empty, non_dominant_tiers: ["free"] },
      { ...empty, non_dominant_share_of_used: 0 },
      { ...empty, dominant_margin_vs_rest_share_of_used: 0 },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity queue creatable after ops reset (price=null, not deployed)", () => {
  it("quantifies creatable count tomorrow, not just boolean admits", () => {
    const queued: any = meterCapacityPool({ repos: [], opsUsedToday: 1000 });
    expect(queued.admission_queue_summary.admission_capacity_now).toBe(0);
    expect(queued.admission_queue_summary.admission_capacity_after_ops_reset).toBe(23);
    expect(queued.admission_queue_summary.admission_capacity_after_ops_reset_limiting_legs).toEqual(["space"]);
    expect(client.renderCapacityPool(queued)).toContain("明日重置后可建免费仓 23 个 · 明日比现在多建 23 个 · 增量占明日可建 100.0% · 增量相对现在涨幅 从0涨起 · 受限于剩余空间");
    const slots: any = meterCapacityPool({
      repos: Array.from({ length: 999 }, () => ({ tier: "free", usedBytes: 0 })),
      opsUsedToday: 1000,
    });
    expect(slots.admission_queue_summary.admission_capacity_after_ops_reset).toBe(1);
    expect(slots.admission_queue_summary.admission_capacity_after_ops_reset_limiting_legs).toEqual(["repo_slots"]);
    const full: any = meterCapacityPool({
      repos: Array.from({ length: 1000 }, () => ({ tier: "free", usedBytes: 0 })),
      opsUsedToday: 1000,
    });
    expect(full.admission_queue_summary.admission_capacity_after_ops_reset).toBe(0);
    expect(full.admission_queue_summary.admission_capacity_after_ops_reset_limiting_legs).toEqual(["repo_slots"]);
    for (const bad of [
      { ...queued, admission_queue_summary: { ...queued.admission_queue_summary, admission_capacity_after_ops_reset: 24 } },
      { ...queued, admission_queue_summary: { ...queued.admission_queue_summary, admission_capacity_after_ops_reset_limiting_legs: ["ops_today"] } },
      { ...full, admission_queue_summary: { ...full.admission_queue_summary, admission_capacity_after_ops_reset: 1 } },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity rest breakdown frontend pin (price=null, not deployed)", () => {
  it("rejects per-tier rest lies; row renders each rest tier bytes/share", () => {
    const solo: any = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 4 * 1024 * 1024 },
      { tier: "expanded", usedBytes: 3 * 1024 * 1024 },
      { tier: "admin", usedBytes: 1024 * 1024 },
    ], opsUsedToday: 0 });
    expect(client.validateCapacityPool(solo)).toBe(solo);
    const bd = solo.non_dominant_breakdown;
    for (const bad of [
      { ...solo, non_dominant_breakdown: undefined },
      { ...solo, non_dominant_breakdown: [bd[0]] },
      { ...solo, non_dominant_breakdown: [bd[1], bd[0]] },
      { ...solo, non_dominant_breakdown: [{ ...bd[0], used_bytes: 0 }, bd[1]] },
      { ...solo, non_dominant_breakdown: [{ ...bd[0], share_of_used: 0 }, bd[1]] },
      { ...solo, non_dominant_breakdown: [{ ...bd[0], tier: "free" }, bd[1]] },
      { ...solo, non_dominant_breakdown: [{ ...bd[0], share_of_rest: 0.5 }, bd[1]] },
      { ...solo, non_dominant_breakdown: [{ ...bd[0], share_of_rest: null }, bd[1]] },
      { ...solo, non_dominant_breakdown: [{ ...bd[0], share_of_rest: undefined }, bd[1]] },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
    const html = client.renderCapacityPool(solo);
    expect(html).toContain("其余档（付费 3.1MB 占已用 37.5% 占其余档 75.0% 占免费池 3.1% · 管理员 1.0MB 占已用 12.5% 占其余档 25.0% 占免费池 1.0%）合计 4.2MB");
    const empty: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    expect(() => client.validateCapacityPool({ ...empty, non_dominant_breakdown: [{ tier: "free", used_bytes: 0, share_of_used: 0 }] })).toThrow();
  });
});

describe("capacity tomorrow gain (price=null, not deployed)", () => {
  it("quantifies how many MORE fit tomorrow than now", () => {
    const queued: any = meterCapacityPool({ repos: [], opsUsedToday: 1000 });
    expect(queued.admission_queue_summary.admission_capacity_gain_after_ops_reset).toBe(23);
    expect(client.renderCapacityPool(queued)).toContain("明日比现在多建 23 个");
    const empty: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    expect(empty.admission_queue_summary.admission_capacity_gain_after_ops_reset).toBe(0);
    expect(client.renderCapacityPool(empty)).toContain("明日比现在多建 0 个");
    const partial: any = meterCapacityPool({ repos: [], opsUsedToday: 990 });
    expect(partial.admission_queue_summary.admission_capacity_now).toBe(10);
    expect(partial.admission_queue_summary.admission_capacity_gain_after_ops_reset).toBe(13);
    for (const bad of [
      { ...queued, admission_queue_summary: { ...queued.admission_queue_summary, admission_capacity_gain_after_ops_reset: 22 } },
      { ...empty, admission_queue_summary: { ...empty.admission_queue_summary, admission_capacity_gain_after_ops_reset: 1 } },
      { ...partial, admission_queue_summary: { ...partial.admission_queue_summary, admission_capacity_gain_after_ops_reset: undefined } },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity tomorrow gain share (price=null, not deployed)", () => {
  it("exposes gain as share of tomorrow capacity, null when tomorrow is 0", () => {
    const queued: any = meterCapacityPool({ repos: [], opsUsedToday: 1000 });
    expect(queued.admission_queue_summary.admission_capacity_gain_share_of_tomorrow).toBe(1);
    expect(client.renderCapacityPool(queued)).toContain("增量占明日可建 100.0%");
    const partial: any = meterCapacityPool({ repos: [], opsUsedToday: 990 });
    expect(partial.admission_queue_summary.admission_capacity_gain_share_of_tomorrow).toBeCloseTo(13 / 23);
    expect(client.renderCapacityPool(partial)).toContain("增量占明日可建 56.5%");
    const empty: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    expect(empty.admission_queue_summary.admission_capacity_gain_share_of_tomorrow).toBe(0);
    const blocked: any = meterCapacityPool({
      repos: Array.from({ length: 1000 }, () => ({ tier: "free", usedBytes: 0 })),
      opsUsedToday: 1000,
    });
    expect(blocked.admission_queue_summary.admission_capacity_after_ops_reset).toBe(0);
    expect(blocked.admission_queue_summary.admission_capacity_gain_share_of_tomorrow).toBeNull();
    expect(client.renderCapacityPool(blocked)).toContain("增量占明日可建 无明日可建");
    for (const bad of [
      { ...queued, admission_queue_summary: { ...queued.admission_queue_summary, admission_capacity_gain_share_of_tomorrow: 0.5 } },
      { ...partial, admission_queue_summary: { ...partial.admission_queue_summary, admission_capacity_gain_share_of_tomorrow: null } },
      { ...blocked, admission_queue_summary: { ...blocked.admission_queue_summary, admission_capacity_gain_share_of_tomorrow: 0 } },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity tomorrow gain growth vs now (price=null, not deployed)", () => {
  it("exposes gain growth over now, null when now is 0", () => {
    const partial: any = meterCapacityPool({ repos: [], opsUsedToday: 990 });
    expect(partial.admission_queue_summary.admission_capacity_now).toBe(10);
    expect(partial.admission_queue_summary.admission_capacity_gain_growth_vs_now).toBeCloseTo(1.3);
    expect(client.renderCapacityPool(partial)).toContain("增量相对现在涨幅 130.0%");
    const queued: any = meterCapacityPool({ repos: [], opsUsedToday: 1000 });
    expect(queued.admission_queue_summary.admission_capacity_gain_growth_vs_now).toBeNull();
    expect(client.renderCapacityPool(queued)).toContain("增量相对现在涨幅 从0涨起");
    const empty: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    expect(empty.admission_queue_summary.admission_capacity_gain_growth_vs_now).toBe(0);
    for (const bad of [
      { ...partial, admission_queue_summary: { ...partial.admission_queue_summary, admission_capacity_gain_growth_vs_now: 0.565 } },
      { ...queued, admission_queue_summary: { ...queued.admission_queue_summary, admission_capacity_gain_growth_vs_now: 0 } },
      { ...empty, admission_queue_summary: { ...empty.admission_queue_summary, admission_capacity_gain_growth_vs_now: null } },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity tomorrow gain growth state (price=null, not deployed)", () => {
  it("distinguishes from-zero growth from still-zero tomorrow when growth is null", () => {
    const queued: any = meterCapacityPool({ repos: [], opsUsedToday: 1000 });
    expect(queued.admission_queue_summary.admission_capacity_gain_growth_vs_now).toBeNull();
    expect(queued.admission_queue_summary.admission_capacity_gain_growth_state).toBe("from_zero");
    expect(client.renderCapacityPool(queued)).toContain("从0涨起");
    const blocked: any = meterCapacityPool({
      repos: Array.from({ length: 1000 }, () => ({ tier: "free", usedBytes: 0 })),
      opsUsedToday: 1000,
    });
    expect(blocked.admission_queue_summary.admission_capacity_gain_growth_vs_now).toBeNull();
    expect(blocked.admission_queue_summary.admission_capacity_gain_growth_state).toBe("still_zero");
    expect(client.renderCapacityPool(blocked)).toContain("明日仍为0");
    const partial: any = meterCapacityPool({ repos: [], opsUsedToday: 990 });
    expect(partial.admission_queue_summary.admission_capacity_gain_growth_state).toBe("computed");
    for (const bad of [
      { ...queued, admission_queue_summary: { ...queued.admission_queue_summary, admission_capacity_gain_growth_state: "still_zero" } },
      { ...blocked, admission_queue_summary: { ...blocked.admission_queue_summary, admission_capacity_gain_growth_state: "from_zero" } },
      { ...partial, admission_queue_summary: { ...partial.admission_queue_summary, admission_capacity_gain_growth_state: null } },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity dominant share of pool frontend pin (price=null, not deployed)", () => {
  it("rejects dominant pool-share lies; dominant row renders it", () => {
    const solo: any = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 4 * 1024 * 1024 },
      { tier: "expanded", usedBytes: 3 * 1024 * 1024 },
      { tier: "admin", usedBytes: 1024 * 1024 },
    ], opsUsedToday: 0 });
    expect(client.validateCapacityPool(solo)).toBe(solo);
    expect(client.renderCapacityPool(solo)).toContain("免费（占已用 50.0% · 占免费池 4.2%");
    for (const bad of [
      { ...solo, dominant_share_of_pool: 0 },
      { ...solo, dominant_share_of_pool: null },
      { ...solo, dominant_share_of_pool: undefined },
      { ...solo, dominant_share_of_pool: solo.dominant_share_of_pool * 2 },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
    const empty: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    expect(() => client.validateCapacityPool({ ...empty, dominant_share_of_pool: 0 })).toThrow();
  });
});

describe("capacity dominant tiers combined pool share frontend pin (price=null, not deployed)", () => {
  it("rejects combined pool-share lies; tie row renders combined", () => {
    const tie: any = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 8 * 1024 * 1024 },
      { tier: "expanded", usedBytes: 8 * 1024 * 1024 },
      { tier: "admin", usedBytes: 4 * 1024 * 1024 },
    ], opsUsedToday: 0 });
    expect(client.validateCapacityPool(tie)).toBe(tie);
    expect(client.renderCapacityPool(tie)).toContain("并列最大合计占免费池 16.8%");
    for (const bad of [
      { ...tie, dominant_tiers_combined_share_of_pool: tie.dominant_share_of_pool },
      { ...tie, dominant_tiers_combined_share_of_pool: null },
      { ...tie, dominant_tiers_combined_used_bytes: 8 * 1024 * 1024 },
      { ...tie, dominant_tiers_combined_share_of_used: 0.4 },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
    const empty: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    expect(() => client.validateCapacityPool({ ...empty, dominant_tiers_combined_share_of_pool: 0 })).toThrow();
  });
});

describe("capacity dominant combined vs outside frontend pin (price=null, not deployed)", () => {
  it("rejects outside lies; tie row renders combined vs outside", () => {
    const tie: any = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 8 * 1024 * 1024 },
      { tier: "expanded", usedBytes: 8 * 1024 * 1024 },
      { tier: "admin", usedBytes: 4 * 1024 * 1024 },
    ], opsUsedToday: 0 });
    expect(client.validateCapacityPool(tie)).toBe(tie);
    expect(client.renderCapacityPool(tie)).toContain("并列外其余档（管理员 4.2MB 占已用 20.0% 占并列外 100.0% 占免费池 4.2%）合计");
    expect(client.renderCapacityPool(tie)).toContain("已超过并列外合计");
    expect(client.renderCapacityPool(tie)).toContain("合计对并列外差 12.6MB · 占已用 60.0% · 占免费池 12.6% · 占并列外 300.0% · 占并列合计 75.0%");
    for (const bad of [
      { ...tie, outside_dominant_tiers: ["expanded", "admin"] },
      { ...tie, outside_dominant_used_bytes: 12 * 1024 * 1024 },
      { ...tie, outside_dominant_share_of_used: 0.6 },
      { ...tie, dominant_tiers_combined_margin_vs_outside_bytes: 0 },
      { ...tie, dominant_tiers_combined_margin_vs_outside_share_of_pool: 0.6 },
      { ...tie, dominant_tiers_combined_margin_vs_outside_share_of_pool: null },
      { ...tie, dominant_tiers_combined_margin_vs_outside_share_of_outside: 0.6 },
      { ...tie, dominant_tiers_combined_margin_vs_outside_share_of_outside: null },
      { ...tie, dominant_tiers_combined_margin_vs_outside_share_of_combined: 0.6 },
      { ...tie, dominant_tiers_combined_margin_vs_outside_share_of_combined: null },
      { ...tie, dominant_tiers_combined_exceeds_outside: false },
      { ...tie, outside_dominant_share_of_pool: null },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
    const empty: any = meterCapacityPool({ repos: [], opsUsedToday: 0 });
    expect(() => client.validateCapacityPool({ ...empty, outside_dominant_used_bytes: 0 })).toThrow();
    expect(() => client.validateCapacityPool({ ...empty, dominant_tiers_combined_margin_vs_outside_share_of_pool: 0 })).toThrow();
    expect(() => client.validateCapacityPool({ ...empty, dominant_tiers_combined_margin_vs_outside_share_of_outside: 0 })).toThrow();
    expect(() => client.validateCapacityPool({ ...empty, dominant_tiers_combined_margin_vs_outside_share_of_combined: 0 })).toThrow();
  });
});

describe("capacity outside dominant breakdown frontend pin (price=null, not deployed)", () => {
  it("rejects outside breakdown lies; tie row renders per-tier outside share", () => {
    const tie: any = meterCapacityPool({ repos: [
      { tier: "free", usedBytes: 8 * 1024 * 1024 },
      { tier: "expanded", usedBytes: 8 * 1024 * 1024 },
      { tier: "admin", usedBytes: 4 * 1024 * 1024 },
    ], opsUsedToday: 0 });
    expect(client.validateCapacityPool(tie)).toBe(tie);
    expect(client.renderCapacityPool(tie)).toContain("管理员 4.2MB 占已用 20.0% 占并列外 100.0% 占免费池 4.2%");
    for (const bad of [
      { ...tie, outside_dominant_breakdown: [] },
      { ...tie, outside_dominant_breakdown: [{ ...tie.outside_dominant_breakdown[0], share_of_outside: 0.5 }] },
      { ...tie, outside_dominant_breakdown: [{ ...tie.outside_dominant_breakdown[0], tier: "expanded" }] },
      { ...tie, outside_dominant_breakdown: undefined },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity pool configured bytes wiring (price=null)", () => {
  it("custom pool setting renders margin share of configured pool; tamper rejected", () => {
    const MiB = 1024 * 1024;
    const plan: any = meterCapacityPool({
      repos: [
        { tier: "free", usedBytes: 8 * MiB }, { tier: "expanded", usedBytes: 8 * MiB },
        { tier: "admin", usedBytes: 4 * MiB },
      ],
      opsUsedToday: 0, poolFreeBytes: 200_000_000,
    });
    expect(() => client.validateCapacityPool(plan)).not.toThrow();
    const html = client.renderCapacityPool(plan);
    // 12MiB margin / 200MB configured pool = 6.3%, not hardcoded 100MB 12.6%
    expect(html).toContain("合计对并列外差 12.6MB · 占已用 60.0% · 占免费池 6.3%");
    expect(html).toContain("200.0MB（管理员设置）");
    expect(() => client.validateCapacityPool({ ...plan, pool_free_bytes_configured: "yes" })).toThrow();
    expect(() => client.validateCapacityPool({
      ...plan, dominant_tiers_combined_margin_vs_outside_share_of_pool: 12 * MiB / 100_000_000,
    })).toThrow();
  });
});

describe("capacity pool configured numerics wiring (price=null)", () => {
  it("custom maxRepos/ops/repoCap/freeQuota render as admin settings; tamper rejected", () => {
    const MiB = 1024 * 1024;
    const plan: any = meterCapacityPool({
      repos: [{ tier: "free", usedBytes: 8 * MiB }],
      opsUsedToday: 5, poolMaxRepos: 10, poolFreeOpsPerDay: 50,
      poolRepoCapBytes: 16 * MiB, freeQuotaBytes: 2 * MiB,
    });
    expect(plan.ok).toBe(true);
    expect(() => client.validateCapacityPool(plan)).not.toThrow();
    const html = client.renderCapacityPool(plan);
    expect(html).toContain("1 / 10（管理员设置）");
    expect(html).toContain("5 / 50（管理员设置）");
    expect(html).toContain("单仓上限 16.8MB（管理员设置）");
    expect(html).toContain("免费额度</span><span>2.1MB（管理员设置）");
    for (const bad of [
      { ...plan, pool_max_repos: 1000 },
      { ...plan, pool_max_repos_configured: "yes" },
      { ...plan, ops_budget_per_day: 1000 },
      { ...plan, pool_repo_cap_bytes: 4 * MiB },
      { ...plan, pool_repo_cap_bytes_configured: "yes" },
      { ...plan, pool_free_ops_per_day_configured: "yes" },
      { ...plan, free_quota_bytes: 200 * MiB },
      { ...plan, free_quota_bytes_configured: "yes" },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity pool warn ratio wiring", () => {
  it("renders configured warn line; ratio/state lies fail closed", () => {
    const plan: any = meterCapacityPool({
      repos: [
        { tier: "free", usedBytes: 30 * 1024 * 1024 },
        { tier: "expanded", usedBytes: 30 * 1024 * 1024 },
      ],
      opsUsedToday: 600, poolWarnRatio: 0.5,
    });
    const html = client.renderCapacityPool(plan);
    expect(html).toContain("预警线");
    expect(html).toContain("50.0%");
    expect(html).toContain("管理员设置");
    for (const bad of [
      { ...plan, pool_warn_ratio: 0.8 },
      { ...plan, pool_warn_ratio: 0 },
      { ...plan, pool_warn_ratio_configured: "yes" },
      { ...plan, state: "ok" },
      { ...plan, ops_state: "ok" },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity pool warn headroom wiring", () => {
  it("renders distance-to-warn; repos_state/headroom lies fail closed", () => {
    const plan: any = meterCapacityPool({
      repos: Array.from({ length: 600 }, () => ({ tier: "free", usedBytes: 0 })),
      opsUsedToday: 400, poolWarnRatio: 0.5,
    });
    const html = client.renderCapacityPool(plan);
    expect(html).toContain("距预警线");
    expect(html).toContain("仓数量接近上限");
    for (const bad of [
      { ...plan, repos_state: "ok" },
      { ...plan, warn_headroom_bytes: 1 },
      { ...plan, ops_warn_headroom_today: 1 },
      { ...plan, repo_warn_headroom: 5 },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});

describe("capacity pool warn remaining wiring", () => {
  it("renders remaining/closest; lies fail closed", () => {
    const plan: any = meterCapacityPool({
      repos: Array.from({ length: 600 }, () => ({ tier: "free", usedBytes: 0 })),
      opsUsedToday: 400, poolWarnRatio: 0.5,
    });
    const html = client.renderCapacityPool(plan);
    expect(html).toContain("未过预警线");
    expect(html).toContain("空间、今日操作");
    expect(html).toContain("已过1/3腿");
    expect(html).toContain("最近预警今日操作");
    for (const bad of [
      { ...plan, warn_legs_past_share: 1 },
      { ...plan, warn_legs_remaining: ["pool"] },
      { ...plan, warn_legs_remaining_count: 3 },
      { ...plan, warn_headroom_share: { pool: 0.5, ops: 0.2, repos: 0 } },
      { ...plan, warn_closest_leg: "pool" },
      { ...plan, warn_closest_headroom_share: 0.5 },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});
describe("capacity pool warn threshold wiring", () => {
  it("renders actual warn line values; threshold lies fail closed", () => {
    const plan: any = meterCapacityPool({
      repos: Array.from({ length: 600 }, () => ({ tier: "free", usedBytes: 0 })),
      opsUsedToday: 400, poolWarnRatio: 0.5,
    });
    const html = client.renderCapacityPool(plan);
    expect(html).toContain("空间50.0MB");
    expect(html).toContain("今日操作500次");
    expect(html).toContain("仓数量500个");
    for (const bad of [
      { ...plan, warn_threshold_bytes: 1 },
      { ...plan, ops_warn_threshold_today: 1 },
      { ...plan, repo_warn_threshold: 1 },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
  });
});
describe("capacity pool income burden frontend pin (price=null)", () => {
  it("burden fields tamper/missing fail-closed, rendered", () => {
    const repos = Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * 1024 * 1024 }));
    const plan: any = meterCapacityPool({ repos, opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    const html = client.renderCapacityPool(plan);
    expect(html).toContain("超额成本占月收入");
    expect(html).toContain("每月净额");
    expect(html).toContain("盈亏平衡月收入");
    for (const bad of [
      { ...plan, overage_cost_share_of_revenue: 0 },
      { ...plan, overage_cost_share_of_revenue: null },
      { ...plan, overage_income_net_cents_per_month: 99999 },
      { ...plan, overage_income_net_cents_per_year: 0 },
      { ...plan, overage_break_even_monthly_revenue_cents: 0 },
      { ...plan, overage_break_even_monthly_revenue_cents: undefined },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
    const unknown: any = meterCapacityPool({ repos, opsUsedToday: 2000 });
    expect(client.renderCapacityPool(unknown)).toContain("盈亏平衡月收入");
    expect(() => client.validateCapacityPool({ ...unknown, overage_income_net_cents_per_month: 0 })).toThrow();
    expect(plan.price).toBeNull();
  });
});
describe("capacity pool overage cost legs frontend pin (price=null)", () => {
  it("per-leg monthly cost/share tamper fail-closed, rendered", () => {
    const repos = Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * 1024 * 1024 }));
    const plan: any = meterCapacityPool({ repos, opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    const html = client.renderCapacityPool(plan);
    expect(html).toContain("储存超额成本每月");
    expect(html).toContain("操作超额成本每月");
    for (const bad of [
      { ...plan, overage_ops_cost_cents_per_month: 0 },
      { ...plan, overage_storage_cost_share_of_total: 1 },
      { ...plan, overage_ops_cost_share_of_total: null },
      { ...plan, overage_dominant_cost_leg: plan.overage_dominant_cost_leg === "ops" ? "storage" : "ops" },
      { ...plan, overage_dominant_cost_leg: undefined },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
    expect(plan.price).toBeNull();
  });
});
describe("capacity pool waived-rate cost summary frontend pin (price=null)", () => {
  it("waived summary rendered, fake coverage claim fail-closed", () => {
    const repos = Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * 1024 * 1024 }));
    const plan: any = meterCapacityPool({ repos, opsUsedToday: 2000, overageStorageCentsPerGbMonth: 0, overageOpsCentsPerThousand: 0 } as any);
    const html = client.renderCapacityPool(plan);
    expect(html).toContain("费率全免");
    expect(html).toContain("无需收入覆盖");
    expect(() => client.validateCapacityPool({
      ...plan, overage_cost_summary_zh: "超额成本估算每月约0.0美分 · 需收入覆盖（估算非账单）",
    })).toThrow();
    expect(plan.price).toBeNull();
  });
});
describe("capacity pool income input bounds frontend pin (price=null)", () => {
  it("past-bound revenue/rates/ops tamper fail-closed", () => {
    const repos = Array.from({ length: 6 }, () => ({ tier: "expanded", usedBytes: 32 * 1024 * 1024 }));
    const plan: any = meterCapacityPool({ repos, opsUsedToday: 2000, monthlyRevenueCents: 100 } as any);
    expect(client.renderCapacityPool(plan)).toContain("收入覆盖");
    for (const bad of [
      { ...plan, monthly_revenue_cents: 1_000_000_000_001 },
      { ...plan, overage_storage_cents_per_gb_month: 1_000_001 },
      { ...plan, overage_ops_cents_per_thousand: 1_000_001 },
      { ...plan, ops_used_today: 1_000_000_001 },
    ]) expect(() => client.validateCapacityPool(bad)).toThrow();
    expect(plan.price).toBeNull();
  });
});
