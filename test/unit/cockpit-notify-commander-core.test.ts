import { describe, expect, it } from "vitest";
import {
  currentNotifyCommanderClaim,
  planCockpitNotifyCommander,
  notifyCommanderEnabledPct,
  notifyCommanderLayout,
  notifyCommanderSummary,
  validateNotifyCommanderClaim,
} from "../../src/lib/cockpit-notify-commander-core";

const clone = () => structuredClone(currentNotifyCommanderClaim()) as any;

describe("cockpit-notify-commander-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentNotifyCommanderClaim();
    expect(validateNotifyCommanderClaim(c).ok).toBe(true);
    expect(notifyCommanderLayout(c)).toEqual([["overview"]]);
    expect(notifyCommanderEnabledPct(c)).toBeNull();
    expect(notifyCommanderSummary(c)).toContain("暂无通知记录");
    expect(notifyCommanderSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateNotifyCommanderClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateNotifyCommanderClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateNotifyCommanderClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateNotifyCommanderClaim(bad).ok).toBe(false);
    const w = clone(); w.review_window_days = 365;
    expect(validateNotifyCommanderClaim(w).ok).toBe(true);
    const wbad = clone(); wbad.review_window_days = 366;
    expect(validateNotifyCommanderClaim(wbad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateNotifyCommanderClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.notified_count = v;
      expect(validateNotifyCommanderClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateNotifyCommanderClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateNotifyCommanderClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateNotifyCommanderClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.notified_count = 1; c.notify_count = 1;
    c.system_notify_count = 1;
    c.sections[0].badge_count = 0;
    expect(validateNotifyCommanderClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.notify_active = true;
    expect(validateNotifyCommanderClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: passed+flagged, system+team=notify, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.notified_count = 2; c.pending_count = 1;
    c.notify_count = 9; c.system_notify_count = 0;
    c.team_notify_count = 0; c.sections[0].badge_count = 1;
    const v = validateNotifyCommanderClaim(c);
    expect(v.defects).toContain("notify-counts-mismatch");
    expect(v.defects).toContain("notify-kind-counts-mismatch");
    const m = clone(); m.archived_notify_count = 1;
    expect(validateNotifyCommanderClaim(m).defects)
      .toContain("archived-notify-exceeds-notify");
    const d = clone(); d.max_notify = 0;
    expect(validateNotifyCommanderClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateNotifyCommanderClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateNotifyCommanderClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "permanent_delete_opened", "clear_notify_opened", "export_notify_opened", "delete_notify_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "notify_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateNotifyCommanderClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
      "notify_trail_required", "notify_immutable", "commander_notification_required", "commander_ack_required", "commander_ack_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateNotifyCommanderClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateNotifyCommanderClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateNotifyCommanderClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateNotifyCommanderClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateNotifyCommanderClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateNotifyCommanderClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateNotifyCommanderClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateNotifyCommanderClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateNotifyCommanderClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/notify grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateNotifyCommanderClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateNotifyCommanderClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateNotifyCommanderClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateNotifyCommanderClaim(f).defects)
      .toContain("notify-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateNotifyCommanderClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateNotifyCommanderClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(notifyCommanderLayout(c)).toEqual([]);
    expect(notifyCommanderSummary(c)).toBe("");
    const d = clone(); d.show_notify = false;
    expect(notifyCommanderLayout(d)).toEqual([]);
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitNotifyCommander({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitNotifyCommander({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitNotifyCommander({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitNotifyCommander({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
