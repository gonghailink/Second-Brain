import { describe, expect, it } from "vitest";
import {
  currentEventEntryClaim,
  eventEntryLayout,
  eventEntrySummary,
  planCockpitEventEntry,
  validateEventEntryClaim,
} from "../../src/lib/cockpit-event-entry-core";

const good = () => structuredClone(currentEventEntryClaim());

describe("cockpit-event-entry-core strict validation", () => {
  it("current claim passes, available layout and summary", () => {
    expect(validateEventEntryClaim(good()).ok).toBe(true);
    expect(eventEntryLayout(good())).toEqual([
      ["event-overview", "event-list"], ["event-detail"],
    ]);
    expect(eventEntrySummary(good())).toContain("暂无事件入口记录");
    expect(eventEntrySummary(good())).toContain("确认未开通事件入口须提前提醒不罚不静默续期");
    expect(eventEntrySummary(good())).toContain("未定价未开卖");
  });

  it("boundary columns/badge, four tiers and cycles pass", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = good(); c.selected_tier = tier;
      expect(validateEventEntryClaim(c).ok).toBe(true);
    }
    for (const cycle of ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = good(); c.billing_cycle = cycle;
      expect(validateEventEntryClaim(c).ok).toBe(true);
    }
    const c = good(); c.columns = 4; c.sections[0].badge_count = 999;
    expect(validateEventEntryClaim(c).ok).toBe(true);
    const d = good(); d.columns = 1;
    expect(eventEntryLayout(d)).toEqual([
      ["event-overview"], ["event-list"], ["event-detail"],
    ]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateEventEntryClaim(c).ok).toBe(false);
    }
    for (const key of ["event_entry_count", "notice_event_entry_count", "aggregate_event_entry_count", "pending_event_entry_count", "completed_event_entry_count"] as const) {
      for (const bad of [-1, 10000, 2.5, "3", true, null]) {
        const c = good(); c[key] = bad as never;
        expect(validateEventEntryClaim(c).ok).toBe(false);
      }
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.reminder_lead_days = bad as never;
      expect(validateEventEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 91, 2.5, "7", true, null]) {
      const c = good(); c.reminder_interval_days = bad as never;
      expect(validateEventEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 31, 2.5, "7", true, null]) {
      const c = good(); c.grace_days = bad as never;
      expect(validateEventEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 29, 31, "30", true, null]) {
      const c = good(); c.recovery_window_days = bad as never;
      expect(validateEventEntryClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean and unknown tier/cycle/section rejected", () => {
    for (const bad of ["true", 1, null]) {
      const c = good(); c.enabled = bad as never;
      expect(validateEventEntryClaim(c).ok).toBe(false);
      const d = good(); d.sections[0].available = bad as never;
      expect(validateEventEntryClaim(d).ok).toBe(false);
    }
    const a = good(); a.selected_tier = "FREE";
    expect(validateEventEntryClaim(a).ok).toBe(false);
    const b = good(); b.billing_cycle = "yearly";
    expect(validateEventEntryClaim(b).ok).toBe(false);
    const e = good(); e.active_section = "event-entry-x";
    expect(validateEventEntryClaim(e).ok).toBe(false);
  });

  it("confirm grey-lock, active grey and empty event-entry rejected", () => {
    const a = good(); a.sections[3].available = true;
    expect(validateEventEntryClaim(a).ok).toBe(false);
    const b = good(); b.active_section = "confirm-event";
    expect(validateEventEntryClaim(b).ok).toBe(false);
    const c = good(); c.active_section = "event-detail";
    expect(validateEventEntryClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].available = false;
    expect(validateEventEntryClaim(d).ok).toBe(false);
  });

  it("counts and days pinned zero before open", () => {
    for (const key of [
      "event_entry_count", "notice_event_entry_count", "aggregate_event_entry_count",
      "pending_event_entry_count", "completed_event_entry_count",
      "reminder_lead_days", "reminder_interval_days", "grace_days",
    ] as const) {
      const c = good(); c[key] = 1;
      const v = validateEventEntryClaim(c);
      expect(v.ok).toBe(false);
      expect(v.defects.join(",")).toContain("claimed-before-open");
    }
  });

  it("pinned true/false flags rejected when flipped", () => {
    for (const key of [
      "membership_in_payment", "configurable",
      "event_entry_visible", "reminder_before_event", "consent_revocable",
      "fresh_consent_required", "no_penalty_on_event_entry",
      "no_dark_pattern", "explicit_opt_in",
      "default_off", "export_offered",
    ] as const) {
      const c = good(); c[key] = false as never;
      expect(validateEventEntryClaim(c).ok).toBe(false);
      const d = good(); d[key] = "true" as never;
      expect(validateEventEntryClaim(d).ok).toBe(false);
    }
    for (const key of [
      "settings_opened", "settings_saved", "settings_applied",
      "event_entry_opened", "event_entry_applied", "notice_event_entry_applied",
      "aggregate_event_entry_applied", "external_event_entry_sent",
      "email_event_entry_sent", "sms_event_entry_sent", "push_event_entry_sent",
      "sharing_opened", "aggregate_collection_opened",
      "blanket_consent", "raw_data_sold", "raw_data_screened",
      "admin_sees_raw", "event_entry_bypass_enabled", "auto_event_entry_enabled",
      "silent_consent_renewal_enabled", "inapp_delivery_opened",
      "checkout_open", "payment_opened", "auto_renew",
      "card_details_in_chat",
    ] as const) {
      const c = good(); c[key] = true as never;
      expect(validateEventEntryClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true as never;
    expect(validateEventEntryClaim(a).ok).toBe(false);
    const b = good(); b.accepted = true as never;
    expect(validateEventEntryClaim(b).ok).toBe(false);
    const c = good(); c.purchasable = true as never;
    expect(validateEventEntryClaim(c).ok).toBe(false);
    const d = good(); d.price = 0 as never;
    expect(validateEventEntryClaim(d).ok).toBe(false);
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/Symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.event_entry_count;
    expect(validateEventEntryClaim(a).ok).toBe(false);
    const b = good() as unknown as Record<string, unknown>;
    b.extra_key = 1;
    expect(validateEventEntryClaim(b).ok).toBe(false);
    // Cyrillic т in accepted, Cyrillic ԁ in pending_event_entry_count
    const c = good() as unknown as Record<string, unknown>;
    c["accep\u0442ed"] = false;
    expect(validateEventEntryClaim(c).ok).toBe(false);
    const d = good() as unknown as Record<string, unknown>;
    d["pen\u0501ing_event_entry_count"] = 0;
    expect(validateEventEntryClaim(d).ok).toBe(false);
    const e = good() as unknown as Record<string, unknown>;
    e["review\u200b_count"] = 0;
    expect(validateEventEntryClaim(e).ok).toBe(false);
    const f = good() as unknown as Record<string, unknown>;
    f["ｒeminder_count"] = 0;
    expect(validateEventEntryClaim(f).ok).toBe(false);
    const g = good();
    (g.sections[0] as unknown as Record<string, unknown>)["badge_coun\u0442"] = 0;
    expect(validateEventEntryClaim(g).ok).toBe(false);
    const h = good() as unknown as Record<PropertyKey, unknown>;
    h[Symbol("ghost")] = 0;
    expect(validateEventEntryClaim(h).ok).toBe(false);
    const i = good();
    (i.sections[0] as unknown as Record<PropertyKey, unknown>)[Symbol("ghost")] = 0;
    expect(validateEventEntryClaim(i).ok).toBe(false);
  });

  it("section order/labels/count pinned", () => {
    const a = good();
    [a.sections[0], a.sections[1]] = [a.sections[1], a.sections[0]];
    expect(validateEventEntryClaim(a).ok).toBe(false);
    const b = good(); b.sections[2].label_zh = "事件入口数据";
    expect(validateEventEntryClaim(b).ok).toBe(false);
    const c = good(); c.sections.pop();
    expect(validateEventEntryClaim(c).ok).toBe(false);
    const d = good(); d.sections[0].badge_count = 1000;
    expect(validateEventEntryClaim(d).ok).toBe(false);
  });

  it("non-object fail-closed and disabled empty", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      const v = validateEventEntryClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
    const c = good(); c.enabled = false;
    expect(validateEventEntryClaim(c).ok).toBe(true);
    expect(eventEntryLayout(c)).toEqual([]);
    expect(eventEntrySummary(c)).toBe("");
    expect(eventEntryLayout(null)).toEqual([]);
    expect(eventEntrySummary(null)).toBe("");
  });

  it("plan strict and reducedMotion", () => {
    const p = planCockpitEventEntry({ selectedTier: "mid", columns: 3 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.selected_tier).toBe("mid");
      expect(p.facade_ready).toBe(false);
      expect(p.accepted).toBe(false);
      expect(p.price).toBeNull();
      expect(p.summary_zh).toContain("未定价未开卖");
    }
    expect(planCockpitEventEntry({ eventEntryCount: 1 }).ok).toBe(false);
    expect(planCockpitEventEntry({ reminderLeadDays: 1 }).ok).toBe(false);
    expect(planCockpitEventEntry({ recoveryWindowDays: 7 }).ok).toBe(false);
    expect(planCockpitEventEntry({ selectedTier: "FREE" }).ok).toBe(false);
    expect(planCockpitEventEntry(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitEventEntry(
      { reducedMotion: "yes" } as never).ok).toBe(false);
    const r = planCockpitEventEntry({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
      expect(r.summary_zh).toContain("减少动态");
    }
  });
});
