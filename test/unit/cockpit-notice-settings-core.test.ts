import { describe, expect, it } from "vitest";
import {
  currentNoticeSettingsClaim,
  noticeSettingsLayout,
  noticeSettingsSummary,
  planCockpitNoticeSettings,
  validateNoticeSettingsClaim,
} from "../../src/lib/cockpit-notice-settings-core";

const good = () => structuredClone(currentNoticeSettingsClaim());

describe("cockpit-notice-settings-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateNoticeSettingsClaim(good()).ok).toBe(true);
    expect(noticeSettingsLayout(good())).toEqual([
      ["settings-overview", "notice-channels"], ["notice-timing"],
    ]);
    expect(noticeSettingsSummary(good())).toContain("暂无提醒设置");
    expect(noticeSettingsSummary(good())).toContain("保存未开通可退出");
    expect(noticeSettingsSummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateNoticeSettingsClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateNoticeSettingsClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateNoticeSettingsClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(noticeSettingsLayout(d)).toEqual([
      ["settings-overview"], ["notice-channels"], ["notice-timing"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateNoticeSettingsClaim(c).ok).toBe(false);
    }
    for (const key of ["setting_count", "channel_count", "enabled_channel_count", "pending_setting_count", "saved_setting_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateNoticeSettingsClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.notice_lead_days = bad as never;
      expect(validateNoticeSettingsClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.repeat_interval_days = bad as never;
      expect(validateNoticeSettingsClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 100, 2.5, "7", true, null]) {
      const c = good(); c.max_notice_count = bad as never;
      expect(validateNoticeSettingsClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateNoticeSettingsClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateNoticeSettingsClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateNoticeSettingsClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateNoticeSettingsClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "settings";
    expect(validateNoticeSettingsClaim(e).ok).toBe(false);
  });

  it("save grey-lock, active grey and empty settings rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateNoticeSettingsClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "save-settings";
    expect(validateNoticeSettingsClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "notice-timing";
    expect(validateNoticeSettingsClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateNoticeSettingsClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "setting_count", "channel_count", "enabled_channel_count",
      "pending_setting_count", "saved_setting_count",
      "notice_lead_days", "repeat_interval_days", "max_notice_count",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateNoticeSettingsClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "expiry_notice_required", "notice_before_expiry",
      "quiet_hours_respected", "opt_out_available",
      "consent_revocable", "expired_not_redeemable",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateNoticeSettingsClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateNoticeSettingsClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "notice_open", "notice_sent", "external_notice_sent",
      "email_notice_sent", "sms_notice_sent", "push_notice_sent",
      "email_channel_enabled", "sms_channel_enabled",
      "push_channel_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateNoticeSettingsClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateNoticeSettingsClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateNoticeSettingsClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateNoticeSettingsClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateNoticeSettingsClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.setting_count;
    expect(validateNoticeSettingsClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateNoticeSettingsClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_setting_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateNoticeSettingsClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_setting_count"] = 0;
    expect(validateNoticeSettingsClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["setting\u200b_count"] = 0;
    expect(validateNoticeSettingsClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｓetting_count"] = 0;
    expect(validateNoticeSettingsClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateNoticeSettingsClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateNoticeSettingsClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateNoticeSettingsClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateNoticeSettingsClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "提醒时候";
    expect(validateNoticeSettingsClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateNoticeSettingsClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateNoticeSettingsClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateNoticeSettingsClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateNoticeSettingsClaim(c).ok).toBe(true);
    expect(noticeSettingsLayout(c)).toEqual([]);
    expect(noticeSettingsSummary(c)).toBe("");
    expect(noticeSettingsLayout(null)).toEqual([]);
    expect(noticeSettingsSummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitNoticeSettings({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitNoticeSettings({ settingCount: 1 }).ok).toBe(false);
    expect(planCockpitNoticeSettings({ noticeLeadDays: 7 }).ok).toBe(false);
    expect(planCockpitNoticeSettings({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitNoticeSettings(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitNoticeSettings(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitNoticeSettings({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });
});
