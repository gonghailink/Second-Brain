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
import { planCreationCenterFace }
  from "../../src/lib/membership-creation-center-face-core";
import { planWorksShelfFace }
  from "../../src/lib/membership-works-shelf-face-core";

const on = { allowed: true, reason: "advanced_entitlement" };
const LONE_HIGH = "标题\ud800尾";
const LONE_LOW = "标题\udc00尾";
// Astral character straddling the 80-char title budget, and one
// wholly inside it.
const STRADDLE = "a".repeat(79) + "\u{1F600}";
const INSIDE = "a".repeat(78) + "\u{1F600}";

const decides: Array<(title: string) => any> = [
  (t) => decideBusinessAssistantDispatch(on, "customer", t),
  (t) => decideContentReviewSubmit(on, "document", t),
  (t) => decideCustomerServiceSubmit(on, "account", t),
  (t) => decideFinanceCenterRecord(on, "income", t, 100),
  (t) => decideHealthCenterRecord(on, "sleep", t),
  (t) => decideLearningProgress(on, "start", "brain", t),
  (t) => decideMarketingCopyCreate(on, "product", t),
];

describe("membership center title lone surrogate", () => {
  it("lone-surrogate titles are refused on every decide face", () => {
    for (const decide of decides) {
      for (const bad of [LONE_HIGH, LONE_LOW]) {
        const r = decide(bad);
        expect(r.ok).toBe(false);
        expect(r.price).toBeNull();
      }
      // A pair straddling the budget is dropped whole, never split;
      // a pair inside the budget is kept intact.
      const cut = decide(STRADDLE);
      expect(cut.ok).toBe(true);
      expect(cut.title).toBe("a".repeat(79));
      const kept = decide(INSIDE);
      expect(kept.ok).toBe(true);
      expect(kept.title).toBe(INSIDE);
    }
  });

  it("stored lone-surrogate title falls back to id, bad id row skipped", async () => {
    const ev = (payload: any, created: number) => ({
      payload: JSON.stringify(payload), created_at: created,
    });
    const db = {
      prepare: () => ({
        bind: () => ({
          all: async () => ({
            results: [
              ev({ task_id: "bad\ud800", category: "customer", title: "坏号" }, 400),
              ev({ task_id: "t1", category: "customer", title: LONE_HIGH }, 300),
              ev({ task_id: "t2", category: "customer", title: STRADDLE }, 200),
              ev({ task_id: "t3", category: "customer", title: INSIDE }, 100),
            ],
          }),
        }),
      }),
    };
    const r: any = await planBusinessAssistantFace(db as any,
      { userId: "u1", role: "member" }, on);
    expect(r.ok).toBe(true);
    expect(r.total_count).toBe(3);
    expect(r.tasks.map((t: any) => [t.task_id, t.title])).toEqual([
      ["t1", "t1"],
      ["t2", "a".repeat(79)],
      ["t3", INSIDE],
    ]);
    expect(r.purchasable).toBe(false);
  });

  it("creation and works title lines never emit a lone surrogate", async () => {
    const entries = [
      { id: "e1", content: LONE_HIGH, tags: "[]", source: "api", created_at: 300 },
      { id: "e2", content: STRADDLE, tags: "[]", source: "api", created_at: 200 },
      { id: "e3", content: INSIDE, tags: "[]", source: "api", created_at: 100 },
    ];
    const dbOf = (events: any[]) => ({
      prepare: (sql: string) => ({
        bind: (..._args: any[]) => ({
          all: async () => ({
            results: sql.includes("admin_events")
              ? events
              : sql.includes("FROM entries") ? entries : [],
          }),
        }),
      }),
    });
    const ev = (payload: any, created: number) => ({
      actor_id: "u1", event: "erp_order_created",
      payload: JSON.stringify(payload), created_at: created,
    });
    const creation: any = await planCreationCenterFace(
      dbOf([
        ev({ order_id: "bad\udc00", title: "坏号单", creator: "u1" }, 500),
        ev({ order_id: "erp-1", title: LONE_LOW, creator: "u1" }, 400),
      ]) as any,
      { userId: "u1", role: "member" }, undefined, Date.parse("2026-12-28T00:00:00Z"));
    expect(creation.ok).toBe(true);
    expect(creation.items.map((i: any) => [i.id, i.title])).toEqual([
      ["erp-1", "erp-1"],
      ["e1", "未命名创作"],
      ["e2", "a".repeat(79)],
      ["e3", INSIDE],
    ]);
    expect(creation.purchasable).toBe(false);

    const works: any = await planWorksShelfFace(
      dbOf([]) as any, { userId: "u1", role: "member" },
      undefined, undefined, Date.parse("2026-12-28T00:00:00Z"));
    expect(works.ok).toBe(true);
    expect(works.items.map((i: any) => [i.id, i.title])).toEqual([
      ["e1", "未命名作品"],
      ["e2", "a".repeat(79)],
      ["e3", INSIDE],
    ]);
    expect(works.purchasable).toBe(false);
  });
});
