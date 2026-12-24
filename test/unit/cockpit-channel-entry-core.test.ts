import { describe, expect, it } from "vitest";
import {
  currentChannelEntryClaim,
  channelEnabledPct,
  channelEntryLayout,
  channelEntrySummary,
  planCockpitChannelEntry,
  validateChannelEntryClaim,
} from "../../src/lib/cockpit-channel-entry-core";

const good = () => structuredClone(currentChannelEntryClaim());
const asRec = (c: unknown) => c as Record<string, unknown>;

describe("cockpit-channel-entry-core strict validation", () => {
  it("current claim passes, usable-only layout, summary, null pct", () => {
    expect(validateChannelEntryClaim(good()).ok).toBe(true);
    expect(channelEntryLayout(good())).toEqual([["overview"]]);
    expect(channelEntrySummary(good())).toContain("free档");
    expect(channelEntrySummary(good())).toContain("暂无渠道");
    expect(channelEntrySummary(good())).toContain("重试间隔7天");
    expect(channelEntrySummary(good())).toContain("外部发送未开通");
    expect(channelEnabledPct(good())).toBeNull();
  });

  it("boundary columns/badge/tiers/cycles/thresholds pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.tier = tier;
      expect(validateChannelEntryClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateChannelEntryClaim(c).ok).toBe(true);
    }
    const c = good();
    c.columns = 4; c.period_days = 366; c.days_remaining = 366;
    c.warning_threshold_pct = 50; c.critical_threshold_pct = 100;
    c.retry_interval_days = 30; c.max_channels = 10;
    c.sections[1].available = true; c.sections[0].badge_count = 999;
    expect(validateChannelEntryClaim(c).ok).toBe(true);
    expect(channelEntryLayout(c)).toEqual([["overview", "in-app"]]);
  });

  it("out-of-range and fake numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN,
      Number.POSITIVE_INFINITY, "2", true]) {
      const c = good(); asRec(c).columns = bad;
      expect(validateChannelEntryClaim(c).ok).toBe(false);
    }
    for (const [k, bad] of [
      ["locked_channel_count", 10000], ["enabled_channel_count", -1],
      ["retry_interval_days", 31], ["channel_count", -1],
      ["in_app_channel_count", 1.5], ["external_channel_count", "1"],
      ["max_channels", 0], ["max_channels", 11],
      ["period_days", 0], ["days_remaining", -1],
      ["warning_threshold_pct", 49], ["critical_threshold_pct", 101],
    ] as const) {
      const c = good(); asRec(c)[k] = bad;
      expect(validateChannelEntryClaim(c).ok).toBe(false);
    }
    const c = good(); asRec(c.sections[0]).badge_count = 1000;
    expect(validateChannelEntryClaim(c).ok).toBe(false);
  });

  it("counts before creation and external channels rejected", () => {
    for (const k of ["locked_channel_count", "enabled_channel_count",
      "channel_count", "in_app_channel_count",
      "external_channel_count"] as const) {
      const c = good(); c[k] = 1;
      expect(validateChannelEntryClaim(c).ok).toBe(false);
    }
    const c = good();
    c.channels_active = true; c.enabled_channel_count = 1;
    c.channel_count = 1; c.in_app_channel_count = 1;
    expect(validateChannelEntryClaim(c).ok).toBe(false);
  });

  it("channel count arithmetic enforced", () => {
    const bad = good();
    bad.channels_active = true; bad.enabled_channel_count = 0;
    bad.locked_channel_count = 1; bad.channel_count = 3;
    bad.in_app_channel_count = 1; bad.external_channel_count = 1;
    const v = validateChannelEntryClaim(bad);
    expect(v.defects).toContain("channel-counts-mismatch");
    expect(v.defects).toContain("channel-kind-counts-mismatch");
    expect(v.defects).toContain("external-channels-before-opening");
    expect(v.defects).toContain("active-without-enabled");
    const over = good();
    over.channel_count = 4; over.locked_channel_count = 4;
    over.in_app_channel_count = 4;
    expect(validateChannelEntryClaim(over).defects)
      .toContain("channels-exceed-max");
    const en = good();
    en.enabled_channel_count = 2; en.channel_count = 2;
    en.in_app_channel_count = 1; en.external_channel_count = 1;
    expect(validateChannelEntryClaim(en).defects)
      .toContain("enabled-exceeds-in-app");
  });

  it("period/threshold/inactive arithmetic enforced", () => {
    const c = good(); c.days_remaining = 31;
    expect(validateChannelEntryClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const w = good(); w.warning_threshold_pct = 95;
    expect(validateChannelEntryClaim(w).defects)
      .toContain("warning-not-below-critical");
    const i = good(); i.locked_channel_count = 1;
    expect(validateChannelEntryClaim(i).defects)
      .toContain("channel-counts-without-active");
  });

  it("non-boolean and unknown tier/cycle rejected", () => {
    for (const k of ["enabled", "show_channels", "channels_active"]) {
      const c = good(); asRec(c)[k] = "true";
      expect(validateChannelEntryClaim(c).ok).toBe(false);
    }
    const t = good(); t.tier = "FREE";
    expect(validateChannelEntryClaim(t).ok).toBe(false);
    const y = good(); y.billing_cycle = "yearly";
    expect(validateChannelEntryClaim(y).ok).toBe(false);
  });

  it("pinned lifecycle and external sending flags enforced", () => {
    for (const k of ["configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace"] as const) {
      const c = good(); asRec(c)[k] = false;
      expect(validateChannelEntryClaim(c).ok).toBe(false);
    }
    for (const k of ["payment_opened", "warehouse_created",
      "immediate_downgrade", "delete_on_over_limit",
      "overage_billing_opened", "auto_charge",
      "external_sending_opened", "email_sending_opened",
      "sms_sending_opened", "push_sending_opened"] as const) {
      const c = good(); asRec(c)[k] = true;
      expect(validateChannelEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const k of ["facade_ready", "accepted", "purchasable"]) {
      const c = good(); asRec(c)[k] = true;
      expect(validateChannelEntryClaim(c).ok).toBe(false);
    }
    const c = good(); asRec(c).price = 1;
    expect(validateChannelEntryClaim(c).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const miss = good(); delete asRec(miss).tier;
    expect(validateChannelEntryClaim(miss).ok).toBe(false);
    const extra = good(); asRec(extra).extra_key = 1;
    expect(validateChannelEntryClaim(extra).ok).toBe(false);
    // Cyrillic т in accepted, ԁ in enabled, zero-width, fullwidth
    for (const k of ["accep\u0442ed", "enable\u0501",
      "ena\u200bbled", "\uFF45nabled"]) {
      const c = good(); asRec(c)[k] = false;
      expect(validateChannelEntryClaim(c).ok).toBe(false);
    }
    const sym = good();
    (sym as unknown as Record<symbol, unknown>)[Symbol("x")] = 1;
    expect(validateChannelEntryClaim(sym).ok).toBe(false);
    const entry = good();
    asRec(entry.sections[0])["available\u200b"] = true;
    expect(validateChannelEntryClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview/external/history pinned", () => {
    const swap = good();
    [swap.sections[0], swap.sections[1]] =
      [swap.sections[1], swap.sections[0]];
    expect(validateChannelEntryClaim(swap).ok).toBe(false);
    const label = good(); label.sections[1].label_zh = "外部渠道";
    expect(validateChannelEntryClaim(label).ok).toBe(false);
    const hidden = good(); hidden.sections[0].available = false;
    expect(validateChannelEntryClaim(hidden).defects)
      .toContain("overview-entry-hidden");
    const ext = good(); ext.sections[2].available = true;
    expect(validateChannelEntryClaim(ext).defects)
      .toContain("external-entry-opened-claimed");
    const hist = good(); hist.sections[3].available = true;
    expect(validateChannelEntryClaim(hist).defects)
      .toContain("history-entry-opened-claimed");
    const few = good(); few.sections = few.sections.slice(0, 3);
    expect(validateChannelEntryClaim(few).ok).toBe(false);
  });

  it("non-object fail-closed, disabled/hidden empty, plan strict", () => {
    for (const bad of [null, 1, "x", []]) {
      expect(validateChannelEntryClaim(bad).ok).toBe(false);
      expect(channelEntryLayout(bad)).toEqual([]);
      expect(channelEntrySummary(bad)).toBe("");
      expect(channelEnabledPct(bad)).toBeNull();
    }
    const off = good(); off.enabled = false;
    expect(channelEntryLayout(off)).toEqual([]);
    expect(channelEntrySummary(off)).toBe("");
    const hid = good(); hid.show_channels = false;
    expect(channelEntryLayout(hid)).toEqual([]);
    const plan = planCockpitChannelEntry(
      { tier: "entry", billingCycle: "annual", columns: 2 });
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.price).toBeNull();
      expect(plan.summary_zh).toContain("entry档");
    }
    expect(planCockpitChannelEntry(
      { tier: "bogus" } as never).ok).toBe(false);
    expect(planCockpitChannelEntry(
      { showChannels: "yes" } as never).ok).toBe(false);
    expect(planCockpitChannelEntry(
      { "showChannel\u0441": true } as never).ok).toBe(false);
    const rm = planCockpitChannelEntry({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.layout).toEqual([]);
  });
});
