import { describe, expect, it } from "vitest";
import {
  adminSetTierValue,
  defaultTierConfig,
  effectiveTierValues,
  planPackageFourTierWithConfig,
  validateTierConfig,
} from "../../src/lib/membership-tier-config-core";

const set = (cfg: any, field: string, value: number | null, extra: any = {}) =>
  adminSetTierValue(cfg, {
    actor_is_admin: true, actor: "owner", field, value,
    at: "2026-12-23T16:30:00+08:00", reason: "掌舵人令数值可设置", ...extra,
  });

describe("membership tier numeric config (all values admin-settable)", () => {
  it("defaults are the current four tiers, price=null, sellable=0", () => {
    const c = defaultTierConfig();
    expect(c.tiers.free).toMatchObject({ iot_device_quota: 0, group_quota: 0, data_source_quota: 0, monthly_cents: 0 });
    expect(c.tiers.entry.storage_quota_bytes).toBe(300 * 1024 * 1024);
    expect(c.tiers.entry).toMatchObject({ iot_device_quota: 2, data_source_quota: 1, monthly_cents: null });
    expect(c.tiers.medium).toMatchObject({ iot_device_quota: 5, group_quota: 1, monthly_cents: null });
    expect(c.tiers.advanced).toMatchObject({ iot_device_quota: 100, group_quota: 10, data_source_quota: null, monthly_cents: null });
    expect(c.sellable).toBe(0);
    expect(validateTierConfig(c).ok).toBe(true);
    const plan = planPackageFourTierWithConfig(c) as any;
    expect(plan.price).toBeNull();
    expect(plan.tiers[2].iot_device_quota).toBe(5);
  });

  it("admin can set capacity/devices/groups/sources/price, audited", () => {
    let c: any = defaultTierConfig();
    for (const [f, v] of [
      ["medium:iot_device_quota", 8],
      ["medium:storage_quota_bytes", 2 * 1024 * 1024 * 1024],
      ["entry:data_source_quota", 2],
      ["advanced:group_quota", 20],
      ["medium:monthly_cents", 2500],
    ] as const) {
      const r = set(c, f, v);
      expect(r.ok, f).toBe(true);
      if (r.ok) c = r.config;
    }
    expect(c.version).toBe(5);
    expect(c.audit).toHaveLength(5);
    expect(c.audit[0]).toMatchObject({ field: "medium:iot_device_quota", old_value: 5, new_value: 8, actor: "owner" });
    expect(validateTierConfig(c).ok).toBe(true);
    const plan = planPackageFourTierWithConfig(c) as any;
    expect(plan.tiers[2].iot_device_quota).toBe(8);
    expect(plan.tiers[2].price_cents).toBe(2500);
    expect(plan.price).toBeNull(); // other paid tiers unset
    expect(plan.purchasable).toBe(false);
  });

  it("non-admin, unknown field, invalid value, free price, superset break all refused", () => {
    const c = defaultTierConfig();
    expect(set(c, "medium:iot_device_quota", 8, { actor_is_admin: false }).ok).toBe(false);
    expect(set(c, "medium:nope", 8).ok).toBe(false);
    expect(set(c, "medium:iot_device_quota", -1).ok).toBe(false);
    expect(set(c, "medium:iot_device_quota", 2.5).ok).toBe(false);
    expect(set(c, "free:monthly_cents", 100).ok).toBe(false);
    // medium devices below entry (2) breaks superset monotonicity
    expect(set(c, "medium:iot_device_quota", 1).ok).toBe(false);
    // entry storage above medium breaks monotonicity
    expect(set(c, "entry:storage_quota_bytes", 5 * 1024 * 1024 * 1024).ok).toBe(false);
    expect(set(c, "medium:iot_device_quota", 8, { reason: "" }).ok).toBe(false);
  });

  it("tampered config fails validation (audit replay)", () => {
    const r = set(defaultTierConfig(), "medium:iot_device_quota", 8);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const tampered = JSON.parse(JSON.stringify(r.config));
    tampered.tiers.medium.iot_device_quota = 999;
    expect(validateTierConfig(tampered).ok).toBe(false);
  });

  it("old users never shrink: grandfathered values win, price locked low", () => {
    const before = defaultTierConfig().tiers.medium;
    const r = set(defaultTierConfig(), "medium:iot_device_quota", 3);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const eff = effectiveTierValues(r.config, "medium", { ...before, monthly_cents: 2000 });
    expect(eff.iot_device_quota).toBe(5); // not shrunk to 3
    expect(eff.storage_quota_bytes).toBe(before.storage_quota_bytes);
    const r2 = set(r.config, "medium:monthly_cents", 3000);
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    expect(effectiveTierValues(r2.config, "medium", { ...before, monthly_cents: 2000 }).monthly_cents).toBe(2000);
    // new users get current config
    expect(effectiveTierValues(r2.config, "medium", null).iot_device_quota).toBe(3);
  });
});

