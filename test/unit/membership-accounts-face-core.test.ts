import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { planMemberAccountsFace, scanTierMatches, scanMatches, memberAccountStatus } from "../../src/lib/membership-accounts-face-core";
const admin = { userId: "root", role: "admin" };
const member = { userId: "u1", role: "member" };
const rows = [
  { account_id: "u2", tier: "entry", tier_zh: "入门", expires_at: "2027-01-01T00:00:00Z",
    switches: [{ feature: "data_center", on: true }, { feature: "matrix_social", on: false }] },
  { account_id: "u1", tier: "free", tier_zh: "免费", expires_at: null,
    switches: [{ feature: "data_center", on: false }] },
  { account_id: "u3", tier: "mid", tier_zh: "中级", expires_at: "2026-01-01T00:00:00Z",
    switches: [{ feature: "data_center", on: true }] },
];
describe("member accounts column", () => {
  it("non-admin leaks no list", () => {
    const r: any = planMemberAccountsFace(member, rows);
    expect(r.ok).toBe(false); expect(r.accounts).toEqual([]);
  });
  it("admin sees opened/not/expired per member", () => {
    const r: any = planMemberAccountsFace(admin, rows, Date.parse("2026-12-27T00:00:00Z"));
    expect(r.ok).toBe(true); expect(r.total).toBe(3); expect(r.active_count).toBe(1);
    expect(r.accounts.map((a: any) => a.status_zh)).toEqual(["未开通", "已开通", "已到期"]);
    expect(r.accounts[1].switch_on_count).toBe(1);
    expect(r.tier_summary).toEqual([{tier:"free",count:1},{tier:"entry",count:1},{tier:"medium",count:0},{tier:"advanced",count:0}]);
    expect(r.sellable).toBe(0); expect(r.charging).toBe(false); expect(r.price).toBeNull();
  });
  it("name and grace column per blueprint", () => {
    const r: any = planMemberAccountsFace(admin, [
      { account_id: "u9", name: "甲", tier: "entry", tier_zh: "入门",
        expires_at: "2026-12-20T00:00:00Z", grace_until: "2026-12-30T00:00:00Z",
        switches: [{ feature: "data_center", on: true }] },
      { account_id: "u8", tier: "free", tier_zh: "免费", expires_at: null, switches: [] },
    ], Date.parse("2026-12-27T00:00:00Z"));
    expect(r.accounts[1].name).toBe("甲");
    expect(r.accounts[1].status_zh).toBe("宽限中");
    expect(r.accounts[1].grace_until).toBe("2026-12-30T00:00:00Z");
    expect(r.grace_count).toBe(1);
    expect(r.accounts[0].name).toBeNull();
    expect(r.accounts[0].grace_until).toBeNull();
  });
  it("tier switches pass through, absent stays null", () => {
    const r: any = planMemberAccountsFace(admin, [
      { account_id: "u1", tier: "medium", tier_zh: "中级", switches: [],
        tier_switches: ["iot_connect", "group_chat", 42, ""] },
      { account_id: "u2", tier: "free", tier_zh: "免费", switches: [] },
    ]);
    expect(r.accounts[0].tier_switches).toEqual(["iot_connect", "group_chat"]);
    expect(r.accounts[1].tier_switches).toBeNull();
  });
  it("pagination is explicit, never a silent cap", () => {
    const r: any = planMemberAccountsFace(admin, rows,
      Date.parse("2026-12-27T00:00:00Z"), { offset: 50, limit: 50, has_more: true });
    expect(r.has_more).toBe(true); expect(r.offset).toBe(50);
    expect(r.next_offset).toBe(53);
    const last: any = planMemberAccountsFace(admin, rows,
      Date.parse("2026-12-27T00:00:00Z"), { offset: 50, limit: 50, has_more: false });
    expect(last.has_more).toBe(false); expect(last.next_offset).toBeNull();
    const bad: any = planMemberAccountsFace(admin, rows,
      Date.parse("2026-12-27T00:00:00Z"), { offset: -3, limit: "x", has_more: "yes" } as any);
    expect(bad.offset).toBe(0); expect(bad.has_more).toBe(false);
  });
  it("server search query echoes, bad query stays null", () => {
    const r: any = planMemberAccountsFace(admin, rows,
      Date.parse("2026-12-27T00:00:00Z"), { offset: 0, limit: 50, has_more: false, query: "  u1  " });
    expect(r.query).toBe("u1");
    const bad: any = planMemberAccountsFace(admin, rows,
      Date.parse("2026-12-27T00:00:00Z"), { query: 42 } as any);
    expect(bad.query).toBeNull();
    const none: any = planMemberAccountsFace(admin, rows);
    expect(none.query).toBeNull();
    const tf = planMemberAccountsFace(admin, rows,
      Date.parse("2026-12-27T00:00:00Z"), { tier_filter: "medium" });
    expect(tf.tier_filter).toBe("medium");
    const badTf = planMemberAccountsFace(admin, rows,
      Date.parse("2026-12-27T00:00:00Z"), { tier_filter: "gold" } as any);
    expect(badTf.tier_filter).toBeNull();
  });
});

