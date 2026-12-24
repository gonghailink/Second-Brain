import { describe, expect, it } from "vitest";
import {
  currentSessionEntryClaim,
  planCockpitSessionEntry,
  sessionEntryLayout,
  sessionEntrySummary,
  validateSessionEntryClaim,
} from "../../src/lib/cockpit-session-entry-core";

const base = () => structuredClone(currentSessionEntryClaim());
const signedIn = () => {
  const c = base();
  c.signed_in = true;
  c.sections.forEach((e) => { e.locked = false; });
  c.session_count = 3;
  c.active_session_count = 2;
  c.device_count = 2;
  c.revoke_all_available = true;
  return c;
};

describe("cockpit-session-entry-core", () => {
  it("当前访客声明/布局/摘要合法", () => {
    const c = base();
    expect(validateSessionEntryClaim(c).ok).toBe(true);
    expect(sessionEntryLayout(c)).toEqual([
      ["current-session"], ["login-devices"],
    ]);
    expect(sessionEntrySummary(c)).toContain("访客");
    expect(sessionEntrySummary(c)).toContain("暂无会话");
    const s = signedIn();
    s.columns = 2;
    expect(validateSessionEntryClaim(s).ok).toBe(true);
    expect(sessionEntryLayout(s)).toEqual([
      ["current-session", "login-devices"],
      ["session-history", "revoke-all"],
    ]);
    expect(sessionEntrySummary(s)).toContain("活跃2/3");
  });

  it("边界: ttl/空闲/列/白名单/徽章", () => {
    const c = signedIn();
    c.remember_me = true;
    c.session_ttl_minutes = 43200;
    c.idle_timeout_minutes = 43200;
    c.columns = 4;
    c.whitelist_tool_count = 0;
    c.sections[0].badge_count = 999;
    expect(validateSessionEntryClaim(c).ok).toBe(true);
    for (const patch of [
      { session_ttl_minutes: 4 }, { session_ttl_minutes: 43201 },
      { idle_timeout_minutes: 4 }, { columns: 0 }, { columns: 5 },
      { whitelist_tool_count: 6 }, { session_count: 1000 },
    ]) {
      expect(validateSessionEntryClaim({ ...signedIn(), ...patch }).ok)
        .toBe(false);
    }
    const b = signedIn();
    b.sections[1].badge_count = 1000;
    expect(validateSessionEntryClaim(b).ok).toBe(false);
  });

  it("越界非整数非有限冒充数拒", () => {
    for (const v of ["3", Number.NaN, Number.POSITIVE_INFINITY, true, 1.5]) {
      expect(validateSessionEntryClaim(
        { ...signedIn(), session_count: v }).ok).toBe(false);
      expect(validateSessionEntryClaim(
        { ...signedIn(), session_ttl_minutes: v }).ok).toBe(false);
      expect(validateSessionEntryClaim(
        { ...signedIn(), columns: v }).ok).toBe(false);
    }
  });

  it("计数对版: active/设备不超总数", () => {
    expect(validateSessionEntryClaim(
      { ...signedIn(), active_session_count: 4 }).defects)
      .toContain("active-session-count-exceeds-session-count");
    expect(validateSessionEntryClaim(
      { ...signedIn(), device_count: 4 }).defects)
      .toContain("device-count-exceeds-session-count");
  });

  it("访客冒充已登录拒, 已登录无活跃/无设备拒", () => {
    expect(validateSessionEntryClaim(
      { ...base(), session_count: 1 }).ok).toBe(false);
    expect(validateSessionEntryClaim(
      { ...base(), active_session_count: 1 }).ok).toBe(false);
    expect(validateSessionEntryClaim(
      { ...base(), device_count: 1 }).ok).toBe(false);
    expect(validateSessionEntryClaim(
      { ...base(), revoke_all_available: true }).ok).toBe(false);
    expect(validateSessionEntryClaim(
      { ...base(), active_section: "login-devices" }).ok).toBe(false);
    expect(validateSessionEntryClaim(
      { ...signedIn(), active_session_count: 0 }).ok).toBe(false);
    expect(validateSessionEntryClaim(
      { ...signedIn(), device_count: 0 }).ok).toBe(false);
  });

  it("记住我/空闲联动: 不记住长会话与空闲超 ttl 拒", () => {
    expect(validateSessionEntryClaim(
      { ...signedIn(), session_ttl_minutes: 1441 }).defects)
      .toContain("unremembered-long-session-claimed");
    expect(validateSessionEntryClaim(
      { ...signedIn(), idle_timeout_minutes: 1441 }).defects)
      .toContain("idle-timeout-exceeds-session-ttl");
    const c = signedIn();
    c.remember_me = true;
    c.session_ttl_minutes = 10080;
    expect(validateSessionEntryClaim(c).ok).toBe(true);
  });

  it("OAuth主路/scope只读/写与凭证钉死", () => {
    for (const patch of [
      { primary_method: "token" },
      { scopes: ["mcp:read", "mcp:write"] },
      { scopes: [] },
      { write_scope_enabled: true },
      { stores_credential_value: true },
      { shows_credential_value: true },
    ]) {
      expect(validateSessionEntryClaim({ ...signedIn(), ...patch }).ok)
        .toBe(false);
    }
  });

  it("非 boolean 与未知/锁定 active 节拒", () => {
    for (const patch of [
      { enabled: 1 }, { signed_in: "true" }, { remember_me: 0 },
      { revoke_all_available: "yes" },
      { active_section: "Current-Session" },
      { active_section: "settings" },
    ]) {
      expect(validateSessionEntryClaim({ ...signedIn(), ...patch }).ok)
        .toBe(false);
    }
    const c = signedIn();
    c.active_section = "session-history";
    c.sections[2].locked = true;
    expect(validateSessionEntryClaim(c).defects)
      .toContain("active-section-locked");
    const d = signedIn();
    d.sections[0].locked = true;
    expect(validateSessionEntryClaim(d).ok).toBe(false);
    const e = signedIn();
    e.sections[1].locked = "no" as never;
    expect(validateSessionEntryClaim(e).ok).toBe(false);
  });

  it("facade/accepted/purchasable/price 冒充拒", () => {
    for (const patch of [
      { facade_ready: true }, { accepted: true },
      { purchasable: true }, { price: 0 }, { price: 99 },
    ]) {
      expect(validateSessionEntryClaim({ ...base(), ...patch }).ok)
        .toBe(false);
    }
  });

  it("缺失多余同形字零宽全角 Symbol 键拒, 节顺序标签钉死", () => {
    const missing = base() as unknown as Record<string, unknown>;
    delete missing.columns;
    expect(validateSessionEntryClaim(missing).ok).toBe(false);
    expect(validateSessionEntryClaim({ ...base(), extra: 1 }).ok)
      .toBe(false);
    const homo = { ...base() } as Record<string, unknown>;
    homo["acтive_section"] = homo.active_section;
    delete homo.active_section;
    expect(validateSessionEntryClaim(homo).ok).toBe(false);
    const zw = { ...base() } as Record<string, unknown>;
    zw["signed​_in"] = zw.signed_in;
    delete zw.signed_in;
    expect(validateSessionEntryClaim(zw).ok).toBe(false);
    const fw = { ...base() } as Record<string, unknown>;
    fw["ｃolumns"] = fw.columns;
    delete fw.columns;
    expect(validateSessionEntryClaim(fw).ok).toBe(false);
    const sym = { ...base(), [Symbol("x")]: 1 };
    expect(validateSessionEntryClaim(sym).ok).toBe(false);
    const entryHomo = base();
    (entryHomo.sections[0] as unknown as Record<string, unknown>)["lockeԁ"] = false;
    expect(validateSessionEntryClaim(entryHomo).ok).toBe(false);
    const swapped = signedIn();
    [swapped.sections[0], swapped.sections[1]] =
      [swapped.sections[1], swapped.sections[0]];
    expect(validateSessionEntryClaim(swapped).ok).toBe(false);
    const relabel = signedIn();
    relabel.sections[0].label_zh = "登录设备";
    expect(validateSessionEntryClaim(relabel).ok).toBe(false);
    const short = signedIn();
    short.sections = short.sections.slice(0, 3);
    expect(validateSessionEntryClaim(short).ok).toBe(false);
  });

  it("非对象 fail-closed 与 disabled 空布局空摘要", () => {
    for (const v of [null, undefined, 42, "x", [], true]) {
      expect(validateSessionEntryClaim(v).ok).toBe(false);
      expect(sessionEntryLayout(v)).toEqual([]);
      expect(sessionEntrySummary(v)).toBe("");
    }
    const c = { ...signedIn(), enabled: false };
    expect(validateSessionEntryClaim(c).ok).toBe(true);
    expect(sessionEntryLayout(c)).toEqual([]);
    expect(sessionEntrySummary(c)).toBe("");
  });

  it("plan 严格与 reducedMotion", () => {
    const p = planCockpitSessionEntry({ signedIn: true, columns: 2 });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.active_session_count).toBe(1);
      expect(p.layout).toHaveLength(2);
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    const r = planCockpitSessionEntry({ rememberMe: true });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.claim.session_ttl_minutes).toBe(43200);
    const m = planCockpitSessionEntry({ reducedMotion: true });
    expect(m.ok).toBe(true);
    if (m.ok) {
      expect(m.claim.enabled).toBe(false);
      expect(m.layout).toEqual([]);
    }
    expect(planCockpitSessionEntry(
      { activeSection: "login-devices" }).ok).toBe(false);
    expect(planCockpitSessionEntry({ columns: 9 }).ok).toBe(false);
    expect(planCockpitSessionEntry(
      { signedIn: "yes" as never }).ok).toBe(false);
    expect(planCockpitSessionEntry(
      { bogus: 1 } as never).ok).toBe(false);
    expect(planCockpitSessionEntry(
      { ["acтiveSection"]: "login-devices" } as never).ok).toBe(false);
    expect(planCockpitSessionEntry(null as never).ok).toBe(false);
  });
});
