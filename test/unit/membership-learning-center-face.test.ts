import { describe, expect, it } from "vitest";
import {
  decideLearningProgress, planLearningCenterFace,
} from "../../src/lib/membership-learning-center-face-core";

const ev = (event: string, payload: any, created: number) => ({
  event, payload: JSON.stringify(payload), created_at: created,
});
const dbOf = (events: any[]) => ({
  prepare: () => ({
    bind: () => ({ all: async () => ({ results: events }) }),
  }),
});
const events = [
  ev("learning_lesson_started",
    { lesson_id: "l1", category: "brain", title: "大脑导航" }, 100),
  ev("learning_lesson_completed",
    { lesson_id: "l1", category: "brain", title: "大脑导航" }, 200),
  ev("learning_lesson_started",
    { lesson_id: "l2", category: "skill", title: "技能入门" }, 300),
  { event: "learning_lesson_started", payload: "bad", created_at: 400 },
  ev("learning_lesson_started",
    { lesson_id: "l3", category: "video", title: "x" }, 500),
];

describe("learning center switch face", () => {
  it("switch on: categories, own progress, completion counts", async () => {
    const r: any = await planLearningCenterFace(dbOf(events) as any,
      { userId: "u1", role: "member" },
      { allowed: true, reason: "advanced_entitlement" });
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.can_learn).toBe(true);
    expect(r.categories.length).toBe(5);
    expect(r.total_count).toBe(2);
    expect(r.completed_count).toBe(1);
    expect(r.in_progress_count).toBe(1);
    const l1 = r.lessons.find((l: any) => l.lesson_id === "l1");
    expect(l1.status).toBe("completed");
  });
  it("switch off: preview only, progress refused named", async () => {
    const r: any = await planLearningCenterFace(dbOf(events) as any,
      { userId: "u1", role: "member" },
      { allowed: false, reason: "switch_off" });
    expect(r.can_learn).toBe(false);
    expect(r.lessons).toEqual([]);
    expect(decideLearningProgress(
      { allowed: false, reason: "switch_off" }, "start", "brain", "x"))
      .toMatchObject({ ok: false, reason: "learning_center_switch_off" });
  });
  it("progress gate: bad action/category/title/non-boolean fail-closed", () => {
    expect(decideLearningProgress(
      { allowed: true }, "delete", "brain", "x").ok).toBe(false);
    expect(decideLearningProgress(
      { allowed: true }, "start", "video", "x").ok).toBe(false);
    expect(decideLearningProgress(
      { allowed: true }, "complete", "brain", "  ").ok).toBe(false);
    expect(decideLearningProgress(
      { allowed: "yes" }, "start", "brain", "x").ok).toBe(false);
    expect(decideLearningProgress(
      { allowed: true }, "complete", "skill", "技能入门"))
      .toMatchObject({ ok: true, action: "complete", category: "skill" });
  });
  it("other user refused, admin superset", async () => {
    const r: any = await planLearningCenterFace(dbOf(events) as any,
      { userId: "u1", role: "member" }, { allowed: true }, "u2");
    expect(r).toMatchObject({ ok: false, reason: "cannot_read_other_user" });
    const a: any = await planLearningCenterFace(dbOf(events) as any,
      { userId: "root", role: "admin" }, null, "u1");
    expect(a.can_learn).toBe(true);
    expect(a.total_count).toBe(2);
  });
});