describe("account row honesty", () => {
  it("duplicates, unknown tier and bad dates never inflate the column", () => {
    const r: any = planMemberAccountsFace(admin, [
      { account_id: "u1", name: "  ", tier: "gold", tier_zh: "高级",
        expires_at: "not-a-date", grace_until: "also-bad",
        switches: [{ feature: "data", on: true }, { feature: "data", on: false }],
        tier_switches: ["iot_connect", "iot_connect"] },
      { account_id: "u1", tier: "free", tier_zh: "免费", expires_at: null, switches: [] },
      { account_id: " ", tier: "free", tier_zh: "免费", switches: [] },
    ], Date.parse("2026-12-27T00:00:00Z"));
    // Regression: duplicate rows double-counted the member,
    // duplicate switch counted on+off, unknown tier displayed
    // injected 高级， bad dates rendered as real expiry/grace.
    expect(r.total).toBe(1);
    expect(r.accounts[0].name).toBeNull();
    expect(r.accounts[0].tier).toBeNull();
    expect(r.accounts[0].tier_zh).toBe("档位未知");
    expect(r.accounts[0].expires_at).toBeNull();
    expect(r.accounts[0].grace_until).toBeNull();
    expect(r.accounts[0].switch_on_count).toBe(1);
    expect(r.accounts[0].switch_off_count).toBe(0);
    expect(r.accounts[0].tier_switches).toEqual(["iot_connect"]);
    expect(r.tier_summary.every((t: any) => t.count === 0)).toBe(true);
    expect(memberAccountStatus("not-a-date", "also-bad", 0,
      Date.parse("2026-12-27T00:00:00Z"))).toBe("inactive");
  });
});

describe("tier filter chunked scan", () => {
  const all = Array.from({ length: 2500 }, (_, i) => ({ user_id: "u" + i }));
  const fetchChunk = async (off: number, size: number) => all.slice(off, off + size);
  it("matches past the old 2000 cap stay reachable, has_more ends", async () => {
    // Only members past index 2000 are medium: old cap found none.
    const tierOf = async (u: any) => Number(u.user_id.slice(1)) >= 2400 ? "medium" : "free";
    const page1 = await scanTierMatches(fetchChunk, tierOf, "medium", 0, 50, 500);
    expect(page1.users.length).toBe(50);
    expect(page1.users[0].user_id).toBe("u2400");
    expect(page1.has_more).toBe(true);
    const page2 = await scanTierMatches(fetchChunk, tierOf, "medium", 50, 50, 500);
    expect(page2.users.length).toBe(50);
    expect(page2.has_more).toBe(false);
    const past = await scanTierMatches(fetchChunk, tierOf, "medium", 100, 50, 500);
    expect(past.users).toEqual([]); expect(past.has_more).toBe(false);
  });
  it("stops scanning once one extra match proves has_more", async () => {
    let fetches = 0;
    const counting = async (off: number, size: number) => { fetches += 1; return all.slice(off, off + size); };
    const r = await scanTierMatches(counting, async () => "free", "free", 0, 50, 500);
    expect(r.users.length).toBe(50); expect(r.has_more).toBe(true);
    expect(fetches).toBe(1); expect(r.scanned).toBe(51);
  });
});

