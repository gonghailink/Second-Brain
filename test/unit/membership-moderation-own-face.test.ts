import { describe, expect, it } from "vitest";
import {
  decideSanction, decideAppeal, decideAppealReview,
} from "../../src/lib/membership-moderation-core";

// Own-face: inherited actorRole/levels/decision must never
// impersonate enforcement state, flipping getters are read
// once, ghost/hidden/symbol keys refuse named, unbounded
// reason/statement never trimmed whole. sellable=0.
describe("moderation decide own face", () => {
  it("inherited admin/levels/decision do not impersonate; inherited stray ignored", () => {
    const proto = { actorRole: "admin", currentLevel: 3, requestedLevel: 4, reason: "x", sellable: 1, price: 9 };
    expect(decideSanction(Object.create(proto)))
      .toMatchObject({ ok: false, reason: "admin_only", price: null });
    // own admin + inherited levels: levels read absent
    expect(decideSanction(Object.assign(Object.create(proto), { actorRole: "admin" })))
      .toMatchObject({ ok: false, reason: "invalid_level" });
    const appealProto = { currentLevel: 3, hasOpenAppeal: false, statement: "冤" };
    expect(decideAppeal(Object.create(appealProto)))
      .toMatchObject({ ok: false, reason: "no_sanction_to_appeal" });
    const reviewProto = { actorRole: "admin", hasOpenAppeal: true, currentLevel: 3, decision: "overturn" };
    expect(decideAppealReview(Object.create(reviewProto)))
      .toMatchObject({ ok: false, reason: "admin_only" });
    // clean producer shape still works, astral reason intact
    const ok = decideSanction({ actorRole: "admin", currentLevel: 0, requestedLevel: 1, reason: "刷屏😀" });
    expect(ok).toMatchObject({ ok: true, level: 1, sanction_reason: "刷屏😀", price: null });
    expect(JSON.stringify(ok)).not.toContain("�");
  });

  it("ghost/hidden/symbol/null/array/throwing getter refuse named", () => {
    const base = { actorRole: "admin", currentLevel: 0, requestedLevel: 1, reason: "x" };
    expect(decideSanction({ ...base, sellable: 1 } as never))
      .toMatchObject({ ok: false, reason: "moderation_input_invalid" });
    const hidden = { ...base };
    Object.defineProperty(hidden, "severe", { value: true, enumerable: false });
    expect(decideSanction(hidden)).toMatchObject({ ok: false, reason: "moderation_input_invalid" });
    expect(decideSanction({ ...base, [Symbol("s")]: 1 } as never))
      .toMatchObject({ ok: false, reason: "moderation_input_invalid" });
    expect(decideSanction(null as never)).toMatchObject({ ok: false, reason: "moderation_input_invalid" });
    expect(decideAppeal([] as never)).toMatchObject({ ok: false, reason: "moderation_input_invalid" });
    const throwing = { ...base };
    Object.defineProperty(throwing, "reason", { enumerable: true, get() { throw new Error("boom"); } });
    expect(decideSanction(throwing)).toMatchObject({ ok: false, reason: "moderation_input_invalid" });
    expect(decideAppealReview({ actorRole: "admin", hasOpenAppeal: true, currentLevel: 3, decision: "overturn", price: 1 } as never))
      .toMatchObject({ ok: false, reason: "moderation_input_invalid" });
  });

  it("flipping getters read once; unbounded text refused, clean shapes pass", () => {
    let levelReads = 0, severeReads = 0;
    const flip: Record<string, unknown> = { actorRole: "admin", currentLevel: 0, reason: "illegal" };
    Object.defineProperty(flip, "requestedLevel", {
      enumerable: true, get() { levelReads++; return levelReads === 1 ? 3 : 4; },
    });
    Object.defineProperty(flip, "severe", {
      enumerable: true, get() { severeReads++; return severeReads === 1; },
    });
    // severe jump to freeze judged and applied on the same read
    expect(decideSanction(flip)).toMatchObject({ ok: true, level: 3, severe: true });
    expect(levelReads).toBe(1);
    expect(severeReads).toBe(1);

    let decisionReads = 0;
    const review: Record<string, unknown> = { actorRole: "admin", hasOpenAppeal: true, currentLevel: 3 };
    Object.defineProperty(review, "decision", {
      enumerable: true, get() { decisionReads++; return decisionReads === 1 ? "overturn" : "uphold"; },
    });
    expect(decideAppealReview(review)).toMatchObject({ ok: true, decision: "overturn", level_after: 0 });
    expect(decisionReads).toBe(1);

    expect(decideSanction({ actorRole: "admin", currentLevel: 0, requestedLevel: 1, reason: "x".repeat(8193) }))
      .toMatchObject({ ok: false, reason: "reason_required" });
    expect(decideAppeal({ currentLevel: 2, hasOpenAppeal: false, statement: "冤".repeat(16385) }))
      .toMatchObject({ ok: false, reason: "statement_required" });
    expect(decideAppeal({ currentLevel: 2, hasOpenAppeal: false, statement: "误判😀" }))
      .toMatchObject({ ok: true, state: "open", statement: "误判😀" });
  });
});
