import { describe, expect, it } from "vitest";
import {
  currentTokenEntryClaim,
  planCockpitTokenEntry,
  tokenEntryLayout,
  tokenEntrySummary,
  validateTokenEntryClaim,
} from "../../src/lib/cockpit-token-entry-core";

const good = () => structuredClone(currentTokenEntryClaim());

describe("cockpit-token-entry-core strict validation", () => {
  it("current claim passes, layout and summary", () => {
    expect(validateTokenEntryClaim(good()).ok).toBe(true);
    expect(tokenEntryLayout(good()))
      .toEqual([["personal-access"], ["developer-api"]]);
    expect(tokenEntrySummary(good())).toContain("令牌入口 · 当前个人访问令牌");
    expect(tokenEntrySummary(good())).toContain("只读mcp:read");
    expect(tokenEntrySummary(good())).toContain("白名单5件");
    expect(tokenEntrySummary(good())).toContain("暂无令牌");
  });

  it("boundary expiry/columns/whitelist/badge/counts and developer kind pass", () => {
    const c = good();
    c.columns = 2;
    c.expiry_days = 365;
    c.whitelist_tool_count = 0;
    c.audience = "public";
    c.active_kind = "developer-api";
    c.kinds[1].badge_count = 999;
    c.token_count = 999;
    c.active_token_count = 999;
    expect(validateTokenEntryClaim(c).ok).toBe(true);
    expect(tokenEntryLayout(c))
      .toEqual([["personal-access", "developer-api"]]);
    expect(tokenEntrySummary(c)).toContain("令牌999/999有效");
    const d = good();
    d.expiry_days = 1;
    expect(validateTokenEntryClaim(d).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite / impersonated numbers rejected", () => {
    for (const bad of [0, 3, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const c = good(); c.columns = bad as never;
      expect(validateTokenEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 6, 2.5, "5", true, null]) {
      const c = good(); c.whitelist_tool_count = bad as never;
      expect(validateTokenEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 1000, 2.5, "5", true, null]) {
      const d = good(); d.kinds[0].badge_count = bad as never;
      expect(validateTokenEntryClaim(d).ok).toBe(false);
    }
    for (const bad of [0, 366, 90.5, "90", false]) {
      const c = good(); c.expiry_days = bad as never;
      expect(validateTokenEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 1000, 1.5, "1", true]) {
      const c = good(); c.token_count = bad as never;
      expect(validateTokenEntryClaim(c).ok).toBe(false);
    }
  });

  it("active count exceeding token count rejected", () => {
    const c = good();
    c.token_count = 1;
    c.active_token_count = 2;
    expect(validateTokenEntryClaim(c).defects)
      .toContain("active-token-count-exceeds-token-count");
  });

  it("oauth-primary pinning, scopes read-only, write/credential/masked/rotation guards", () => {
    const a = good(); a.primary_method = "token";
    expect(validateTokenEntryClaim(a).defects)
      .toContain("primary-method-not-oauth");
    const b = good(); b.method = "oauth";
    expect(validateTokenEntryClaim(b).defects)
      .toContain("method-not-token");
    for (const bad of [[], ["mcp:write"], ["mcp:read", "mcp:write"],
      "mcp:read", [7]]) {
      const c = good(); c.scopes = bad as never;
      expect(validateTokenEntryClaim(c).defects)
        .toContain("scopes-not-read-only");
    }
    const d = good(); d.write_scope_enabled = true;
    expect(validateTokenEntryClaim(d).defects)
      .toContain("write-scope-claimed-enabled");
    const e = good(); e.stores_credential_value = true;
    expect(validateTokenEntryClaim(e).defects)
      .toContain("credential-value-claimed-stored");
    const f = good(); f.shows_credential_value = true;
    expect(validateTokenEntryClaim(f).defects)
      .toContain("credential-value-claimed-shown");
    const g = good(); g.masked_preview = false;
    expect(validateTokenEntryClaim(g).defects)
      .toContain("masked-preview-not-required");
    const h = good(); h.rotation_mode = "calendar";
    expect(validateTokenEntryClaim(h).defects)
      .toContain("rotation-mode-not-on-cause-only");
  });

  it("non-boolean, unknown audience/active kind, locked active rejected", () => {
    const a = good(); a.enabled = 1 as never;
    expect(validateTokenEntryClaim(a).ok).toBe(false);
    const b = good(); b.kinds[0].locked = 0 as never;
    expect(validateTokenEntryClaim(b).ok).toBe(false);
    const c = good(); c.audience = "admin";
    expect(validateTokenEntryClaim(c).ok).toBe(false);
    const d = good(); d.audience = "Developer";
    expect(validateTokenEntryClaim(d).ok).toBe(false);
    const e = good(); e.active_kind = "session";
    expect(validateTokenEntryClaim(e).ok).toBe(false);
    const f = good();
    f.active_kind = "developer-api"; f.kinds[1].locked = true;
    expect(validateTokenEntryClaim(f).defects)
      .toContain("active-kind-locked");
  });

  it("facade/accepted/purchasable/price impersonation rejected", () => {
    const a = good(); a.facade_ready = true;
    expect(validateTokenEntryClaim(a).defects)
      .toContain("facade-claimed-ready");
    const b = good(); b.accepted = true;
    expect(validateTokenEntryClaim(b).defects).toContain("accepted-claimed");
    const c = good(); c.purchasable = true;
    expect(validateTokenEntryClaim(c).defects)
      .toContain("purchasable-claimed");
    const d = good(); d.price = 0;
    expect(validateTokenEntryClaim(d).defects).toContain("price-claimed");
  });

  it("missing/extra/homoglyph/zero-width/fullwidth/symbol keys rejected", () => {
    const a = good() as unknown as Record<string, unknown>;
    delete a.scopes;
    expect(validateTokenEntryClaim(a).ok).toBe(false);
    const b = { ...good(), extra: 1 };
    expect(validateTokenEntryClaim(b).ok).toBe(false);
    // Cyrillic т (U+0442) in place of t, and ԁ (U+0501) for d.
    const c = { ...good(), ["acтive_kind"]: "personal-access" };
    expect(validateTokenEntryClaim(c).ok).toBe(false);
    const d = { ...good(), ["enableԁ"]: true };
    expect(validateTokenEntryClaim(d).ok).toBe(false);
    const e = { ...good(), ["enab​led"]: true };
    expect(validateTokenEntryClaim(e).ok).toBe(false);
    const f = { ...good(), ["ｅｎａｂｌｅｄ"]: true };
    expect(validateTokenEntryClaim(f).ok).toBe(false);
    const g = { ...good(), [Symbol("ghost")]: 1 };
    expect(validateTokenEntryClaim(g).ok).toBe(false);
    const h = good();
    (h.kinds[0] as unknown as Record<string, unknown>).extra = 1;
    expect(validateTokenEntryClaim(h).ok).toBe(false);
  });

  it("kind order/labels/count pinned", () => {
    const a = good();
    a.kinds = [a.kinds[1], a.kinds[0]];
    expect(validateTokenEntryClaim(a).ok).toBe(false);
    const b = good(); b.kinds[0].label_zh = "会话令牌";
    expect(validateTokenEntryClaim(b).ok).toBe(false);
    const c = good(); c.kinds = [c.kinds[0]];
    expect(validateTokenEntryClaim(c).defects).toContain("kinds-not-two");
  });

  it("non-object fail-closed, disabled empty layout/summary", () => {
    for (const bad of [null, undefined, 7, "token", [], () => 1]) {
      expect(validateTokenEntryClaim(bad).ok).toBe(false);
      expect(tokenEntryLayout(bad)).toEqual([]);
      expect(tokenEntrySummary(bad)).toBe("");
    }
    const c = good(); c.enabled = false;
    expect(validateTokenEntryClaim(c).ok).toBe(true);
    expect(tokenEntryLayout(c)).toEqual([]);
    expect(tokenEntrySummary(c)).toBe("");
  });

  it("plan strict opts and reducedMotion", () => {
    const p = planCockpitTokenEntry({
      audience: "public", activeKind: "developer-api",
      expiryDays: 30, columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.active_kind).toBe("developer-api");
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    const r = planCockpitTokenEntry({ reducedMotion: true });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.claim.enabled).toBe(false);
      expect(r.layout).toEqual([]);
    }
    expect(planCockpitTokenEntry({ audience: "admin" }).ok).toBe(false);
    expect(planCockpitTokenEntry({ expiryDays: 0 }).ok).toBe(false);
    expect(planCockpitTokenEntry(
      { reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitTokenEntry(
      { extra: 1 } as never).ok).toBe(false);
    expect(planCockpitTokenEntry(
      { ["acтiveKind"]: "personal-access" } as never).ok).toBe(false);
    expect(planCockpitTokenEntry(null as never).ok).toBe(false);
  });
});