describe("status filter over all members", () => {
  const now = Date.parse("2026-12-27T00:00:00Z");
  it("one status derivation: active/inactive/grace/expired", () => {
    expect(memberAccountStatus(null, null, 1, now)).toBe("active");
    expect(memberAccountStatus(null, null, 0, now)).toBe("inactive");
    expect(memberAccountStatus("2026-12-20T00:00:00Z", "2026-12-30T00:00:00Z", 3, now)).toBe("grace");
    expect(memberAccountStatus("2026-12-20T00:00:00Z", "2026-12-25T00:00:00Z", 3, now)).toBe("expired");
    expect(memberAccountStatus("2027-01-01T00:00:00Z", null, 0, now)).toBe("inactive");
  });
  it("status_filter echoes whitelist only, counts all four", () => {
    const r: any = planMemberAccountsFace(admin, rows, now, { status_filter: "grace" });
    expect(r.status_filter).toBe("grace");
    expect(r.active_count).toBe(1); expect(r.inactive_count).toBe(1);
    expect(r.expired_count).toBe(1); expect(r.grace_count).toBe(0);
    expect(r.accounts.map((a: any) => a.status)).toEqual(["inactive", "active", "expired"]);
    const bad: any = planMemberAccountsFace(admin, rows, now, { status_filter: "vip" } as any);
    expect(bad.status_filter).toBeNull();
  });
  it("grace members past page 1 stay reachable, has_more ends", async () => {
    const all = Array.from({ length: 2500 }, (_, i) => ({ user_id: "u" + i }));
    const fetchChunk = async (off: number, size: number) => all.slice(off, off + size);
    const isGrace = async (u: any) => Number(u.user_id.slice(1)) >= 2450;
    const page1 = await scanMatches(fetchChunk, isGrace, 0, 50, 500);
    expect(page1.users.length).toBe(50);
    expect(page1.users[0].user_id).toBe("u2450");
    expect(page1.has_more).toBe(false);
    const past = await scanMatches(fetchChunk, isGrace, 50, 50, 500);
    expect(past.users).toEqual([]); expect(past.has_more).toBe(false);
  });
});

describe("status filter frontend wiring", () => {
  it("filter/search call sites pass status to server", () => {
    const src = readFileSync("public/js/membership-accounts.js", "utf8");
    // Regression: tier/status change and debounced search used
    // to call callAccounts(fetch,0,qv,tv) without sv, so the
    // server never received the status filter and grace/expired
    // members past page 1 stayed unreachable.
    expect(src).not.toContain("callAccounts(window.fetch.bind(window),0,qv,tv)");
    expect(src.match(/callAccounts\(window\.fetch\.bind\(window\),0,qv,tv,sv\)/g)).toHaveLength(2);
  });
});

describe("empty result keeps filter controls", () => {
  it("zero-result render still shows search/tier/status", async () => {
    const { createRequire } = await import("node:module");
    const req = createRequire(import.meta.url);
    const api = req("../../public/js/membership-accounts.js");
    const empty = { accounts: [], tier_summary: [], total: 0,
      active_count: 0, has_more: false, query: "xyz",
      tier_filter: "medium", status_filter: "grace" };
    const html = api.renderAccounts(empty, "xyz", "medium", "grace");
    // Regression: empty accounts used to return only
    // "<p>暂无会员账号</p>", dropping every control and trapping
    // the admin on a filtered zero-result page.
    expect(html).toContain("data-member-search");
    expect(html).toContain('value="xyz"');
    expect(html).toContain("data-member-tier");
    expect(html).toContain("data-member-status");
    expect(html).toContain("无符合账号");
    expect(html).not.toBe("<p>暂无会员账号</p>");
  });
});