describe("tier config integrity hardening", () => {
  it("ghost keys, backdated/no-op audit, extra-colon field all refused", () => {
    const r = set(defaultTierConfig(), "medium:iot_device_quota", 8);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const ghostTier = JSON.parse(JSON.stringify(r.config));
    ghostTier.tiers.medium.ghost_quota = 999;
    expect(validateTierConfig(ghostTier).ok).toBe(false);
    const ghostTop = JSON.parse(JSON.stringify(r.config));
    ghostTop.ghost = true;
    expect(validateTierConfig(ghostTop).ok).toBe(false);
    const ghostAudit = JSON.parse(JSON.stringify(r.config));
    ghostAudit.audit[0].ghost = 1;
    expect(validateTierConfig(ghostAudit).ok).toBe(false);
    const blankActor = JSON.parse(JSON.stringify(r.config));
    blankActor.audit[0].actor = "   ";
    expect(validateTierConfig(blankActor).ok).toBe(false);
    const badTime = JSON.parse(JSON.stringify(r.config));
    badTime.audit[0].at = "not-a-time";
    expect(validateTierConfig(badTime).ok).toBe(false);
    // no-op set refused, does not bump version/audit
    expect(set(r.config, "medium:iot_device_quota", 8).ok).toBe(false);
    // extra colon segment refused
    expect(set(r.config, "medium:iot_device_quota:extra", 9).ok).toBe(false);
    // backdated second change refused
    expect(set(r.config, "medium:iot_device_quota", 9, { at: "2026-12-23T16:29:00+08:00" }).ok).toBe(false);
    // same-or-later timestamp still works
    expect(set(r.config, "medium:iot_device_quota", 9, { at: "2026-12-23T16:31:00+08:00" }).ok).toBe(true);
  });
});

describe("tier config integrity: malformed types fail closed, never throw", () => {
  it("validate refuses non-string audit fields / malformed shapes without throwing", () => {
    const r = set(defaultTierConfig(), "medium:iot_device_quota", 8);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    for (const mutate of [
      (c: any) => { c.audit[0].actor = 123; },
      (c: any) => { c.audit[0].reason = {}; },
      (c: any) => { c.audit[0].field = 123; },
      (c: any) => { c.audit[0].at = 123; },
      (c: any) => { c.audit[0] = "medium:iot_device_quota"; },
      (c: any) => { c.tiers.medium = "8 devices"; },
      (c: any) => { c.audit = {}; },
      (c: any) => { c.version = "1"; },
    ]) {
      const c = JSON.parse(JSON.stringify(r.config));
      mutate(c);
      expect(() => validateTierConfig(c)).not.toThrow();
      expect(validateTierConfig(c).ok).toBe(false);
    }
    expect(validateTierConfig(null as any).ok).toBe(false);
    expect(validateTierConfig([] as any).ok).toBe(false);
  });

  it("admin set refuses malformed input without throwing", () => {
    const c = defaultTierConfig();
    expect(() => adminSetTierValue(c, null as any)).not.toThrow();
    expect(adminSetTierValue(c, null as any).ok).toBe(false);
    expect(set(c, 123 as any, 8).ok).toBe(false);
    expect(set(c, "medium:iot_device_quota", 8, { actor: 123 }).ok).toBe(false);
    expect(set(c, "medium:iot_device_quota", 8, { at: 123 }).ok).toBe(false);
    expect(set(c, "medium:iot_device_quota", 8, { reason: {} }).ok).toBe(false);
    expect(set(null as any, "medium:iot_device_quota", 8).ok).toBe(false);
  });

  it("effective values refuse invalid config / grandfathered snapshot", () => {
    const c = defaultTierConfig();
    const good = { ...c.tiers.medium, monthly_cents: 2000 };
    expect(effectiveTierValues(c, "medium", good).iot_device_quota).toBe(5);
    const tampered = JSON.parse(JSON.stringify(c));
    tampered.tiers.medium.iot_device_quota = 999; // silent edit, no audit
    expect(() => effectiveTierValues(tampered, "medium", null)).toThrow();
    expect(() => effectiveTierValues(c, "medium", { ...good, iot_device_quota: -1 })).toThrow();
    expect(() => effectiveTierValues(c, "medium", { ...good, monthly_cents: -5 })).toThrow();
    expect(() => effectiveTierValues(c, "medium", { ...good, ghost: 1 } as any)).toThrow();
    expect(() => effectiveTierValues(c, "nope" as any, null)).toThrow();
  });
});

