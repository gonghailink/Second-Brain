import { describe, expect, it } from "vitest";
import {
  currentPasskeyEntryClaim, passkeyEntryLayout, passkeyEntrySummary,
  planCockpitPasskeyEntry, validatePasskeyEntryClaim,
} from "../../src/lib/cockpit-passkey-entry-core";

const base = () => structuredClone(currentPasskeyEntryClaim()) as any;

describe("cockpit-passkey-entry-core strict validation", () => {
  it("current claim ok, layout grey kinds, summary unopened", () => {
    const c = base();
    expect(validatePasskeyEntryClaim(c)).toEqual(
      { ok: true, facade_ready: false, defects: [] });
    expect(passkeyEntryLayout(c)).toEqual(
      [["platform"], ["cross-device"], ["security-key"]]);
    expect(passkeyEntrySummary(c)).toContain("未开通灰置");
    expect(passkeyEntrySummary(c)).toContain("OAuth主路");
    const three = base(); three.columns = 3;
    expect(passkeyEntryLayout(three)).toEqual(
      [["platform", "cross-device", "security-key"]]);
  });

  it("boundaries columns/whitelist ok", () => {
    for (const columns of [1, 2, 3]) {
      const c = base(); c.columns = columns;
      expect(validatePasskeyEntryClaim(c).ok).toBe(true);
    }
    for (const n of [0, 5]) {
      const c = base(); c.whitelist_tool_count = n;
      expect(validatePasskeyEntryClaim(c).ok).toBe(true);
    }
  });

  it("out of range / non-integer / non-finite rejected", () => {
    for (const [k, v] of [
      ["columns", 0], ["columns", 4], ["columns", 1.5],
      ["whitelist_tool_count", 6], ["whitelist_tool_count", -1],
      ["passkey_count", 1000], ["active_passkey_count", -1],
      ["columns", Number.NaN], ["columns", Infinity],
    ] as const) {
      const c = base(); c[k] = v;
      expect(validatePasskeyEntryClaim(c).ok, `${k}=${v}`).toBe(false);
    }
  });

  it("impostor numbers and non-boolean rejected", () => {
    for (const [k, v] of [
      ["columns", "2"], ["passkey_count", true], ["enabled", 1],
      ["available", 0], ["user_verification_required", "true"],
    ] as const) {
      const c = base(); c[k] = v;
      expect(validatePasskeyEntryClaim(c).ok, `${k}`).toBe(false);
    }
    const c = base(); c.kinds[0].locked = 1;
    expect(validatePasskeyEntryClaim(c).ok).toBe(false);
  });

  it("oauth primary / unopened / scope / credential guards pinned", () => {
    for (const [k, v] of [
      ["primary_method", "passkey"], ["method", "oauth"],
      ["available", true], ["active_kind", "platform"],
      ["active_kind", "bogus"], ["scopes", ["mcp:read", "mcp:write"]],
      ["scopes", []], ["write_scope_enabled", true],
      ["stores_private_key", true], ["stores_credential_value", true],
      ["shows_credential_value", true],
      ["user_verification_required", false],
      ["passkey_count", 1], ["active_passkey_count", 1],
    ] as const) {
      const c = base(); c[k] = v;
      expect(validatePasskeyEntryClaim(c).ok, `${k}`).toBe(false);
    }
  });

  it("kind order/label/badge/locked pinned", () => {
    const a = base(); a.kinds.reverse();
    expect(validatePasskeyEntryClaim(a).ok).toBe(false);
    const b = base(); b.kinds[0].label_zh = "跨设备通行密钥";
    expect(validatePasskeyEntryClaim(b).ok).toBe(false);
    const c = base(); c.kinds[1].badge_count = 1;
    expect(validatePasskeyEntryClaim(c).ok).toBe(false);
    const d = base(); d.kinds[2].locked = false;
    expect(validatePasskeyEntryClaim(d).ok).toBe(false);
    const e = base(); e.kinds.pop();
    expect(validatePasskeyEntryClaim(e).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price impostors rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9],
    ] as const) {
      const c = base(); c[k] = v;
      expect(validatePasskeyEntryClaim(c).ok, k).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const a = base(); delete a.method;
    expect(validatePasskeyEntryClaim(a).ok).toBe(false);
    const b = base(); b.extra = 1;
    expect(validatePasskeyEntryClaim(b).ok).toBe(false);
    const c = base(); c["meтhod"] = "passkey"; // Cyrillic т
    expect(validatePasskeyEntryClaim(c).ok).toBe(false);
    const d = base(); d["methoԁ"] = "passkey"; // U+0501
    expect(validatePasskeyEntryClaim(d).ok).toBe(false);
    const e = base(); e["meth​od"] = "passkey";
    expect(validatePasskeyEntryClaim(e).ok).toBe(false);
    const f = base(); f["ｍethod"] = "passkey"; // fullwidth m
    expect(validatePasskeyEntryClaim(f).ok).toBe(false);
    const g = base(); g[Symbol("x")] = 1;
    expect(validatePasskeyEntryClaim(g).ok).toBe(false);
    const h = base(); h.kinds[0]["lockeԁ"] = true;
    expect(validatePasskeyEntryClaim(h).ok).toBe(false);
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const v of [null, undefined, 42, "x", [], () => 1]) {
      expect(validatePasskeyEntryClaim(v).ok).toBe(false);
      expect(passkeyEntryLayout(v)).toEqual([]);
      expect(passkeyEntrySummary(v)).toBe("");
    }
    const c = base(); c.enabled = false;
    expect(validatePasskeyEntryClaim(c).ok).toBe(true);
    expect(passkeyEntryLayout(c)).toEqual([]);
    expect(passkeyEntrySummary(c)).toBe("");
  });

  it("plan strict, activeKind cannot unlock, reducedMotion", () => {
    const p = planCockpitPasskeyEntry({ columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.layout).toEqual([["platform", "cross-device"], ["security-key"]]);
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    expect(planCockpitPasskeyEntry({ activeKind: "platform" }).ok).toBe(false);
    expect(planCockpitPasskeyEntry({ columns: 9 }).ok).toBe(false);
    expect(planCockpitPasskeyEntry({ bogus: 1 } as any).ok).toBe(false);
    expect(planCockpitPasskeyEntry({ "columԁs": 2 } as any).ok).toBe(false);
    const r = planCockpitPasskeyEntry({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.layout).toEqual([]);
  });
});
