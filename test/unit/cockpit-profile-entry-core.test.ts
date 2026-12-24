import { describe, expect, it } from "vitest";
import {
  currentProfileEntryClaim,
  planCockpitProfileEntry,
  profileEntryLayout,
  profileEntrySummary,
  validateProfileEntryClaim,
} from "../../src/lib/cockpit-profile-entry-core";

const good = () => structuredClone(currentProfileEntryClaim());

describe("cockpit-profile-entry-core strict validation", () => {
  it("current guest claim passes, layout and summary mark guest", () => {
    expect(validateProfileEntryClaim(good()).ok).toBe(true);
    expect(profileEntryLayout(good())).toEqual([
      ["profile"], ["security"], ["membership"], ["preferences"],
    ]);
    expect(profileEntrySummary(good())).toContain("访客·未登录");
    expect(profileEntrySummary(good())).toContain("free");
  });

  it("signed-in boundary: two columns, badges sum, photo avatar", () => {
    const c = good();
    c.signed_in = true;
    c.display_name_zh = "掌舵人";
    c.avatar_style = "photo";
    c.has_photo = true;
    c.tier = "high";
    c.admin = true;
    c.columns = 2;
    c.entries.forEach((e) => { e.locked = false; e.badge_count = 999; });
    c.total_badge = 3996;
    c.active_entry = "membership";
    expect(validateProfileEntryClaim(c).ok).toBe(true);
    expect(profileEntryLayout(c)).toEqual([
      ["profile", "security"], ["membership", "preferences"],
    ]);
    expect(profileEntrySummary(c)).toContain("管理员");
  });

  it("out-of-range / non-integer / non-finite numbers rejected", () => {
    for (const bad of [0, 3, 1.5, Number.NaN, Number.POSITIVE_INFINITY,
      "2", true, null]) {
      const c = good(); c.columns = bad as never;
      expect(validateProfileEntryClaim(c).ok).toBe(false);
    }
    for (const bad of [-1, 1000, 0.5, "1", false]) {
      const c = good(); c.entries[0].badge_count = bad as never;
      expect(validateProfileEntryClaim(c).ok).toBe(false);
    }
  });

  it("total badge must equal entry badge sum", () => {
    const c = good();
    c.entries[0].badge_count = 3;
    expect(validateProfileEntryClaim(c).ok).toBe(false);
    c.total_badge = 3;
    expect(validateProfileEntryClaim(c).ok).toBe(true);
    c.total_badge = 3997;
    expect(validateProfileEntryClaim(c).ok).toBe(false);
  });

  it("guest cannot claim name, paid tier, photo or admin", () => {
    for (const mutate of [
      (c: ReturnType<typeof good>) => { c.display_name_zh = "某人"; },
      (c: ReturnType<typeof good>) => { c.tier = "entry"; },
      (c: ReturnType<typeof good>) => { c.avatar_style = "initials"; },
      (c: ReturnType<typeof good>) => { c.has_photo = true; },
      (c: ReturnType<typeof good>) => { c.admin = true; },
    ]) {
      const c = good(); mutate(c);
      expect(validateProfileEntryClaim(c).ok).toBe(false);
    }
  });

  it("avatar style, tier and admin gate pinned", () => {
    const c = good();
    c.signed_in = true; c.display_name_zh = "用户";
    c.avatar_style = "photo"; // has_photo still false
    expect(validateProfileEntryClaim(c).ok).toBe(false);
    c.avatar_style = "initials"; c.show_avatar = false;
    expect(validateProfileEntryClaim(c).ok).toBe(false);
    c.show_avatar = true; c.tier = "FREE";
    expect(validateProfileEntryClaim(c).ok).toBe(false);
    c.tier = "free"; c.admin = true; c.membership_gate = true;
    expect(validateProfileEntryClaim(c).ok).toBe(false);
    c.membership_gate = false;
    expect(validateProfileEntryClaim(c).ok).toBe(true);
  });

  it("display name strict, booleans strict, active entry unlocked", () => {
    for (const bad of ["", " 访客", "访客 ", "x".repeat(33), "a\nb", 7]) {
      const c = good(); c.display_name_zh = bad as never;
      expect(validateProfileEntryClaim(c).ok).toBe(false);
    }
    for (const k of ["enabled", "signed_in", "admin", "show_avatar"]) {
      const c = good(); (c as unknown as Record<string, unknown>)[k] = 1;
      expect(validateProfileEntryClaim(c).ok).toBe(false);
    }
    const c = good(); c.active_entry = "security"; // locked for guest
    expect(validateProfileEntryClaim(c).ok).toBe(false);
    c.active_entry = "unknown";
    expect(validateProfileEntryClaim(c).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price claims rejected", () => {
    for (const [k, v] of [
      ["facade_ready", true], ["accepted", true],
      ["purchasable", true], ["price", 0], ["price", 9.9],
    ] as const) {
      const c = good(); (c as unknown as Record<string, unknown>)[k] = v;
      expect(validateProfileEntryClaim(c).ok).toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const missing = good() as unknown as Record<string, unknown>;
    delete missing.tier;
    expect(validateProfileEntryClaim(missing).ok).toBe(false);
    const extra = { ...good(), extra_key: 1 };
    expect(validateProfileEntryClaim(extra).ok).toBe(false);
    // Cyrillic т in "tоtal_badge"-style key and zero-width key.
    const homo = { ...good(), ["тotal_badge"]: 0 };
    expect(validateProfileEntryClaim(homo).ok).toBe(false);
    const zw = { ...good(), ["tier​"]: "free" };
    expect(validateProfileEntryClaim(zw).ok).toBe(false);
    const fw = { ...good(), ["ｔier"]: "free" };
    expect(validateProfileEntryClaim(fw).ok).toBe(false);
    const entryBad = good();
    (entryBad.entries[0] as unknown as Record<string, unknown>)["lockeԁ"] = false;
    expect(validateProfileEntryClaim(entryBad).ok).toBe(false);
  });

  it("entry order/labels/count pinned, non-object fail-closed", () => {
    const c = good();
    c.entries.reverse();
    expect(validateProfileEntryClaim(c).ok).toBe(false);
    const d = good(); d.entries[1].label_zh = "安全";
    expect(validateProfileEntryClaim(d).ok).toBe(false);
    const e = good(); e.entries.pop();
    expect(validateProfileEntryClaim(e).ok).toBe(false);
    for (const bad of [null, undefined, 42, "x", [], true]) {
      expect(validateProfileEntryClaim(bad).ok).toBe(false);
      expect(profileEntryLayout(bad)).toEqual([]);
      expect(profileEntrySummary(bad)).toBe("");
    }
    const off = good(); off.enabled = false;
    expect(validateProfileEntryClaim(off).ok).toBe(true);
    expect(profileEntryLayout(off)).toEqual([]);
    expect(profileEntrySummary(off)).toBe("");
  });

  it("plan strict opts, signed-in unlocks, reducedMotion stills", () => {
    const p = planCockpitProfileEntry({
      signedIn: true, displayNameZh: "掌舵人", tier: "mid", columns: 2,
    });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.entries.every((e) => !e.locked)).toBe(true);
      expect(p.summary_zh).toContain("掌舵人");
      expect(p.price).toBeNull();
    }
    expect(planCockpitProfileEntry({ tier: "entry" }).ok).toBe(false);
    expect(planCockpitProfileEntry({ columns: 3 }).ok).toBe(false);
    expect(planCockpitProfileEntry(
      { signedIn: "yes" } as never).ok).toBe(false);
    expect(planCockpitProfileEntry(
      { unknownOpt: 1 } as never).ok).toBe(false);
    const still = planCockpitProfileEntry({ reducedMotion: true });
    expect(still.ok).toBe(true);
    if (still.ok) expect(still.layout).toEqual([]);
  });
});
