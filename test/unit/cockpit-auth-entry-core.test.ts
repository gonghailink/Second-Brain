import { describe, expect, it } from "vitest";
import {
  authEntryLayout,
  authEntrySummary,
  currentAuthEntryClaim,
  planCockpitAuthEntry,
  validateAuthEntryClaim,
} from "../../src/lib/cockpit-auth-entry-core";

const good = () => structuredClone(currentAuthEntryClaim());

describe("cockpit-auth-entry-core strict validation", () => {
  it("current claim passes, usable-only layout and summary", () => {
    expect(validateAuthEntryClaim(good()).ok).toBe(true);
    expect(authEntryLayout(good())).toEqual([["oauth"], ["token"]]);
    expect(authEntrySummary(good())).toContain("OAuth登录优先");
    expect(authEntrySummary(good())).toContain("mcp:read只读");
  });

  it("boundary session/columns/badge pass", () => {
    const c = good();
    c.remember_me = true;
    c.session_days = 90;
    c.columns = 3;
    c.methods[2].available = true;
    c.methods[0].badge_count = 999;
    expect(validateAuthEntryClaim(c).ok).toBe(true);
    expect(authEntryLayout(c)).toEqual([["oauth", "token", "passkey"]]);
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 91, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good();
      c.remember_me = true;
      c.session_days = bad as never;
      expect(validateAuthEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [0, 4, 2.5, "2", true, null]) {
      const c = good(); c.columns = bad as never;
      expect(validateAuthEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 1000, 2.5, "3", true]) {
      const c = good(); c.methods[1].badge_count = bad as never;
      expect(validateAuthEntryClaim(c).ok).toBe(false);
    }
  });

  it("non-boolean switches rejected", () => {
    for (const k of ["enabled", "show_register", "remember_me"] as const) {
      const c = good(); c[k] = 1 as never;
      expect(validateAuthEntryClaim(c).ok).toBe(false);
    }
    const c = good(); c.methods[0].available = "true" as never;
    expect(validateAuthEntryClaim(c).ok).toBe(false);
  });

  it("oauth primary/available and readonly scope pinned", () => {
    const a = good(); a.primary_method = "token";
    expect(validateAuthEntryClaim(a).defects)
      .toContain("primary-method-not-oauth");
    const b = good(); b.methods[0].available = false;
    expect(validateAuthEntryClaim(b).defects)
      .toContain("oauth-entry-unavailable");
    const c = good(); c.scope = "mcp:write";
    expect(validateAuthEntryClaim(c).defects)
      .toContain("scope-not-readonly");
    const d = good(); d.write_scope = true;
    expect(validateAuthEntryClaim(d).defects)
      .toContain("write-scope-claimed");
    const e = good(); e.credential_in_chat = true;
    expect(validateAuthEntryClaim(e).defects)
      .toContain("credential-in-chat-claimed");
  });

  it("long session without remember-me rejected", () => {
    const c = good(); c.session_days = 30;
    expect(validateAuthEntryClaim(c).defects)
      .toContain("long-session-without-remember");
    c.remember_me = true;
    expect(validateAuthEntryClaim(c).ok).toBe(true);
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateAuthEntryClaim(a).defects)
      .toContain("facade-claimed-ready");
    const b = good(); b.accepted = true;
    expect(validateAuthEntryClaim(b).ok).toBe(false);
    const e = good(); e.purchasable = true;
    expect(validateAuthEntryClaim(e).ok).toBe(false);
    for (const p of [0, 25, false, "null", undefined]) {
      const c = good(); c.price = p as never;
      expect(validateAuthEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>; delete a.scope;
    expect(validateAuthEntryClaim(a).ok).toBe(false);
    const b = { ...good(), open: true };
    expect(validateAuthEntryClaim(b).ok).toBe(false);
    const c = { ...good(), "wriтe_scope": true };
    expect(validateAuthEntryClaim(c).ok).toBe(false);
    const d = { ...good(), "enableԁ": true };
    expect(validateAuthEntryClaim(d).ok).toBe(false);
    const e = { ...good(), "columns​": 1 };
    expect(validateAuthEntryClaim(e).ok).toBe(false);
    const f = { ...good(), "ｃolumns": 1 };
    expect(validateAuthEntryClaim(f).ok).toBe(false);
  });

  it("method order/label/count and entry key set pinned", () => {
    const a = good();
    [a.methods[0], a.methods[1]] = [a.methods[1], a.methods[0]];
    expect(validateAuthEntryClaim(a).ok).toBe(false);
    const b = good(); b.methods[1].label_zh = "密钥登录";
    expect(validateAuthEntryClaim(b).ok).toBe(false);
    const c = good(); c.methods = c.methods.slice(0, 2);
    expect(validateAuthEntryClaim(c).ok).toBe(false);
    const d = good();
    (d.methods[0] as unknown as Record<string, unknown>).secret = "x";
    expect(validateAuthEntryClaim(d).ok).toBe(false);
    const e = good(); e.methods = "oauth" as never;
    expect(validateAuthEntryClaim(e).ok).toBe(false);
  });

  it("non-object fail-closed, empty when disabled/invalid", () => {
    for (const bad of [null, undefined, 42, "x", [], true]) {
      const v = validateAuthEntryClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
      expect(authEntryLayout(bad)).toEqual([]);
      expect(authEntrySummary(bad)).toBe("");
    }
    const c = good(); c.enabled = false;
    expect(validateAuthEntryClaim(c).ok).toBe(true);
    expect(authEntryLayout(c)).toEqual([]);
    expect(authEntrySummary(c)).toBe("");
  });

  it("plan strict: opts keys, values, reducedMotion", () => {
    const p = planCockpitAuthEntry(
      { rememberMe: true, sessionDays: 30, columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.price).toBeNull();
      expect(p.accepted).toBe(false);
      expect(p.purchasable).toBe(false);
      expect(p.layout).toEqual([["oauth", "token"]]);
    }
    expect(planCockpitAuthEntry({ sessionDays: 30 }).ok).toBe(false);
    expect(planCockpitAuthEntry({ columns: 4 }).ok).toBe(false);
    expect(planCockpitAuthEntry(
      { showRegister: 1 as never }).ok).toBe(false);
    expect(planCockpitAuthEntry(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitAuthEntry({ price: 1 } as never).ok).toBe(false);
    const off = planCockpitAuthEntry({ reducedMotion: true });
    expect(off.ok).toBe(true);
    if (off.ok) expect(off.layout).toEqual([]);
  });
});
