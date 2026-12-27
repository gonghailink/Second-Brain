import { describe, expect, it } from "vitest";
import {
  decideBusinessAssistantDispatch, planBusinessAssistantFace,
} from "../../src/lib/membership-business-assistant-face-core";
import { decideContentReviewSubmit }
  from "../../src/lib/membership-content-review-face-core";
import { decideCustomerServiceSubmit }
  from "../../src/lib/membership-customer-service-face-core";
import { decideFinanceCenterRecord }
  from "../../src/lib/membership-finance-center-face-core";
import { decideHealthCenterRecord }
  from "../../src/lib/membership-health-center-face-core";
import { decideLearningProgress }
  from "../../src/lib/membership-learning-center-face-core";
import { decideMarketingCopyCreate }
  from "../../src/lib/membership-marketing-copy-face-core";
import { recordScheduledDowngrade }
  from "../../src/lib/membership-account-record-store";

const on = { allowed: true, reason: "advanced_entitlement" };
const PROTO = ["toString", "constructor", "__proto__", "hasOwnProperty"];

describe("membership face prototype category", () => {
  it("prototype keys are not categories on any decide face", () => {
    for (const key of PROTO) {
      expect(decideBusinessAssistantDispatch(on, key, "跟进").ok).toBe(false);
      expect(decideContentReviewSubmit(on, key, "稿件").ok).toBe(false);
      expect(decideCustomerServiceSubmit(on, key, "问题").ok).toBe(false);
      expect(decideFinanceCenterRecord(on, key, "记账", 100).ok).toBe(false);
      expect(decideHealthCenterRecord(on, key, "记录").ok).toBe(false);
      expect(decideLearningProgress(on, "start", key, "课程").ok).toBe(false);
      expect(decideMarketingCopyCreate(on, key, "文案").ok).toBe(false);
    }
    const real: any = decideBusinessAssistantDispatch(on, "customer", "跟进");
    expect(real.ok).toBe(true);
    expect(real.category_zh).toBe("客户跟进");
    expect(real.price).toBeNull();
  });

  it("stored prototype-category rows are skipped, not counted", async () => {
    const ev = (payload: any, created: number) => ({
      payload: JSON.stringify(payload), created_at: created,
    });
    const db = {
      prepare: () => ({
        bind: () => ({
          all: async () => ({
            results: [
              ev({ task_id: "t1", category: "toString", title: "假任务" }, 100),
              ev({ task_id: "t2", category: "customer", title: "真任务" }, 200),
            ],
          }),
        }),
      }),
    };
    const r: any = await planBusinessAssistantFace(db as any,
      { userId: "u1", role: "member" }, on);
    expect(r.ok).toBe(true);
    expect(r.total_count).toBe(1);
    expect(r.tasks[0].task_id).toBe("t2");
    expect(r.purchasable).toBe(false);
  });

  it("prototype keys are not downgrade target tiers", async () => {
    for (const key of PROTO) {
      const r: any = await recordScheduledDowngrade({} as any, {
        accountId: "u1", targetTier: key,
        at: "2026-12-28T00:00:00.000Z",
      });
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("unknown_tier");
      expect(r.price).toBeNull();
    }
  });
});