describe("tier config integrity: strict audit time + safe-integer values", () => {
  it("loose/rolled/future audit timestamps refused, never lock later changes", () => {
    const c = defaultTierConfig();
    for (const at of [
      "2026-02-31T16:30:00+08:00", // nonexistent date, Date.parse rolls to Mar 3
      "2026-12-23", // no time/timezone
      "Dec 23 2026 16:30", // loose format
      "2026-12-23T16:30:00", // no timezone
      "2026-12-23T16:30:00+23:59", // impossible offset
      "2999-01-01T00:00:00Z", // future: would lock all later changes
    ]) {
      expect(set(c, "medium:iot_device_quota", 8, { at }).ok, at).toBe(false);
    }
    const r = set(c, "medium:iot_device_quota", 8);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const rolled = JSON.parse(JSON.stringify(r.config));
    rolled.audit[0].at = "2026-02-31T16:30:00+08:00";
    expect(validateTierConfig(rolled).ok).toBe(false);
    const future = JSON.parse(JSON.stringify(r.config));
    future.audit[0].at = "2999-01-01T00:00:00Z";
    expect(validateTierConfig(future).ok).toBe(false);
  });

  it("unsafe-integer numerics refused (precision-loss values never take effect)", () => {
    const c = defaultTierConfig();
    expect(set(c, "advanced:storage_quota_bytes", 1e21).ok).toBe(false);
    expect(set(c, "advanced:iot_device_quota", Number.MAX_SAFE_INTEGER + 1).ok).toBe(false);
    expect(set(c, "advanced:monthly_cents", 1e21).ok).toBe(false);
    const tampered = JSON.parse(JSON.stringify(c));
    tampered.tiers.advanced.storage_quota_bytes = 1e21;
    expect(validateTierConfig(tampered).ok).toBe(false);
    expect(() => effectiveTierValues(c, "advanced", {
      ...c.tiers.advanced, storage_quota_bytes: 1e21,
    })).toThrow();
  });
});

