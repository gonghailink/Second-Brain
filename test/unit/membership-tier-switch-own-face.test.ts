import { describe, expect, it } from "vitest";
import {
  adminSetTierSwitches,
  defaultTierSwitchConfig,
  validateTierSwitchConfig,
  type TierSwitchConfig,
} from "../../src/lib/membership-tier-switch-core";

const AT = "2026-12-27T06:40:00.000Z";
const addAll = (extra: string) =>
  ["free", "entry", "medium", "advanced"].map((tier) => ({
    tier,
    switches: [
      ...defaultTierSwitchConfig().tiers[tier as "free"], extra,
    ],
  }));
const cleanInput = () => ({
  actor_is_admin: true, actor: "root", changes: addAll("task_center"),
  at: AT, reason: "画布改开关",
});
const savedConfig = (): TierSwitchConfig => {
  const r = adminSetTierSwitches(defaultTierSwitchConfig(), cleanInput());
  if (!r.ok) throw new Error("setup");
  return r.config;
};

describe("tier switch own face", () => {
  it("inherited admin/sellable never impersonate, ghost keys refuse", () => {
    const c = defaultTierSwitchConfig();
    // Inherited actor_is_admin + ghost own key balancing the
    // old exactKeys count: not an admin save.
    const forged = Object.create({ actor_is_admin: true });
    Object.assign(forged, {
      actor: "root", changes: addAll("task_center"),
      at: AT, reason: "x", price: null,
    });
    expect(adminSetTierSwitches(c, forged))
      .toEqual({ ok: false, reason: "input_invalid" });
    const forgedBare = Object.create({ actor_is_admin: true });
    Object.assign(forgedBare, {
      actor: "root", changes: addAll("task_center"),
      at: AT, reason: "x",
    });
    expect(adminSetTierSwitches(c, forgedBare))
      .toEqual({ ok: false, reason: "input_invalid" });
    // Inherited sellable:0 + ghost price is not producer shape.
    const cfg = Object.create({ sellable: 0 });
    Object.assign(cfg, {
      version: c.version, tiers: c.tiers, audit: c.audit, price: 100,
    });
    expect(validateTierSwitchConfig(cfg))
      .toEqual({ ok: false, reason: "config_shape_invalid" });
    // Inherited tier row / audit entry field likewise.
    const tiersForged = Object.create({ free: c.tiers.free });
    Object.assign(tiersForged, {
      entry: c.tiers.entry, medium: c.tiers.medium,
      advanced: c.tiers.advanced, price: null,
    });
    expect(validateTierSwitchConfig({ ...c, tiers: tiersForged }).ok)
      .toBe(false);
    const saved = savedConfig();
    const entryForged = Object.create({ seq: 1 });
    const { seq: _seq, ...rest } = saved.audit[0];
    Object.assign(entryForged, rest, { price: null });
    const auditForged = [entryForged, ...saved.audit.slice(1)];
    expect(validateTierSwitchConfig({ ...saved, audit: auditForged }))
      .toEqual({ ok: false, reason: "audit_entry_invalid" });
  });

  it("ghost/hidden/symbol/null/array/throwing shapes refuse named", () => {
    const c = defaultTierSwitchConfig();
    const ghost = { ...cleanInput(), sellable: 1 };
    expect(adminSetTierSwitches(c, ghost as never))
      .toEqual({ ok: false, reason: "input_invalid" });
    const hidden = cleanInput();
    Object.defineProperty(hidden, "actor_is_admin",
      { value: true, enumerable: false });
    expect(adminSetTierSwitches(c, hidden))
      .toEqual({ ok: false, reason: "input_invalid" });
    const sym = { ...cleanInput(), [Symbol("s")]: 1 };
    expect(adminSetTierSwitches(c, sym as never))
      .toEqual({ ok: false, reason: "input_invalid" });
    expect(adminSetTierSwitches(c, null as never))
      .toEqual({ ok: false, reason: "input_invalid" });
    expect(adminSetTierSwitches(c, [] as never))
      .toEqual({ ok: false, reason: "input_invalid" });
    const throwing = cleanInput();
    Object.defineProperty(throwing, "actor", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(adminSetTierSwitches(c, throwing))
      .toEqual({ ok: false, reason: "input_invalid" });
    // Sparse / ghost-carrying switch lists and changes refuse.
    const sparse = cleanInput();
    sparse.changes = [{ tier: "free", switches: new Array(2) as never }];
    expect(adminSetTierSwitches(c, sparse))
      .toEqual({ ok: false, reason: "switches_invalid" });
    const ghostList = [...c.tiers.free, "task_center"] as never[];
    (ghostList as unknown as Record<string, unknown>).price = 1;
    const ghostChange = cleanInput();
    ghostChange.changes = [{ tier: "free", switches: ghostList as never }];
    expect(adminSetTierSwitches(c, ghostChange))
      .toEqual({ ok: false, reason: "switches_invalid" });
    const sparseChanges = cleanInput();
    sparseChanges.changes = new Array(2) as never;
    expect(adminSetTierSwitches(c, sparseChanges).ok).toBe(false);
    // Throwing config getter refuses, never crashes validate.
    const cfgThrowing = { ...c };
    Object.defineProperty(cfgThrowing, "tiers", {
      enumerable: true,
      get() { throw new Error("boom"); },
    });
    expect(validateTierSwitchConfig(cfgThrowing))
      .toEqual({ ok: false, reason: "config_shape_invalid" });
  });

  it("flipping getters read once; clean astral shape lands sellable=0", () => {
    const c = defaultTierSwitchConfig();
    let changesReads = 0;
    const flipping = {
      actor_is_admin: true, actor: "root🚀", at: AT,
      reason: "画布改开关🚀",
      get changes() {
        changesReads++;
        return changesReads === 1 ? addAll("task_center") : [];
      },
    };
    const r = adminSetTierSwitches(c, flipping);
    expect(r.ok).toBe(true);
    expect(changesReads).toBe(1);
    if (r.ok) {
      expect(r.config.sellable).toBe(0);
      expect(r.config.audit[0].actor).toBe("root🚀");
      expect(JSON.stringify(r.config)).not.toContain("\uFFFD");
      expect(validateTierSwitchConfig(r.config).ok).toBe(true);
    }
    let freeReads = 0;
    const tiersFlipping = {
      entry: c.tiers.entry, medium: c.tiers.medium,
      advanced: c.tiers.advanced,
      get free() {
        freeReads++;
        return freeReads === 1 ? c.tiers.free : [];
      },
    };
    expect(validateTierSwitchConfig(
      { ...c, tiers: tiersFlipping } as never).ok).toBe(true);
    expect(freeReads).toBe(1);
    // Reserved switches still refuse on the snapshot judged.
    expect(adminSetTierSwitches(c, {
      ...cleanInput(), changes: addAll("matrix_group_chat"),
    })).toEqual({ ok: false, reason: "reserved_switch" });
  });
});