describe("reserved switches hard closed in accounts column", () => {
  it("injected reserved on=true never displays opened or active", () => {
    const r: any = planMemberAccountsFace(admin, [
      { account_id: "u1", tier: "advanced", expires_at: null,
        switches: [
          { feature: " matrix_social ", on: true },
          { feature: "matrix_social", on: true },
          { feature: "call", on: true },
          { feature: "strategist_api", on: true },
          { feature: "matrix", on: true },
          { feature: "matrix_group_chat", on: true },
        ],
        tier_switches: [" matrix_social ", "iot_connect", " iot_connect ", "call", "matrix_group_chat"] },
    ], Date.parse("2026-12-27T00:00:00Z"));
    expect(r.accounts[0].switch_on_count).toBe(0);
    expect(r.accounts[0].switch_off_count).toBe(5);
    expect(r.accounts[0].status).toBe("inactive");
    expect(r.active_count).toBe(0);
    expect(r.accounts[0].switches.every((s: any) =>
      s.on === false && s.reserved === true && s.state_zh === "预留关闭")).toBe(true);
    expect(r.accounts[0].tier_switches).toEqual(["iot_connect"]);
  });
});

describe("accounts frontend payload honesty gate", () => {
  it("polluted payload rejected, honest backend payload accepted", async () => {
    const { createRequire } = await import("node:module");
    const req = createRequire(import.meta.url);
    const api = req("../../public/js/membership-accounts.js");
    const honest: any = planMemberAccountsFace(admin, [
      { account_id: "u1", tier: "advanced", expires_at: null,
        switches: [{ feature: "matrix_social", on: true }, { feature: "iot_connect", on: true }],
        tier_switches: ["iot_connect"] },
    ], Date.parse("2026-12-27T00:00:00Z"));
    expect(api.validAccounts(honest)).toBe(true);
    // Regression: frontend valid() only checked ok/price/total,
    // so reserved-opened + duplicate account + gold-as-高级 +
    // bad-date payloads rendered as real member status.
    const bad = JSON.parse(JSON.stringify(honest));
    bad.accounts.push(bad.accounts[0]); bad.total = 2; bad.active_count = 2;
    bad.accounts[0].tier = "gold";
    bad.accounts[0].expires_at = "not-a-date";
    bad.accounts[0].switches[0] = { feature: "matrix_social", on: true, reserved: false, state_zh: "已开通" };
    bad.accounts[0].switch_on_count = 2; bad.accounts[0].switch_off_count = 0;
    expect(api.validAccounts(bad)).toBe(false);
    const reservedOnly = JSON.parse(JSON.stringify(honest));
    reservedOnly.accounts[0].switches[0] = { feature: "call", on: true, reserved: false, state_zh: "已开通" };
    reservedOnly.accounts[0].switch_on_count = 2; reservedOnly.accounts[0].switch_off_count = 0;
    expect(api.validAccounts(reservedOnly)).toBe(false);
  });
});

describe("accounts face lone surrogate text", () => {
  it("lone identity row skipped, lone name/feature/tier-switch dropped, whole astral kept", () => {
    const r: any = planMemberAccountsFace(admin, [
      { account_id: "a\ud800b", name: "x", tier: "free", switches: [] },
      { account_id: "u1", name: "a\udc00b", tier: "entry",
        switches: [
          { feature: "data\ud800", on: true },
          { feature: "iot_connect", on: true },
        ],
        tier_switches: ["bad\ud800", "iot_connect"] },
      { account_id: "u2", name: "ok \u{1F600}", tier: "free", switches: [] },
    ], Date.parse("2026-12-27T00:00:00Z"));
    expect(r.accounts.map((a: any) => a.account_id)).toEqual(["u1", "u2"]);
    expect(r.accounts[0].name).toBeNull();
    expect(r.accounts[0].switches.map((s: any) => s.feature)).toEqual(["iot_connect"]);
    expect(r.accounts[0].switch_on_count).toBe(1);
    expect(r.accounts[0].tier_switches).toEqual(["iot_connect"]);
    expect(r.accounts[1].name).toBe("ok \u{1F600}");
    expect(r.sellable).toBe(0); expect(r.charging).toBe(false);
  });
  it("query cap never splits astral pair, lone query echoes null", () => {
    const q = "a".repeat(127) + "\u{1F600}";
    const r: any = planMemberAccountsFace(admin, [],
      Date.parse("2026-12-27T00:00:00Z"), { query: q });
    expect(r.query).toBe("a".repeat(127));
    const bad: any = planMemberAccountsFace(admin, [],
      Date.parse("2026-12-27T00:00:00Z"), { query: "a\ud800" });
    expect(bad.query).toBeNull();
  });
});
