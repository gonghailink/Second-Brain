import { describe, expect, it } from "vitest";
import {
  currentOauthEntryClaim,
  oauthEntryLayout,
  oauthEntrySummary,
  planCockpitOauthEntry,
  validateOauthEntryClaim,
} from "../../src/lib/cockpit-oauth-entry-core";

const good = () => structuredClone(currentOauthEntryClaim());

describe("cockpit-oauth-entry-core strict validation", () => {
  it("current claim passes, layout and summary", () => {
    expect(validateOauthEntryClaim(good()).ok).toBe(true);
    expect(oauthEntryLayout(good())).toEqual([["oauth"], ["token"]]);
    expect(oauthEntrySummary(good())).toContain("登录入口 · 当前账号授权登录");
    expect(oauthEntrySummary(good())).toContain("只读mcp:read");
    expect(oauthEntrySummary(good())).toContain("白名单5件");
  });

  it("boundary ttl/columns/whitelist/badge and token active pass", () => {
    const c = good();
    c.columns = 2;
    c.session_ttl_minutes = 1440;
    c.whitelist_tool_count = 0;
    c.active_method = "token";
    c.methods[1].badge_count = 999;
    expect(validateOauthEntryClaim(c).ok).toBe(true);
    expect(oauthEntryLayout(c)).toEqual([["oauth", "token"]]);
    const d = good();
    d.session_ttl_minutes = 5;
    expect(validateOauthEntryClaim(d).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite / impersonated numbers rejected", () => {
    for (const bad of [0, 3, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateOauthEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 6, 2.5, "5", true, null]) {
      const c = good(); c.whitelist_tool_count = bad as never;
      expect(validateOauthEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 1000, 2.5, "5", true, null]) {
      const d = good(); d.methods[0].badge_count = bad as never;
      expect(validateOauthEntryClaim(d).ok).toBe(false);
    }
    for (const bad of [4, 1441, 60.5, "60", false]) {
      const c = good(); c.session_ttl_minutes = bad as never;
      expect(validateOauthEntryClaim(c).ok).toBe(false);
    }
  });

  it("oauth-primary pinning, scopes read-only, write/credential/pkce guards", () => {
    const a = good(); a.primary_method = "token";
    expect(validateOauthEntryClaim(a).defects)
      .toContain("primary-method-not-oauth");
    const b = good(); b.secondary_method = "oauth";
    expect(validateOauthEntryClaim(b).defects)
      .toContain("secondary-method-not-token");
    for (const bad of [[], ["mcp:write"], ["mcp:read", "mcp:write"],
      "mcp:read", [7]]) {
      const c = good(); c.scopes = bad as never;
      expect(validateOauthEntryClaim(c).defects)
        .toContain("scopes-not-read-only");
    }
    const d = good(); d.write_scope_enabled = true;
    expect(validateOauthEntryClaim(d).defects)
      .toContain("write-scope-claimed-enabled");
    const e = good(); e.stores_credential_value = true;
    expect(validateOauthEntryClaim(e).defects)
      .toContain("credential-value-claimed-stored");
    const f = good(); f.pkce_required = false;
    expect(validateOauthEntryClaim(f).defects)
      .toContain("pkce-not-required");
  });

  it("non-boolean, unknown/locked active method, oauth locked rejected", () => {
    const a = good(); a.enabled = 1 as never;
    expect(validateOauthEntryClaim(a).ok).toBe(false);
    const b = good(); b.methods[0].locked = 0 as never;
    expect(validateOauthEntryClaim(b).ok).toBe(false);
    const c = good(); c.active_method = "password";
    expect(validateOauthEntryClaim(c).ok).toBe(false);
    const d = good(); d.active_method = "OAuth";
    expect(validateOauthEntryClaim(d).ok).toBe(false);
    const e = good();
    e.active_method = "token"; e.methods[1].locked = true;
    expect(validateOauthEntryClaim(e).defects)
      .toContain("active-method-locked");
    const f = good(); f.methods[0].locked = true;
    expect(validateOauthEntryClaim(f).defects)
      .toContain("oauth-entry-locked");
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateOauthEntryClaim(a).defects)
      .toContain("facade-claimed-ready");
    const b = good(); b.accepted = true;
    expect(validateOauthEntryClaim(b).defects).toContain("accepted-claimed");
    const c = good(); c.purchasable = true;
    expect(validateOauthEntryClaim(c).defects)
      .toContain("purchasable-claimed");
    const d = good(); d.price = 0;
    expect(validateOauthEntryClaim(d).defects).toContain("price-claimed");
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.scopes;
    expect(validateOauthEntryClaim(a).ok).toBe(false);
    const b = { ...good(), extra: 1 };
    expect(validateOauthEntryClaim(b).ok).toBe(false);
    // Cyrillic т (U+0442) in place of t, and ԁ (U+0501) for d.
    const c = { ...good(), ["acтive_method"]: "oauth" };
    expect(validateOauthEntryClaim(c).ok).toBe(false);
    const d = { ...good(), ["enableԁ"]: true };
    expect(validateOauthEntryClaim(d).ok).toBe(false);
    const e = { ...good(), ["enab​led"]: true };
    expect(validateOauthEntryClaim(e).ok).toBe(false);
    const f = { ...good(), ["ｅｎａｂｌｅｄ"]: true };
    expect(validateOauthEntryClaim(f).ok).toBe(false);
    const g = { ...good(), [Symbol("ghost")]: 1 };
    expect(validateOauthEntryClaim(g).ok).toBe(false);
    const h = good();
    (h.methods[0] as unknown as Record<string, unknown>).extra = 1;
    expect(validateOauthEntryClaim(h).ok).toBe(false);
  });

  it("method order/labels/count pinned", () => {
    const a = good();
    a.methods = [a.methods[1], a.methods[0]];
    expect(validateOauthEntryClaim(a).ok).toBe(false);
    const b = good(); b.methods[0].label_zh = "密码登录";
    expect(validateOauthEntryClaim(b).ok).toBe(false);
    const c = good(); c.methods = [c.methods[0]];
    expect(validateOauthEntryClaim(c).defects).toContain("methods-not-two");
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, undefined, 7, "oauth", [], () => 1]) {
      expect(validateOauthEntryClaim(bad).ok).toBe(false);
      expect(oauthEntryLayout(bad)).toEqual([]);
      expect(oauthEntrySummary(bad)).toBe("");
    }
    const c = good(); c.enabled = false;
    expect(validateOauthEntryClaim(c).ok).toBe(true);
    expect(oauthEntryLayout(c)).toEqual([]);
    expect(oauthEntrySummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    const p = planCockpitOauthEntry({
      activeMethod: "token", sessionTtlMinutes: 30, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.active_method).toBe("token");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    const r = planCockpitOauthEntry({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
    }
    expect(planCockpitOauthEntry({ activeMethod: "password" }).ok)
      .toBe(false);
    expect(planCockpitOauthEntry({ sessionTtlMinutes: 1 }).ok).toBe(false);
    expect(planCockpitOauthEntry(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitOauthEntry(
      { extra: 1 } as never).ok).toBe(false);
    expect(planCockpitOauthEntry(
      { ["acтiveMethod"]: "oauth" } as never).ok).toBe(false);
    expect(planCockpitOauthEntry(null as never).ok).toBe(false);
  });
});
