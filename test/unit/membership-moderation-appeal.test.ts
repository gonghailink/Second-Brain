import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import {
  decideSanction, decideAppeal, decideAppealReview, deriveModerationState,
} from "../../src/lib/membership-moderation-core";

// 违规处置定版: 警告→限流/关高级开关→冻结只读(数据保留)
// →封号, 每级留痕可申诉, 误封可恢复; 严重违法直接冻结。
// 此前无任何执法动作: 不能警告/限流/冻结/封号, 也无申诉路。
const member = { userId: "usr-m1", role: "member" as const, exp: 1_900_000_000 };
const admin = { userId: "usr-a1", role: "admin" as const, exp: 1_900_000_000 };

function fakeEnv() {
  const events: any[] = [];
  const DB = {
    prepare(sql: string) {
      let binds: any[] = [];
      return {
        bind(...a: any[]) { binds = a; return this; },
        async run() {
          if (sql.includes("INSERT INTO admin_events")) {
            events.push({ id: binds[0], actor_id: binds[1], target_user_id: binds[2], workspace_id: binds[3], event: binds[4], payload: binds[5], created_at: binds[6] });
          }
          return { success: true, meta: { changes: 1 } };
        },
        async first() { return null; },
        async all() {
          if (sql.includes("admin_events") && sql.includes("moderation")) {
            return { results: events.filter((e) => e.target_user_id === binds[0] && e.event.startsWith("moderation_")) };
          }
          return { results: [] };
        },
      };
    },
  };
  return { env: { DB } as never, events };
}