describe("tier config audit time strict + invalid plan fail-closed", () => {
  it("future / non-ISO / nonexistent-date / padded audit refused", () => {
    const c = defaultTierConfig();
    const now = Date.now();
    const future = new Date(now + 86400000).toISOString();
    expect(set(c, "medium:iot_device_quota", 8, { at: future }).ok).toBe(false);
    expect(set(c, "medium:iot_device_quota", 8, { at: "Dec 23 2026" }).ok).toBe(false);
    expect(set(c, "medium:iot_device_quota", 8, { at: "2026-02-31T10:00:00+08:00" }).ok).toBe(false);
    expect(set(c, "medium:iot_device_quota", 8, { at: " 2026-12-23T16:30:00+08:00 " }).ok).toBe(false);
    expect(set(c, "medium:iot_device_quota", 8, { actor: " owner " }).ok).toBe(false);
    const r = set(c, "medium:iot_device_quota", 8);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const bad = JSON.parse(JSON.stringify(r.config));
    bad.audit[0].at = future;
    expect(validateTierConfig(bad).ok).toBe(false);
  });
  it("plan nested data.source_quota follows config, never hardcoded 1", () => {
    // Top-level data_source_quota already follows the admin
    // config, but the nested data.source_quota stayed at the
    // package default (entry 1): admin sets entry to 3 sources
    // and the same plan contradicted itself; an invalid config
    // still leaked the hardcoded 1 while top-level nulled out.
    const r = set(defaultTierConfig(), "entry:data_source_quota", 3);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const plan = planPackageFourTierWithConfig(r.config) as any;
    for (const t of plan.tiers) {
      expect(t.data.source_quota, t.tier).toBe(t.data_source_quota);
    }
    expect(plan.tiers[1].data.source_quota).toBe(3);
    expect(plan.tiers[0].data.source_quota).toBe(0);
    expect(plan.tiers[3].data.source_quota).toBeNull(); // unlimited
    const bad: any = defaultTierConfig();
    bad.tiers.medium.iot_device_quota = 999; // silent edit
    const badPlan = planPackageFourTierWithConfig(bad) as any;
    expect(badPlan.config_valid).toBe(false);
    for (const t of badPlan.tiers) {
      expect(t.data.source_quota ?? null, t.tier).toBeNull();
    }
    expect(badPlan.price).toBeNull();
    expect(badPlan.sellable).toBe(0);
  });

  it("invalid config plan exposes no hardcoded quotas, price=null", () => {
    const bad: any = defaultTierConfig();
    bad.tiers.medium.iot_device_quota = 999; // silent edit
    const plan = planPackageFourTierWithConfig(bad) as any;
    expect(plan.config_valid).toBe(false);
    expect(plan.price).toBeNull();
    expect(plan.purchasable).toBe(false);
    for (const t of plan.tiers) {
      expect(t.iot_device_quota ?? null).toBeNull();
      expect(t.storage_quota_bytes ?? null).toBeNull();
      expect(t.price_cents).toBeNull();
    }
  });
});

describe("tier config timestamp: real offsets + finite validation clock", () => {
  it("fake negative offsets beyond -12:00 refused, -12:00 accepted", () => {
    const c = defaultTierConfig();
    for (const at of [
      "2026-12-22T16:30:00-12:01",
      "2026-12-22T16:30:00-13:00",
      "2026-12-22T16:30:00-14:00",
    ]) {
      expect(set(c, "medium:iot_device_quota", 8, { at }).ok, at).toBe(false);
    }
    expect(set(c, "medium:iot_device_quota", 8, {
      at: "2026-12-22T16:30:00-12:00",
    }).ok).toBe(true);
  });

  it("non-finite validation clock never bypasses the future gate", () => {
    const r = set(defaultTierConfig(), "medium:iot_device_quota", 8);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const future = JSON.parse(JSON.stringify(r.config));
    future.audit[0].at = "2999-01-01T00:00:00Z";
    for (const nowMs of [NaN, Infinity, -Infinity]) {
      expect(validateTierConfig(future, nowMs).ok).toBe(false);
      expect(validateTierConfig(r.config, nowMs).ok).toBe(false);
    }
  });
});

describe("tier config audit attribution: no control chars, bounded length", () => {
  it("actor/reason with control chars or overlong refused at write", () => {
    const c = defaultTierConfig();
    for (const extra of [
      { actor: "own\ner" }, { actor: "own\ter" }, { reason: "改\n数值" },
      { reason: "改\u0000数值" }, { actor: "a".repeat(501) },
      { reason: "理".repeat(501) },
    ]) {
      expect(set(c, "medium:iot_device_quota", 8, extra).ok).toBe(false);
    }
    expect(set(c, "medium:iot_device_quota", 8, { reason: "理".repeat(500) }).ok).toBe(true);
  });

  it("stored audit with control-char or overlong attribution fails validation", () => {
    const r = set(defaultTierConfig(), "medium:iot_device_quota", 8);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    for (const mutate of [
      (a: any) => { a.actor = "own\ner"; },
      (a: any) => { a.reason = "理".repeat(501); },
    ]) {
      const bad = JSON.parse(JSON.stringify(r.config));
      mutate(bad.audit[0]);
      expect(validateTierConfig(bad).ok).toBe(false);
    }
  });
});

