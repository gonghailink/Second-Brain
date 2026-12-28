import { describe, expect, it } from "vitest";
import { validStoredCreatedAt }
  from "../../src/lib/membership-stored-payload-core";
import { planBusinessAssistantFace }
  from "../../src/lib/membership-business-assistant-face-core";
import { planContentReviewFace }
  from "../../src/lib/membership-content-review-face-core";
import { planLearningCenterFace }
  from "../../src/lib/membership-learning-center-face-core";
import { planLightupFace }
  from "../../src/lib/membership-lightup-moment-core";

const dbOf = (events: any[]) => ({
  prepare: () => ({ bind: () => ({ all: async () => ({ results: events }) }) }),
});
const FUTURE = Date.now() + 86_400_000;

describe("membership center stored time face", () => {
  it("helper: future/NaN/string/non-positive skip, true kept", () => {
    const now = 1_000_000;
    for (const bad of [now + 60_001, NaN, Infinity, "999", 0, -1,
      null, undefined, {}]) {
      expect(validStoredCreatedAt(bad, now)).toBe(false);
    }
    expect(validStoredCreatedAt(now, now)).toBe(true);
    expect(validStoredCreatedAt(now + 60_000, now)).toBe(true);
    expect(validStoredCreatedAt(100, NaN)).toBe(false);
  });

  it("business: future/bad-time tasks never top the face", async () => {
    const task = (id: string) => JSON.stringify({
      task_id: id, category: "customer", title: id });
    const r: any = await planBusinessAssistantFace(dbOf([
      { payload: task("future"), created_at: FUTURE },
      { payload: task("nan"), created_at: NaN },
      { payload: task("str"), created_at: "9999999999999" },
      { payload: task("zero"), created_at: 0 },
      { payload: task("true"), created_at: 100 },
    ]) as any, { userId: "u1", role: "member" }, { allowed: true });
    expect(r.total_count).toBe(1);
    expect(r.tasks[0].task_id).toBe("true");
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });

  it("review/learning/lightup: future state rows decide nothing",
    async () => {
      const review: any = await planContentReviewFace(dbOf([
        { event: "content_review_decided", created_at: FUTURE,
          payload: JSON.stringify({ review_id: "r1",
            decision: "approved" }) },
        { event: "content_review_submitted", created_at: FUTURE,
          payload: JSON.stringify({ review_id: "r2",
            category: "document", title: "未来稿" }) },
        { event: "content_review_submitted", created_at: 100,
          payload: JSON.stringify({ review_id: "r1",
            category: "document", title: "真稿" }) },
      ]) as any, { userId: "u1", role: "member" }, { allowed: true });
      expect(review.total_count).toBe(1);
      expect(review.submissions[0].status).toBe("pending");

      const lesson = JSON.stringify({ lesson_id: "l1",
        category: "brain", title: "课" });
      const learn: any = await planLearningCenterFace(dbOf([
        { event: "learning_lesson_started", payload: lesson,
          created_at: 100 },
        { event: "learning_lesson_completed", payload: lesson,
          created_at: FUTURE },
      ]) as any, { userId: "u1", role: "member" }, { allowed: true });
      expect(learn.total_count).toBe(1);
      expect(learn.lessons[0].status).toBe("in_progress");
      expect(learn.completed_count).toBe(0);

      const light: any = await planLightupFace(dbOf([
        { id: "future", event: "membership_entitlement_set",
          created_at: FUTURE,
          payload: JSON.stringify({ feature: "marketing_copy",
            action: "revoke" }) },
        { id: "e1", event: "membership_entitlement_set",
          created_at: 100,
          payload: JSON.stringify({ feature: "marketing_copy",
            action: "grant" }) },
      ]) as any, { userId: "u1", role: "member" }, undefined, 1000);
      expect(light.pending_count).toBe(1);
      expect(light.pending[0].moment_id).toBe("e1");
      expect(light.price).toBeNull();
    });
});
