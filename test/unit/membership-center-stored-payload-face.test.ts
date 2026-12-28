import { describe, expect, it } from "vitest";
import {
  parseStoredPayload, parseStoredTags,
} from "../../src/lib/membership-stored-payload-core";
import { planBusinessAssistantFace }
  from "../../src/lib/membership-business-assistant-face-core";
import { planContentReviewFace }
  from "../../src/lib/membership-content-review-face-core";
import { planLightupFace }
  from "../../src/lib/membership-lightup-moment-core";
import { classifyWork }
  from "../../src/lib/membership-works-shelf-face-core";

const dbOf = (events: any[]) => ({
  prepare: () => ({ bind: () => ({ all: async () => ({ results: events }) }) }),
});
const big = JSON.stringify({ task_id: "big", category: "customer",
  title: "x".repeat(20000) });

describe("membership center stored payload face", () => {
  it("parser: null/array/scalar/oversize/non-string skip, object kept", () => {
    // payload "null" used to parse fine then throw TypeError
    // on the first field read, crashing the whole face.
    for (const bad of ["null", "[]", '"x"', "123", "true", "bad",
      big, 42, null, undefined, {}]) {
      expect(parseStoredPayload(bad)).toBeNull();
    }
    expect(parseStoredPayload('{"a":1}')).toEqual({ a: 1 });
    expect(parseStoredTags('["image",42,"page"]')).toEqual(["image", "page"]);
    expect(parseStoredTags('"image"')).toEqual([]);
    expect(parseStoredTags("[" + '"x",'.repeat(9000) + '"image"]'))
      .toEqual([]);
  });

  it("business face: polluted rows skip, true row kept, long id dropped",
    async () => {
      const r: any = await planBusinessAssistantFace(dbOf([
        { payload: "null", created_at: 500 },
        { payload: "[]", created_at: 490 },
        { payload: big, created_at: 480 },
        { payload: JSON.stringify({ task_id: "t".repeat(5000),
          category: "customer", title: "长id" }), created_at: 470 },
        { payload: JSON.stringify({ task_id: "t1",
          category: "customer", title: "跟进😀" }), created_at: 100 },
      ]) as any, { userId: "u1", role: "member" }, { allowed: true });
      expect(r.ok).toBe(true);
      expect(r.total_count).toBe(1);
      expect(r.tasks[0].task_id).toBe("t1");
      expect(r.tasks[0].title).toBe("跟进😀");
      expect(r.price).toBeNull();
    });

  it("content review + lightup: null payload rows do not crash",
    async () => {
      const review: any = await planContentReviewFace(dbOf([
        { event: "content_review_decided", payload: "null",
          created_at: 300 },
        { event: "content_review_submitted",
          payload: JSON.stringify({ review_id: "r1",
            category: "document", title: "稿件" }), created_at: 100 },
      ]) as any, { userId: "u1", role: "member" }, { allowed: true });
      expect(review.ok).toBe(true);
      expect(review.total_count).toBe(1);
      expect(review.submissions[0].status).toBe("pending");

      const light: any = await planLightupFace(dbOf([
        { id: "bad", event: "membership_entitlement_set",
          payload: "null", created_at: 300 },
        { id: "x".repeat(5000), event: "membership_entitlement_set",
          payload: JSON.stringify({ feature: "marketing_copy",
            action: "grant" }), created_at: 200 },
        { id: "e1", event: "membership_entitlement_set",
          payload: JSON.stringify({ feature: "marketing_copy",
            action: "grant" }), created_at: 100 },
      ]) as any, { userId: "u1", role: "member" });
      expect(light.ok).toBe(true);
      expect(light.pending_count).toBe(1);
      expect(light.pending[0].moment_id).toBe("e1");
    });

  it("works classify: prototype tag/ext never fakes a kind", () => {
    // TAG_KIND["constructor"] is inherited and truthy: the
    // old lookup returned a function as the work kind.
    expect(classifyWork('["constructor"]', "api")).toBe("document");
    expect(classifyWork("[]", "file.constructor")).toBe("document");
    expect(classifyWork('["image"]', "api")).toBe("image");
    expect(classifyWork("[]", "deck.pptx")).toBe("presentation");
    expect(classifyWork("[" + '"x",'.repeat(9000) + '"image"]', "api"))
      .toBe("document");
  });
});
