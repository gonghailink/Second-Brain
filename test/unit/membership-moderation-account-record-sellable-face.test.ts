import { describe, expect, it } from "vitest";
import {
  decideSanction, decideAppeal, decideAppealReview, deriveModerationState,
} from "../../src/lib/membership-moderation-core";
import { planAccountRecordFace } from "../../src/lib/membership-account-record-face-core";
import { appendAccountRecord } from "../../src/lib/membership-account-record-core";

// sellable=0 硬闸恒定: moderation + account-record faces wrote
// price=null in the header but returned no sellable/purchasable
// in the body, so downstream could not read the hard gate.
const gate = { price: null, sellable: 0, purchasable: false };

describe("moderation + account record sellable face", () => {
  it("every moderation shape carries the hard gate", () => {
    const shapes: any[] = [
      decideSanction({ actorRole: "admin", currentLevel: 0, requestedLevel: 1, reason: "违规警告" }),
      decideSanction({ actorRole: "member", currentLevel: 0, requestedLevel: 1, reason: "x" }),
      decideSanction({ actorRole: "admin", currentLevel: 0, requestedLevel: 4, reason: "x" }),
      decideSanction(null as any),
      decideAppeal({ currentLevel: 2, hasOpenAppeal: false, statement: "申诉说明" }),
      decideAppeal({ currentLevel: 0, hasOpenAppeal: false, statement: "x" }),
      decideAppealReview({ actorRole: "admin", hasOpenAppeal: true, currentLevel: 2, decision: "overturn" }),
      decideAppealReview({ actorRole: "admin", hasOpenAppeal: false, currentLevel: 2, decision: "uphold" }),
      deriveModerationState([]),
    ];
    for (const s of shapes) {
      expect(s).toMatchObject(gate);
      expect(JSON.stringify(s)).not.toContain("\uFFFD");
    }
    expect(shapes[0].ok).toBe(true);
    expect(shapes[4].ok).toBe(true);
    expect(shapes[6].restored).toBe(true);
  });

  it("account record face refusals and success carry the hard gate", async () => {
    const rows: any[] = (appendAccountRecord([], {
      accountId: "u1", kind: "register", at: "2026-12-01T00:00:00Z",
      tier: "free", detailZh: "注册自动免费档",
    }) as any).ledger;
    const dbOf = (rs: any[]) => ({
      prepare: (_sql: string) => ({
        bind: (accountId: string) => ({
          all: async () => ({ results: rs.filter((r) => r.account_id === accountId) }),
        }),
      }),
    }) as any;
    const denied: any = await planAccountRecordFace(dbOf(rows),
      { userId: "u2", role: "member" }, "u1", "2026-12-23T00:00:00Z");
    expect(denied).toMatchObject({ ok: false, ...gate });
    const unknown: any = await planAccountRecordFace(dbOf([]),
      { userId: "u9", role: "member" }, undefined, "2026-12-23T00:00:00Z");
    expect(unknown).toMatchObject({ ok: false, reason: "unknown_account", ...gate });
    const own: any = await planAccountRecordFace(dbOf(rows),
      { userId: "u1", role: "member" }, undefined, "2026-12-23T00:00:00Z");
    expect(own.ok).toBe(true);
    expect(own).toMatchObject(gate);
    expect(JSON.stringify(own)).not.toContain("\uFFFD");
  });
});
