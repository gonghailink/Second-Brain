import { describe, expect, it } from "vitest";
import {
  currentInappChannelClaim,
  inappChannelEnabledPct,
  inappChannelLayout,
  inappChannelSummary,
  planCockpitInappChannel,
  validateInappChannelClaim,
} from "../../src/lib/cockpit-inapp-channel-core";

const good = () => structuredClone(currentInappChannelClaim());
const asRec = (c: unknown) => c as Record<string, unknown>;

describe("cockpit-inapp-channel-core strict validation", () => {
  it("current claim passes, usable-only layout, summary, null pct", () => {
    expect(validateInappChannelClaim(good()).ok).toBe(true);
    expect(inappChannelLayout(good())).toEqual([["overview"]]);
    expect(inappChannelSummary(good())).toContain("free档");
    expect(inappChannelSummary(good())).toContain("暂无站内渠道");
    expect(inappChannelSummary(good())).toContain("重试间隔7天");
    expect(inappChannelSummary(good())).toContain("外部发送未开通");
    expect(inappChannelEnabledPct(good())).toBeNull();
  });

  it("boundary columns/badge/tiers/cycles/thresholds pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.tier = tier;
      expect(validateInappChannelClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateInappChannelClaim(c).ok).toBe(true);
    }
    const c = good();
    c.columns = 4; c.period_days = 366; c.days_remaining = 366;
    c.warning_threshold_pct = 50; c.critical_threshold_pct = 100;
    c.retry_interval_days = 30; c.max_channels = 10;
    c.sections[1].available = true; c.sections[2].available = true; c.sections[0].badge_count = 999;
    expect(validateInappChannelClaim(c).ok).toBe(true);
    expect(inappChannelLayout(c)).toEqual([["overview", "inbox", "banner"]]);
  });

  it("out-of-range and fake numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN,
      Number.POSITIVE_INFINITY, "2", true]) {
      const c = good(); asRec(c).columns = bad;
      expect(validateInappChannelClaim(c).ok).toBe(false);
    }
    for (const [k, bad] of [
      ["locked_channel_count", 10000], ["enabled_channel_count", -1],
      ["retry_interval_days", 31], ["channel_count", -1],
      ["inbox_channel_count", 1.5], ["banner_channel_count", "1"],
      ["max_channels", 0], ["max_channels", 11],
      ["period_days", 0], ["days_remaining", -1],
      ["warning_threshold_pct", 49], ["critical_threshold_pct", 101],
    ] as const) {
      const c = good(); asRec(c)[k] = bad;
      expect(validateInappChannelClaim(c).ok).toBe(false);
    }
    const c = good(); asRec(c.sections[0]).badge_count = 1000;
    expect(validateInappChannelClaim(c).ok).toBe(false);
  });

  it("counts before creation and in-app channels rejected", () => {
    for (const k of ["locked_channel_count", "enabled_channel_count",
      "channel_count", "inbox_channel_count",
      "banner_channel_count"] as const) {
      const c = good(); c[k] = 1;
      expect(validateInappChannelClaim(c).ok).toBe(false);
    }
    const c = good();
    c.inapp_active = true; c.enabled_channel_count = 1;
    c.channel_count = 1; c.inbox_channel_count = 1;
    expect(validateInappChannelClaim(c).ok).toBe(false);
  });

  it("channel count arithmetic enforced", () => {
    const bad = good();
    bad.inapp_active = true; bad.enabled_channel_count = 0;
    bad.locked_channel_count = 1; bad.channel_count = 3;
    bad.inbox_channel_count = 1; bad.banner_channel_count = 1;
    const v = validateInappChannelClaim(bad);
    expect(v.defects).toContain("channel-counts-mismatch");
    expect(v.defects).toContain("channel-kind-counts-mismatch");
    expect(v.defects).toContain("active-without-enabled");
    const over = good();
    over.channel_count = 4; over.locked_channel_count = 4;
    over.inbox_channel_count = 4;
    expect(validateInappChannelClaim(over).defects)
      .toContain("channels-exceed-max");
    const en = good();
    en.enabled_channel_count = 2; en.channel_count = 1;
    en.inbox_channel_count = 1; en.banner_channel_count = 1;
    expect(validateInappChannelClaim(en).defects)
      .toContain("enabled-exceeds-channels");
  });

  it("period/threshold/inactive arithmetic enforced", () => {
    const c = good(); c.days_remaining = 31;
    expect(validateInappChannelClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const w = good(); w.warning_threshold_pct = 95;
    expect(validateInappChannelClaim(w).defects)
      .toContain("warning-not-below-critical");
    const i = good(); i.locked_channel_count = 1;
    expect(validateInappChannelClaim(i).defects)
      .toContain("channel-counts-without-active");
  });

  it("non-boolean and unknown tier/cycle rejected", () => {
    for (const k of ["enabled", "show_inapp", "inapp_active"]) {
      const c = good(); asRec(c)[k] = "true";
      expect(validateInappChannelClaim(c).ok).toBe(false);
    }
    const t = good(); t.tier = "FREE";
    expect(validateInappChannelClaim(t).ok).toBe(false);
    const y = good(); y.billing_cycle = "yearly";
    expect(validateInappChannelClaim(y).ok).toBe(false);
  });

  it("pinned lifecycle and delivery flags enforced", () => {
    for (const k of ["configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace"] as const) {
      const c = good(); asRec(c)[k] = false;
      expect(validateInappChannelClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "warehouse_created",
      "immediate_downgrade", "delete_on_over_limit",
      "overage_billing_opened", "auto_charge",
      "inapp_delivery_opened", "email_sending_opened",
      "sms_sending_opened", "push_sending_opened"] as const) {
      const c = good(); asRec(c)[k] = true;
      expect(validateInappChannelClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = good(); asRec(c)[k] = true;
      expect(validateInappChannelClaim(c).ok).toBe(false);
    }
    const c = good(); asRec(c).price = 1;
    expect(validateInappChannelClaim(c).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const miss = good(); delete asRec(miss).tier;
    expect(validateInappChannelClaim(miss).ok).toBe(false);
    const extra = good(); asRec(extra).extra_key = 1;
    expect(validateInappChannelClaim(extra).ok).toBe(false);
    // Cyrillic т in accepted, ԁ in enabled, zero-width, fullwidth
    for (const k of ["accep\u0442ed", "enable\u0501",
      "ena\u200bbled", "\uFF45nabled"]) {
      const c = good(); asRec(c)[k] = false;
      expect(validateInappChannelClaim(c).ok).toBe(false);
    }
    const sym = good();
    (sym as unknown as Record<symbol, unknown>)[Symbol("x")] = 1;
    expect(validateInappChannelClaim(sym).ok).toBe(false);
    const entry = good();
    asRec(entry.sections[0])["available\u200b"] = true;
    expect(validateInappChannelClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview/banner/history pinned", () => {
    const swap = good();
    [swap.sections[0], swap.sections[1]] =
      [swap.sections[1], swap.sections[0]];
    expect(validateInappChannelClaim(swap).ok).toBe(false);
    const label = good(); label.sections[1].label_zh = "站内横幅";
    expect(validateInappChannelClaim(label).ok).toBe(false);
    const hidden = good(); hidden.sections[0].available = false;
    expect(validateInappChannelClaim(hidden).defects)
      .toContain("overview-entry-hidden");
    const banner = good(); banner.sections[2].available = true;
    expect(validateInappChannelClaim(banner).ok).toBe(true);
    const hist = good(); hist.sections[3].available = true;
    expect(validateInappChannelClaim(hist).defects)
      .toContain("history-entry-opened-claimed");
    const few = good(); few.sections = few.sections.slice(0, 3);
    expect(validateInappChannelClaim(few).ok).toBe(false);
  });

  it("non-object fail-closed, disabled/hidden empty, plan strict", () => {
    for (const bad of [null, 1, "x", []]) {
      expect(validateInappChannelClaim(bad).ok).toBe(false);
      expect(inappChannelLayout(bad)).toEqual([]);
      expect(inappChannelSummary(bad)).toBe("");
      expect(inappChannelEnabledPct(bad)).toBeNull();
    }
    const off = good(); off.enabled = false;
    expect(inappChannelLayout(off)).toEqual([]);
    expect(inappChannelSummary(off)).toBe("");
    const hid = good(); hid.show_inapp = false;
    expect(inappChannelLayout(hid)).toEqual([]);
    const plan = planCockpitInappChannel(
      { tier: "entry", billingCycle: "annual", columns: 2 });
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.price).toBeNull();
      expect(plan.summary_zh).toContain("entry档");
    }
    expect(planCockpitInappChannel(
      { tier: "bogus" } as never).ok).toBe(false);
    expect(planCockpitInappChannel(
      { showInapp: "yes" } as never).ok).toBe(false);
    expect(planCockpitInappChannel(
      { "showInap\u0440": true } as never).ok).toBe(false);
    const rm = planCockpitInappChannel({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
