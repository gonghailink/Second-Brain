import { describe, expect, it } from "vitest";
import client from "../../public/js/membership-skill-center.js";
import { planSkillCenterFace } from "../../src/lib/membership-skill-center-face-core";
import { appendAccountRecord } from "../../src/lib/membership-account-record-core";

const NOW = Date.parse("2026-12-23T00:00:00Z");
function ledger(tier = "advanced") {
  let rows: any[] = [];
  const add = (e: any) => {
    const r: any = appendAccountRecord(rows, e);
    expect(r.ok).toBe(true);
    rows = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-01T00:00:00Z", tier: "free", detailZh: "注册自动免费档" });
  if (tier !== "free") {
    add({ accountId: "u1", kind: "upgrade", at: "2026-12-02T00:00:00Z", tier, detailZh: "付费升级", expiresAt: "2027-12-02T00:00:00Z" });
  }
  return rows;
}
const ev = (event: string, payload: any, created: number) => ({
  event, payload: JSON.stringify(payload), created_at: created,
});
const dbOf = (ledgerRows: any[], events: any[]) => ({
  prepare: (sql: string) => ({
    bind: (accountId: string) => ({
      all: async () => ({
        results: sql.includes("admin_events")
          ? events
          : ledgerRows.filter((r) => r.account_id === accountId),
      }),
    }),
  }),
});
const events = [
  ev("user_skill_registered", { skill_key: "flash", name_zh: "闪念点火", category: "团队作战", self_built: true }, 100),
  ev("user_skill_registered", { skill_key: "ticket", name_zh: "订票", category: "出行", self_built: false }, 110),
  ev("user_skill_registered", { skill_key: "old", name_zh: "旧脚本", category: "脚本工具", self_built: true }, 120),
  ev("user_skill_used", { skill_key: "flash" }, NOW - 2 * 86400000),
  ev("user_skill_used", { skill_key: "flash" }, NOW - 86400000),
  ev("user_skill_used", { skill_key: "ticket" }, NOW - 90 * 86400000),
  ev("user_skill_annotated", { skill_key: "flash", note_zh: "核心", watch: true }, NOW - 3600000),
  { event: "user_skill_registered", payload: "not-json", created_at: 130 },
  ev("user_skill_used", { skill_key: "ghost" }, NOW),
];

describe("skill center cockpit face", () => {
  it("one face: list, categories, frequent vs dusty, watch", async () => {
    const r: any = await planSkillCenterFace(dbOf(ledger(), events) as any,
      { userId: "u1", role: "member" }, undefined, NOW);
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.total_count).toBe(3);
    expect(r.self_built_count).toBe(2);
    expect(r.frequent_count).toBe(1);
    expect(r.dusty_count).toBe(2);
    expect(r.watch_count).toBe(1);
    expect(r.can_annotate).toBe(true);
    const flash = r.skills.find((s: any) => s.skill_key === "flash");
    expect(flash).toMatchObject({ name_zh: "闪念点火", category: "团队作战",
      self_built: true, use_count: 2, usage: "frequent", note_zh: "核心", watch: true });
    const ticket = r.skills.find((s: any) => s.skill_key === "ticket");
    expect(ticket.usage).toBe("dusty");
    expect(r.categories).toContainEqual({ category: "团队作战", count: 1 });
    expect(r.summary_zh).toContain("技能3个");
  });
  it("free tier: basic list free, annotation switch off, notes hidden", async () => {
    const r: any = await planSkillCenterFace(dbOf(ledger("free"), events) as any,
      { userId: "u1", role: "member" }, undefined, NOW);
    expect(r.ok).toBe(true);
    expect(r.total_count).toBe(3);
    expect(r.can_annotate).toBe(false);
    expect(r.can_annotate_reason).toBe("advanced_tier_annotate");
    expect(r.skills.find((s: any) => s.skill_key === "flash").note_zh).toBeNull();
  });
  it("member cannot read another user; admin audits", async () => {
    const db = dbOf(ledger(), events) as any;
    const denied: any = await planSkillCenterFace(db,
      { userId: "u2", role: "member" }, "u1", NOW);
    expect(denied).toMatchObject({ ok: false, reason: "cannot_read_other_user", price: null });
    const audit: any = await planSkillCenterFace(db,
      { userId: "a1", role: "admin" }, "u1", NOW);
    expect(audit.ok).toBe(true);
    expect(audit.scope).toBe("admin_panel");
    expect(audit.can_annotate).toBe(true);
  });
  it("stored polluted rows rebuild: bad key skipped, text stripped/capped, future use not frequent", async () => {
    const polluted = [
      ev("user_skill_registered", { skill_key: "bad\ud800key", name_zh: "坏", category: "x" }, 100),
      ev("user_skill_registered", { skill_key: "k".repeat(129), name_zh: "长", category: "x" }, 101),
      { event: "user_skill_registered", payload: "null", created_at: 102 },
      { event: "user_skill_registered",
        payload: JSON.stringify({ skill_key: "big", name_zh: "n".repeat(20000) }),
        created_at: 103 },
      ev("user_skill_registered",
        { skill_key: "real", name_zh: "真\ud800技能😀", category: "类\udc00别", self_built: true }, 104),
      ev("user_skill_used", { skill_key: "real" }, NOW + 86400000),
      ev("user_skill_annotated",
        { skill_key: "real", note_zh: "注\ud800" + "x".repeat(600), watch: true }, NOW),
    ];
    const r: any = await planSkillCenterFace(dbOf(ledger(), polluted) as any,
      { userId: "u1", role: "member" }, undefined, NOW);
    expect(r.ok).toBe(true);
    expect(r.total_count).toBe(1);
    const real = r.skills[0];
    expect(real.skill_key).toBe("real");
    expect(real.name_zh).toBe("真技能😀");
    expect(real.category).toBe("类别");
    expect(real.use_count).toBe(1);
    expect(real.last_used_at).toBeNull();
    expect(real.usage).toBe("dusty");
    expect(real.note_zh.length).toBe(500);
    expect(real.note_zh.startsWith("注x")).toBe(true);
    expect(JSON.stringify(r)).not.toMatch(/[\ud800-\udfff]/u);
  });
  it("frontend posts skill_center, renders backend fields, refuses malformed", async () => {
    let body: any;
    const payload = {
      ok: true, price: null, purchasable: false, current_tier_zh: "高级档",
      can_annotate: true, total_count: 1, self_built_count: 1,
      frequent_count: 1, dusty_count: 0, watch_count: 1,
      categories: [{ category: "团队作战", count: 1 }],
      summary_zh: "技能1个 · 常用1 · 吃灰0",
      skills: [{ skill_key: "flash", name_zh: "闪念点火", category: "团队作战",
        self_built: true, use_count: 2, last_used_at: NOW - 86400000,
        usage: "frequent", usage_zh: "常用", note_zh: "核心", watch: true }],
    };
    const fetchFn = async (_u: string, init: any) => {
      body = JSON.parse(init.body);
      return { ok: true, json: async () => ({ result: payload }) };
    };
    const r = await client.callSkillCenter(fetchFn);
    expect(body).toMatchObject({ column: "membership-switch", method: "skill_center" });
    const html = client.renderSkillCenter(r);
    expect(html).toContain("闪念点火");
    expect(html).toContain("常用");
    const bad = async () => ({ ok: true, json: async () => ({ result: { ...payload, total_count: 9 } }) });
    await expect(client.callSkillCenter(bad)).rejects.toThrow();
  });
});
