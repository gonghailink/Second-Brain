import { describe, expect, it } from "vitest";
import {
  currentMarkAllReadClaim,
  planCockpitMarkAllRead,
  markAllReadEnabledPct,
  markAllReadLayout,
  markAllReadSummary,
  validateMarkAllReadClaim,
} from "../../src/lib/cockpit-mark-all-read-core";

const clone = () => structuredClone(currentMarkAllReadClaim()) as any;

describe("cockpit-mark-all-read-core", () => {
  it("current claim valid, layout overview only, pct null, summary", () => {
    const c = currentMarkAllReadClaim();
    expect(validateMarkAllReadClaim(c).ok).toBe(true);
    expect(markAllReadLayout(c)).toEqual([["overview"]]);
    expect(markAllReadEnabledPct(c)).toBeNull();
    expect(markAllReadSummary(c)).toContain("暂无可标记消息");
    expect(markAllReadSummary(c)).toContain("真建仓待点头");
  });

  it("tiers/cycles/columns boundaries", () => {
    for (const tier of ["free", "entry", "mid", "high"]) {
      const c = clone(); c.tier = tier;
      expect(validateMarkAllReadClaim(c).ok).toBe(true);
    }
    for (const billing_cycle of
      ["monthly", "quarterly", "semiannual", "annual"]) {
      const c = clone(); c.billing_cycle = billing_cycle;
      expect(validateMarkAllReadClaim(c).ok).toBe(true);
    }
    const c = clone(); c.columns = 4;
    expect(validateMarkAllReadClaim(c).ok).toBe(true);
    const bad = clone(); bad.columns = 5;
    expect(validateMarkAllReadClaim(bad).ok).toBe(false);
    const badTier = clone(); badTier.tier = "FREE";
    expect(validateMarkAllReadClaim(badTier).ok).toBe(false);
  });

  it("rejects fake numbers", () => {
    for (const v of ["3", Number.NaN, Infinity, true, 1.5, -1, 10000]) {
      const c = clone(); c.unread_message_count = v;
      expect(validateMarkAllReadClaim(c).ok).toBe(false);
    }
  });

  it("rejects non-boolean and unknown tier/cycle", () => {
    const c = clone(); c.enabled = "yes";
    expect(validateMarkAllReadClaim(c).ok).toBe(false);
    const d = clone(); d.tier = "vip";
    expect(validateMarkAllReadClaim(d).ok).toBe(false);
    const e = clone(); e.billing_cycle = "weekly";
    expect(validateMarkAllReadClaim(e).ok).toBe(false);
  });

  it("counts before creation / without active rejected", () => {
    const c = clone();
    c.unread_message_count = 1; c.message_count = 1;
    c.system_unread_count = 1;
    c.sections[0].badge_count = 1;
    expect(validateMarkAllReadClaim(c).defects)
      .toContain("counts-before-creation");
    const d = clone(); d.mark_all_read_active = true;
    expect(validateMarkAllReadClaim(d).defects)
      .toContain("active-before-creation");
  });

  it("count reconciliation: unread+read, system+team=unread, max", () => {
    const c = clone();
    // warehouse pinned false, so any nonzero counts rejected;
    // mismatch defects must also surface
    c.unread_message_count = 2; c.read_message_count = 1;
    c.message_count = 9; c.system_unread_count = 1;
    c.team_unread_count = 0; c.sections[0].badge_count = 2;
    const v = validateMarkAllReadClaim(c);
    expect(v.defects).toContain("message-counts-mismatch");
    expect(v.defects).toContain("unread-kind-counts-mismatch");
    const m = clone(); m.batch_marked_count = 1;
    expect(validateMarkAllReadClaim(m).defects)
      .toContain("batch-marked-exceeds-read");
    const d = clone(); d.max_messages = 0;
    expect(validateMarkAllReadClaim(d).ok).toBe(false);
  });

  it("period/threshold reconciliation", () => {
    const c = clone(); c.days_remaining = 31;
    expect(validateMarkAllReadClaim(c).defects)
      .toContain("days-remaining-exceeds-period");
    const d = clone(); d.warning_threshold_pct = 95;
    expect(validateMarkAllReadClaim(d).defects)
      .toContain("warning-not-below-critical");
  });

  it("pinned lifecycle/delivery flags", () => {
    for (const k of [
      "payment_opened", "warehouse_created", "immediate_downgrade",
      "delete_on_over_limit", "overage_billing_opened", "auto_charge",
      "mark_read_opened", "mark_all_read_opened",
      "email_sending_opened", "sms_sending_opened",
      "push_sending_opened", "undo_opened",
    ]) {
      const c = clone(); c[k] = true;
      expect(validateMarkAllReadClaim(c).ok).toBe(false);
    }
    for (const k of [
      "configurable", "membership_in_payment",
      "real_creation_requires_james_nod", "downgrade_after_grace",
      "data_retained_in_grace", "confirmation_required",
    ]) {
      const c = clone(); c[k] = false;
      expect(validateMarkAllReadClaim(c).ok).toBe(false);
    }
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 9],
    ] as const) {
      const c = clone(); c[k] = v;
      expect(validateMarkAllReadClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys", () => {
    const missing = clone(); delete missing.tier;
    expect(validateMarkAllReadClaim(missing).ok).toBe(false);
    const extra = clone(); extra.extra_key = 1;
    expect(validateMarkAllReadClaim(extra).ok).toBe(false);
    const homo = clone(); homo["тier"] = "free";
    expect(validateMarkAllReadClaim(homo).ok).toBe(false);
    const zw = clone(); zw["tier\u200b"] = "free";
    expect(validateMarkAllReadClaim(zw).ok).toBe(false);
    const fw = clone(); fw["ｔier"] = "free";
    expect(validateMarkAllReadClaim(fw).ok).toBe(false);
    const sym = clone(); sym[Symbol("x")] = 1;
    expect(validateMarkAllReadClaim(sym).ok).toBe(false);
    const entry = clone(); entry.sections[0]["ԁadge_count"] = 0;
    expect(validateMarkAllReadClaim(entry).ok).toBe(false);
  });

  it("section order/labels/overview visible/history grey/badge", () => {
    const c = clone();
    [c.sections[1], c.sections[2]] = [c.sections[2], c.sections[1]];
    expect(validateMarkAllReadClaim(c).ok).toBe(false);
    const d = clone(); d.sections[0].label_zh = "总览";
    expect(validateMarkAllReadClaim(d).ok).toBe(false);
    const e = clone(); e.sections[0].available = false;
    expect(validateMarkAllReadClaim(e).defects)
      .toContain("overview-entry-hidden");
    const f = clone(); f.sections[3].available = true;
    expect(validateMarkAllReadClaim(f).defects)
      .toContain("history-entry-opened-claimed");
    const g = clone(); g.sections[0].badge_count = 5;
    expect(validateMarkAllReadClaim(g).defects)
      .toContain("overview-badge-mismatch");
  });

  it("non-object fail-closed, disabled/hidden empty", () => {
    for (const v of [null, 42, "x", []]) {
      expect(validateMarkAllReadClaim(v).ok).toBe(false);
    }
    const c = clone(); c.enabled = false;
    expect(markAllReadLayout(c)).toEqual([]);
    expect(markAllReadSummary(c)).toBe("");
    const d = clone(); d.show_mark_all_read = false;
    expect(markAllReadLayout(d)).toEqual([]);
  });

  it("plan strict + reducedMotion", () => {
    const p = planCockpitMarkAllRead({ tier: "mid", columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.facade_ready).toBe(false);
    }
    expect(planCockpitMarkAllRead({ tier: "vip" } as any).ok)
      .toBe(false);
    expect(planCockpitMarkAllRead({ "тier": "free" } as any).ok)
      .toBe(false);
    const r = planCockpitMarkAllRead({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.summary_zh).toContain("静止");
  });
});
