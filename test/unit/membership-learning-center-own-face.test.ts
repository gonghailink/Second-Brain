import { describe, expect, it } from "vitest";
import {
  decideLearningProgress, planLearningCenterFace,
} from "../../src/lib/membership-learning-center-face-core";

const ev = (event: string, payload: any, created: number) => ({
  event, payload: JSON.stringify(payload), created_at: created,
});
const events = [
  ev("learning_lesson_started",
    { lesson_id: "l1", category: "brain", title: "大脑导航😀" }, 100),
  ev("learning_lesson_completed",
    { lesson_id: "l1", category: "brain", title: "大脑导航😀" }, 200),
  ev("learning_lesson_started",
    { lesson_id: "l2", category: "skill", title: "技能入门" }, 300),
];
function dbCapture() {
  const seen: any = {};
  const db = {
    prepare: (sql: string) => {
      seen.sql = sql;
      return {
        bind: (...args: unknown[]) => {
          seen.binds = args;
          return { all: async () => ({ results: events }) };
        },
      };
    },
  };
  return { db, seen };
}

describe("learning center own face", () => {
  it("inherited allowed/admin do not impersonate; accessor never invoked", async () => {
    const inheritedVerdict: any = Object.create({ allowed: true });
    expect(decideLearningProgress(inheritedVerdict, "start", "brain", "x"))
      .toMatchObject({ ok: false, reason: "learning_center_switch_off" });
    let calls = 0;
    const flipping: any = {};
    Object.defineProperty(flipping, "allowed", {
      enumerable: true, get: () => { calls++; return true; },
    });
    expect(decideLearningProgress(flipping, "start", "brain", "x").ok)
      .toBe(false);
    expect(calls).toBe(0);
    const { db } = dbCapture();
    const inheritedAdmin: any = Object.create({ role: "admin" });
    inheritedAdmin.userId = "u1";
    const r: any = await planLearningCenterFace(db as any,
      inheritedAdmin, { allowed: false, reason: "switch_off" });
    expect(r.can_learn).toBe(false);
    expect(r.lessons).toEqual([]);
    const hidden: any = { userId: "u1" };
    Object.defineProperty(hidden, "role",
      { enumerable: false, value: "admin" });
    const h: any = await planLearningCenterFace(db as any, hidden, null);
    expect(h.can_learn).toBe(false);
  });
  it("reason echo bounded clean; SQL window and ceiling bind", async () => {
    const { db, seen } = dbCapture();
    const dirty: any = await planLearningCenterFace(db as any,
      { userId: "u1", role: "member" },
      { allowed: false, reason: "bad\ud800" + "x".repeat(500) });
    expect(dirty.can_learn).toBe(false);
    expect(dirty.can_learn_reason).toBe("switch_off");
    expect(JSON.stringify(dirty)).not.toContain("�");
    const r: any = await planLearningCenterFace(db as any,
      { userId: "u1", role: "member" },
      { allowed: true, reason: "advanced_entitlement" });
    expect(r.can_learn).toBe(true);
    expect(r.total_count).toBe(2);
    expect(r.completed_count).toBe(1);
    expect(r.lessons.find((l: any) => l.lesson_id === "l1").title)
      .toContain("😀");
    expect(seen.sql).toContain("created_at > 0 AND created_at <= ?");
    expect(seen.sql).toContain("length(payload) BETWEEN 1 AND 16384");
    expect(seen.binds[0]).toBe("u1");
    expect(seen.binds[1]).toBeGreaterThan(Date.now());
    expect(seen.binds[1]).toBeLessThanOrEqual(Date.now() + 60_000);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });
  it("clean producer shapes still work; bad target refused", async () => {
    expect(decideLearningProgress(
      { allowed: true }, "complete", "brain", "大脑导航😀"))
      .toMatchObject({ ok: true, action: "complete", category: "brain" });
    const { db } = dbCapture();
    const a: any = await planLearningCenterFace(db as any,
      { userId: "root", role: "admin" }, null, "u1");
    expect(a.can_learn).toBe(true);
    expect(a.can_learn_reason).toBe("admin_superset_no_membership_gate");
    expect(a.total_count).toBe(2);
    const other: any = await planLearningCenterFace(db as any,
      { userId: "u1", role: "member" }, { allowed: true }, "u2");
    expect(other).toMatchObject({ ok: false, reason: "cannot_read_other_user" });
    const bad: any = await planLearningCenterFace(db as any,
      { userId: "u1", role: "member" }, { allowed: true }, "u\ud8002");
    expect(bad).toMatchObject({ ok: false, reason: "cannot_read_other_user" });
  });
});