describe("tier config price monotonicity across unpriced middle tier", () => {
  it("entry priced above advanced with medium unpriced is refused", () => {
    const r1 = set(defaultTierConfig(), "entry:monthly_cents", 3000);
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    // medium still null: adjacent-only comparison would skip
    // entry(3000) vs advanced(1000) and let the inversion in.
    expect(set(r1.config, "advanced:monthly_cents", 1000).ok).toBe(false);
    const r2 = set(r1.config, "advanced:monthly_cents", 5000);
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    expect(set(r2.config, "medium:monthly_cents", 2000).ok).toBe(false);
    expect(set(r2.config, "medium:monthly_cents", 6000).ok).toBe(false);
    expect(set(r2.config, "medium:monthly_cents", 4000).ok).toBe(true);
  });
});

describe("tier config audit signature: no invisible/bidi spoofing chars", () => {
  it("actor/reason with bidi, zero-width, C1 or soft-hyphen chars refused at write", () => {
    const c = defaultTierConfig();
    for (const extra of [
      { actor: "own\u202eer" }, { actor: "own\u200ber" },
      { actor: "\ufeffowner" }, { actor: "own\u2066er\u2069" },
      { actor: "own\u0085er" }, { reason: "改\u00ad数值" },
      { reason: "改\u061c数值" }, { actor: "own\u200fer" },
    ]) {
      expect(set(c, "medium:iot_device_quota", 8, extra).ok).toBe(false);
    }
    // Ordinary Chinese/ASCII signature still passes.
    expect(set(c, "medium:iot_device_quota", 8, { actor: "掌舵人 owner-1" }).ok).toBe(true);
  });

  it("stored audit with spoofing signature fails validation", () => {
    const r = set(defaultTierConfig(), "medium:iot_device_quota", 8);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    for (const mutate of [
      (a: any) => { a.actor = "own\u202eer"; },
      (a: any) => { a.reason = "改\u200b数值"; },
    ]) {
      const bad = JSON.parse(JSON.stringify(r.config));
      mutate(bad.audit[0]);
      expect(validateTierConfig(bad).ok).toBe(false);
    }
  });
});

describe("tier config audit signature: canonical form, no blank/tag spoofing", () => {
  it("non-NFC, blank-rendering, tag/variation-selector or lone-surrogate signature refused at write", () => {
    const c = defaultTierConfig();
    for (const extra of [
      // Decomposed accent renders identical to composed "café"
      // but is different bytes: two signatures, one display.
      { actor: "cafe\u0301" },
      { actor: "own\u3164er" }, // Hangul filler, renders blank
      { actor: "own\u2800er" }, // braille blank
      { actor: "own\u034fer" }, // combining grapheme joiner
      { reason: "改\ufe0f数值" }, // variation selector
      { actor: "own\ud800er" }, // lone surrogate, mangles in storage
      { actor: "own\u{E0041}er" }, // invisible tag character
    ]) {
      expect(set(c, "medium:iot_device_quota", 8, extra).ok).toBe(false);
    }
    // Composed form and ordinary emoji signature still pass.
    expect(set(c, "medium:iot_device_quota", 8, { actor: "caf\u00e9 掌舵人" }).ok).toBe(true);
  });

  it("stored audit with non-canonical signature fails validation", () => {
    const r = set(defaultTierConfig(), "medium:iot_device_quota", 8);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    for (const mutate of [
      (a: any) => { a.actor = "cafe\u0301"; },
      (a: any) => { a.reason = "改\u3164数值"; },
    ]) {
      const bad = JSON.parse(JSON.stringify(r.config));
      mutate(bad.audit[0]);
      expect(validateTierConfig(bad).ok).toBe(false);
    }
  });
});