describe("moderation sanction + appeal enforcement", () => {
  it("core: four levels escalate stepwise, severe jumps to freeze, ban needs freeze first", () => {
    expect(decideSanction({ actorRole: "admin", currentLevel: 0, requestedLevel: 1, reason: "spam" }))
      .toMatchObject({ ok: true, level: 1, level_key: "warning", advanced_switches_off: false, readonly: false, login_blocked: false, appealable: true, data_retained: true, price: null });
    expect(decideSanction({ actorRole: "admin", currentLevel: 1, requestedLevel: 2, reason: "repeat" }))
      .toMatchObject({ ok: true, level_key: "rate_limited", advanced_switches_off: true, rate_limited: true });
    expect(decideSanction({ actorRole: "admin", currentLevel: 2, requestedLevel: 3, reason: "abuse" }))
      .toMatchObject({ ok: true, level_key: "frozen_readonly", readonly: true, export_available: true, data_deleted: false });
    expect(decideSanction({ actorRole: "admin", currentLevel: 3, requestedLevel: 4, reason: "fraud" }))
      .toMatchObject({ ok: true, level_key: "banned", login_blocked: true, data_retained: true, data_deleted: false });
    // skip-level without severe refused; severe jumps straight to freeze, not ban
    expect(decideSanction({ actorRole: "admin", currentLevel: 0, requestedLevel: 3, reason: "x" }))
      .toMatchObject({ ok: false, reason: "escalation_must_be_stepwise" });
    expect(decideSanction({ actorRole: "admin", currentLevel: 0, requestedLevel: 3, reason: "illegal", severe: true }))
      .toMatchObject({ ok: true, level: 3 });
    expect(decideSanction({ actorRole: "admin", currentLevel: 0, requestedLevel: 4, reason: "illegal", severe: true }))
      .toMatchObject({ ok: false, reason: "ban_requires_freeze_first" });
  });
  it("core: non-admin / no reason / same level / garbage fail closed; restore downgrade allowed", () => {
    expect(decideSanction({ actorRole: "member", currentLevel: 0, requestedLevel: 1, reason: "x" }))
      .toMatchObject({ ok: false, reason: "admin_only" });
    expect(decideSanction({ actorRole: "admin", currentLevel: 0, requestedLevel: 1, reason: " " }))
      .toMatchObject({ ok: false, reason: "reason_required" });
    expect(decideSanction({ actorRole: "admin", currentLevel: 2, requestedLevel: 2, reason: "x" }))
      .toMatchObject({ ok: false, reason: "level_unchanged" });
    expect(decideSanction({ actorRole: "admin", currentLevel: 0, requestedLevel: 9, reason: "x" }))
      .toMatchObject({ ok: false, reason: "invalid_level" });
    expect(decideSanction({ actorRole: "admin", currentLevel: 4, requestedLevel: 0, reason: "误封恢复" }))
      .toMatchObject({ ok: true, level: 0, level_key: "none", login_blocked: false });
  });
  it("core: appeal needs sanction + statement, one open; review overturn/reduce/uphold", () => {
    expect(decideAppeal({ currentLevel: 0, hasOpenAppeal: false, statement: "冤" }))
      .toMatchObject({ ok: false, reason: "no_sanction_to_appeal" });
    expect(decideAppeal({ currentLevel: 3, hasOpenAppeal: false, statement: "" }))
      .toMatchObject({ ok: false, reason: "statement_required" });
    expect(decideAppeal({ currentLevel: 3, hasOpenAppeal: true, statement: "冤" }))
      .toMatchObject({ ok: false, reason: "appeal_already_open" });
    expect(decideAppeal({ currentLevel: 3, hasOpenAppeal: false, statement: "误判" }))
      .toMatchObject({ ok: true, state: "open" });
    expect(decideAppealReview({ actorRole: "admin", hasOpenAppeal: true, currentLevel: 3, decision: "overturn" }))
      .toMatchObject({ ok: true, level_after: 0, restored: true });
    expect(decideAppealReview({ actorRole: "admin", hasOpenAppeal: true, currentLevel: 3, decision: "reduce" }))
      .toMatchObject({ ok: true, level_after: 2, restored: false });
    expect(decideAppealReview({ actorRole: "admin", hasOpenAppeal: true, currentLevel: 3, decision: "uphold" }))
      .toMatchObject({ ok: true, level_after: 3 });
    expect(decideAppealReview({ actorRole: "member", hasOpenAppeal: true, currentLevel: 3, decision: "overturn" }))
      .toMatchObject({ ok: false, reason: "admin_only" });
    expect(decideAppealReview({ actorRole: "admin", hasOpenAppeal: false, currentLevel: 3, decision: "overturn" }))
      .toMatchObject({ ok: false, reason: "no_open_appeal" });
  });
  it("backend: sanction ladder + appeal + overturn restores, all traced in admin_events", async () => {
    for (const a of ["moderation_sanction", "moderation_appeal", "moderation_appeal_review", "moderation_status"])
      expect(UI_WHITELIST["membership-switch"]).toContain(a);
    const { env, events } = fakeEnv();
    const b = buildCockpitBackendsBatch10(env)["membership-switch"]!;
    // member cannot sanction
    expect(await b.moderation_sanction("usr-m1", 1, "spam", { session: member }))
      .toMatchObject({ ok: false, reason: "admin_only" });
    expect(events).toHaveLength(0);
    const w: any = await b.moderation_sanction("usr-m1", 1, "spam", { session: admin });
    expect(w).toMatchObject({ ok: true, level: 1, level_key: "warning", price: null, sellable: 0 });
    const f: any = await b.moderation_sanction("usr-m1", 3, "illegal", true, { session: admin });
    expect(f).toMatchObject({ ok: true, level: 3, readonly: true, data_retained: true });
    const st: any = await b.moderation_status({ session: member });
    expect(st).toMatchObject({ ok: true, level: 3, appealable: true, has_open_appeal: false });
    const ap: any = await b.moderation_appeal("误判, 已附证据", { session: member });
    expect(ap).toMatchObject({ ok: true, state: "open" });
    expect(await b.moderation_appeal("再申", { session: member }))
      .toMatchObject({ ok: false, reason: "appeal_already_open" });
    const rv: any = await b.moderation_appeal_review("usr-m1", "overturn", { session: admin });
    expect(rv).toMatchObject({ ok: true, level_after: 0, restored: true });
    const st2: any = await b.moderation_status({ session: member });
    expect(st2).toMatchObject({ ok: true, level: 0, has_open_appeal: false });
    expect(events.map((e) => e.event)).toEqual([
      "moderation_sanction", "moderation_sanction", "moderation_appeal", "moderation_appeal_review",
    ]);
    // state derivation ignores garbage rows
    expect(deriveModerationState([{ event: "moderation_sanction", payload: "not-json" }]))
      .toMatchObject({ level: 0, has_open_appeal: false });
  });
});

