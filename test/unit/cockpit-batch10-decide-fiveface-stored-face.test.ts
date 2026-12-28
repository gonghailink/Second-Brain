import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";

const admin = { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 };
const FUTURE = Date.now() + 86_400_000;

function backend(rows: unknown[], orders: unknown[] = [], unread = 0) {
  const written: unknown[][] = [];
  const DB = {
    prepare: (sql: string) => ({
      bind: (...b: unknown[]) => ({
        all: async () => ({
          results: sql.includes("content_review_submitted") ? rows
            : sql.includes("erp_order_") ? orders : [],
        }),
        first: async () => (sql.includes("COUNT(DISTINCT ev.id)") ? { n: unread } : null),
        run: async () => { written.push(b); return { success: true }; },
      }),
    }),
  };
  return {
    b: buildCockpitBackendsBatch10({ DB } as never)["membership-switch"]!,
    written,
  };
}

describe("cockpit batch10 decide + five-face stored face", () => {
  it("polluted decide rows: null/future/oversize never decide, true pending decides", async () => {
    const rows = [
      { event: "content_review_submitted", actor_id: "usr-m",
        payload: JSON.stringify({ review_id: "cr-1" }), created_at: 100 },
      { event: "content_review_decided", actor_id: "usr-x",
        payload: "null", created_at: 200 },
      { event: "content_review_decided", actor_id: "usr-x",
        payload: JSON.stringify({ review_id: "cr-1", decision: "approved" }),
        created_at: FUTURE },
      { event: "content_review_decided", actor_id: "usr-x",
        payload: JSON.stringify({ review_id: "cr-1", decision: "rejected",
          pad: "x".repeat(20_000) }), created_at: 300 },
      { event: "content_review_decided", actor_id: "usr-x",
        payload: JSON.stringify({ review_id: "cr-other", decision: "rejected" }),
        created_at: 400 },
    ];
    const { b, written } = backend(rows);
    const r: any = await b.content_review_decide("cr-1", "approved", "ok",
      { session: admin });
    expect(r).toMatchObject({ ok: true, review_id: "cr-1", decision: "approved" });
    expect(written).toHaveLength(1);
  });

  it("lone-surrogate submitter row skipped, review not found", async () => {
    const rows = [
      { event: "content_review_submitted", actor_id: "usr-\ud800",
        payload: JSON.stringify({ review_id: "cr-2" }), created_at: 100 },
    ];
    const { b, written } = backend(rows);
    const r: any = await b.content_review_decide("cr-2", "approved", "",
      { session: admin });
    expect(r.ok).toBe(false);
    expect(written).toHaveLength(0);
  });

  it("five-face orders rebuilt, unread capped, no U+FFFD", async () => {
    const orders = [
      { event: "erp_order_created", created_at: 100,
        payload: JSON.stringify({ order_id: "o-1", title: "真单😀",
          creator: "usr-m", assignee: "", scheduled_at: FUTURE }) },
      { event: "erp_order_created", created_at: FUTURE,
        payload: JSON.stringify({ order_id: "o-future", title: "未来单" }) },
      { event: "erp_order_assigned", created_at: 200,
        payload: JSON.stringify({ order_id: "o-1", title: "重复单" }) },
      { event: "erp_order_assigned", created_at: 300,
        payload: JSON.stringify({ order_id: "o-2", title: "坏\ud800题",
          creator: "x".repeat(500), scheduled_at: 9e15 }) },
      { event: "erp_order_created", created_at: 400, payload: "null" },
    ];
    const { b } = backend([], orders, 999_999_999);
    const r: any = await b.five_face_overview({ session: admin });
    expect(r.price).toBeNull();
    const task = r.faces.find((f: any) => f.face === "task");
    expect(task.count).toBe(2); // o-1 scheduled + o-2 running, dup/future/null dropped
    expect(JSON.stringify(r)).not.toContain("�");
    expect(task.attention).toBeLessThanOrEqual(10_000);
  });
});
