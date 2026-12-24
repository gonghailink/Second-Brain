import { describe, expect, it } from "vitest";
import {
  currentRejoinEntryClaim,
  rejoinEntryLayout,
  rejoinEntrySummary,
  planCockpitRejoinEntry,
  validateRejoinEntryClaim,
} from "../../src/lib/cockpit-rejoin-entry-core";

const good = () => structuredClone(currentRejoinEntryClaim());

describe("cockpit-rejoin-entry-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateRejoinEntryClaim(good()).ok).toBe(true);
    expect(rejoinEntryLayout(good())).toEqual([
      ["rejoin-overview", "rejoin-notice"], ["rejoin-aggregate"],
    ]);
    expect(rejoinEntrySummary(good())).toContain("暂无重新加入记录");
    expect(rejoinEntrySummary(good())).toContain("确认未开通须重新明确同意不罚");
    expect(rejoinEntrySummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateRejoinEntryClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateRejoinEntryClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateRejoinEntryClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(rejoinEntryLayout(d)).toEqual([
      ["rejoin-overview"], ["rejoin-notice"], ["rejoin-aggregate"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateRejoinEntryClaim(c).ok).toBe(false);
    }
    for (const key of ["rejoin_count", "notice_rejoin_count", "aggregate_rejoin_count", "pending_rejoin_count", "confirmed_rejoin_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateRejoinEntryClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.cooldown_remaining_days = bad as never;
      expect(validateRejoinEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.consent_review_days = bad as never;
      expect(validateRejoinEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateRejoinEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateRejoinEntryClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateRejoinEntryClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateRejoinEntryClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateRejoinEntryClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateRejoinEntryClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "rejoin-entry";
    expect(validateRejoinEntryClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty rejoin-entry rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateRejoinEntryClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-rejoin";
    expect(validateRejoinEntryClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "rejoin-aggregate";
    expect(validateRejoinEntryClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateRejoinEntryClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "rejoin_count", "notice_rejoin_count", "aggregate_rejoin_count",
      "pending_rejoin_count", "confirmed_rejoin_count",
      "cooldown_remaining_days", "consent_review_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateRejoinEntryClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "rejoin_available", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_rejoin",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateRejoinEntryClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateRejoinEntryClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "rejoin_opened", "rejoin_applied", "notice_rejoin_applied",
      "aggregate_rejoin_applied", "external_rejoin_sent",
      "email_rejoin_sent", "sms_rejoin_sent", "push_rejoin_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "auto_rejoin_enabled",
      "old_consent_reused", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateRejoinEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateRejoinEntryClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateRejoinEntryClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateRejoinEntryClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateRejoinEntryClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.rejoin_count;
    expect(validateRejoinEntryClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateRejoinEntryClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_rejoin_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateRejoinEntryClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_rejoin_count"] = 0;
    expect(validateRejoinEntryClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["rejoin\u200b_count"] = 0;
    expect(validateRejoinEntryClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒejoin_count"] = 0;
    expect(validateRejoinEntryClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateRejoinEntryClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateRejoinEntryClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateRejoinEntryClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateRejoinEntryClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "重新加入聚合数据";
    expect(validateRejoinEntryClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateRejoinEntryClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateRejoinEntryClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateRejoinEntryClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateRejoinEntryClaim(c).ok).toBe(true);
    expect(rejoinEntryLayout(c)).toEqual([]);
    expect(rejoinEntrySummary(c)).toBe("");
    expect(rejoinEntryLayout(null)).toEqual([]);
    expect(rejoinEntrySummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitRejoinEntry({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitRejoinEntry({ rejoinCount: 1 }).ok).toBe(false);
    expect(planCockpitRejoinEntry({ cooldownRemainingDays: 1 }).ok).toBe(false);
    expect(planCockpitRejoinEntry({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitRejoinEntry({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitRejoinEntry(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitRejoinEntry(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitRejoinEntry({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });
});