describe("moderation text lone surrogate", () => {
  it("whole-char caps, lone source rejected, stored reason stripped", () => {
    const s: any = decideSanction({ actorRole: "admin", currentLevel: 0, requestedLevel: 1, reason: "a".repeat(499) + "\u{1F600}tail" });
    expect(s.ok).toBe(true);
    expect(s.sanction_reason).toBe("a".repeat(499));
    const s2: any = decideSanction({ actorRole: "admin", currentLevel: 0, requestedLevel: 1, reason: "ok\u{1F600}" });
    expect(s2.sanction_reason).toBe("ok\u{1F600}");
    expect(decideSanction({ actorRole: "admin", currentLevel: 0, requestedLevel: 1, reason: "bad\ud800" }))
      .toMatchObject({ ok: false, reason: "reason_required" });
    const a: any = decideAppeal({ currentLevel: 1, hasOpenAppeal: false, statement: "b".repeat(1999) + "\u{1F600}tail" });
    expect(a.ok).toBe(true);
    expect(a.statement).toBe("b".repeat(1999));
    expect(decideAppeal({ currentLevel: 1, hasOpenAppeal: false, statement: "bad\udc00" }))
      .toMatchObject({ ok: false, reason: "statement_required" });
    const st: any = deriveModerationState([
      { event: "moderation_sanction", created_at: 1, payload: JSON.stringify({ level: 1, sanction_reason: "x\ud800y" + "z".repeat(600) }) },
    ]);
    expect(st.last_reason).toBe("xy" + "z".repeat(498));
  });
});

describe("moderation stored face", () => {
  it("future/garbage rows cannot move enforcement state", () => {
    const now = 1_800_000_000_000;
    const sanction = (level: number, at: unknown, extra = "") => ({
      event: "moderation_sanction", created_at: at,
      payload: JSON.stringify({ level, sanction_reason: "r" }) + extra,
    });
    // future sanction does not ban today; NaN/string time skipped;
    // oversized payload not parsed; array payload not a producer row
    expect(deriveModerationState([
      sanction(1, now - 1000),
      sanction(4, now + 86_400_000),
      sanction(4, Number.NaN),
      sanction(4, String(now)),
      { event: "moderation_sanction", created_at: now - 500,
        payload: JSON.stringify({ level: 4, pad: "x".repeat(20_000) }) },
      { event: "moderation_sanction", created_at: now - 400, payload: "[4]" },
    ], now)).toMatchObject({ level: 1, login_blocked: false });
    // garbage appeal row does not block the real appeal; valid one opens
    const base = [sanction(2, now - 3000)];
    expect(deriveModerationState([...base,
      { event: "moderation_appeal", created_at: now - 2000, payload: "null" },
      { event: "moderation_appeal", created_at: now - 1900,
        payload: JSON.stringify({ level: 0, statement: "x" }) },
      { event: "moderation_appeal", created_at: now - 1800,
        payload: JSON.stringify({ level: 2, statement: "bad\ud800" }) },
    ], now)).toMatchObject({ level: 2, has_open_appeal: false });
    const open = [...base, { event: "moderation_appeal", created_at: now - 2000,
      payload: JSON.stringify({ level: 2, statement: "误判\u{1F600}" }) }];
    expect(deriveModerationState(open, now))
      .toMatchObject({ level: 2, has_open_appeal: true });
    // garbage/future review cannot close or unban; valid review does
    expect(deriveModerationState([...open,
      { event: "moderation_appeal_review", created_at: now - 1000,
        payload: JSON.stringify({ decision: "pardon", level_after: 0 }) },
      { event: "moderation_appeal_review", created_at: now + 86_400_000,
        payload: JSON.stringify({ decision: "overturn", level_after: 0 }) },
    ], now)).toMatchObject({ level: 2, has_open_appeal: true });
    expect(deriveModerationState([...open,
      { event: "moderation_appeal_review", created_at: now - 1000,
        payload: JSON.stringify({ decision: "overturn", level_after: 0 }) },
    ], now)).toMatchObject({ level: 0, has_open_appeal: false });
  });
});
