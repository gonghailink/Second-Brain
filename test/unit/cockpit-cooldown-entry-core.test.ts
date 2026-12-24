import { describe, expect, it } from "vitest";
import {
  currentCooldownEntryClaim,
  cooldownEntryLayout,
  cooldownEntrySummary,
  planCockpitCooldownEntry,
  validateCooldownEntryClaim,
} from "../../src/lib/cockpit-cooldown-entry-core";

const good = () => structuredClone(currentCooldownEntryClaim());

describe("cockpit-cooldown-entry-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateCooldownEntryClaim(good()).ok).toBe(true);
    expect(cooldownEntryLayout(good())).toEqual([
      ["cooldown-overview", "cooldown-notice"], ["cooldown-aggregate"],
    ]);
    expect(cooldownEntrySummary(good())).toContain("暂无冷却记录");
    expect(cooldownEntrySummary(good())).toContain("确认未开通冷却不作惩罚延长");
    expect(cooldownEntrySummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateCooldownEntryClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateCooldownEntryClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateCooldownEntryClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(cooldownEntryLayout(d)).toEqual([
      ["cooldown-overview"], ["cooldown-notice"], ["cooldown-aggregate"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateCooldownEntryClaim(c).ok).toBe(false);
    }
    for (const key of ["cooldown_count", "notice_cooldown_count", "aggregate_cooldown_count", "pending_cooldown_count", "completed_cooldown_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateCooldownEntryClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.cooldown_remaining_days = bad as never;
      expect(validateCooldownEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.cooldown_total_days = bad as never;
      expect(validateCooldownEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateCooldownEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateCooldownEntryClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateCooldownEntryClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateCooldownEntryClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateCooldownEntryClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateCooldownEntryClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "cooldown-entry";
    expect(validateCooldownEntryClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty cooldown-entry rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateCooldownEntryClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-cooldown";
    expect(validateCooldownEntryClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "cooldown-aggregate";
    expect(validateCooldownEntryClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateCooldownEntryClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "cooldown_count", "notice_cooldown_count", "aggregate_cooldown_count",
      "pending_cooldown_count", "completed_cooldown_count",
      "cooldown_remaining_days", "cooldown_total_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateCooldownEntryClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "cooldown_visible", "consent_revocable",
      "fresh_consent_required", "no_penalty_extension",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateCooldownEntryClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateCooldownEntryClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "cooldown_opened", "cooldown_applied", "notice_cooldown_applied",
      "aggregate_cooldown_applied", "external_cooldown_sent",
      "email_cooldown_sent", "sms_cooldown_sent", "push_cooldown_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "cooldown_bypass_enabled",
      "cooldown_extended_as_penalty", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateCooldownEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateCooldownEntryClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateCooldownEntryClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateCooldownEntryClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateCooldownEntryClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.cooldown_count;
    expect(validateCooldownEntryClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateCooldownEntryClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_cooldown_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateCooldownEntryClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_cooldown_count"] = 0;
    expect(validateCooldownEntryClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["cooldown\u200b_count"] = 0;
    expect(validateCooldownEntryClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒejoin_count"] = 0;
    expect(validateCooldownEntryClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateCooldownEntryClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateCooldownEntryClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateCooldownEntryClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateCooldownEntryClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "聚合冷却数据";
    expect(validateCooldownEntryClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateCooldownEntryClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateCooldownEntryClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateCooldownEntryClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateCooldownEntryClaim(c).ok).toBe(true);
    expect(cooldownEntryLayout(c)).toEqual([]);
    expect(cooldownEntrySummary(c)).toBe("");
    expect(cooldownEntryLayout(null)).toEqual([]);
    expect(cooldownEntrySummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitCooldownEntry({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitCooldownEntry({ cooldownCount: 1 }).ok).toBe(false);
    expect(planCockpitCooldownEntry({ cooldownRemainingDays: 1 }).ok).toBe(false);
    expect(planCockpitCooldownEntry({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitCooldownEntry({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitCooldownEntry(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitCooldownEntry(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitCooldownEntry({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });
});
