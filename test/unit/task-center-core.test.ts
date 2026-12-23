import { describe, expect, it } from "vitest";
import { buildTaskCenter } from "../../src/lib/task-center-core";

const orders = [
  { order_id: "o1", title: "定时采集", creator: "u1", assignee: "", state: "erp_order_created", updated_at: 10, scheduled_at: 9_999 },
  { order_id: "o2", title: "写稿", creator: "u1", assignee: "ai-1", state: "erp_order_assigned", updated_at: 20 },
  { order_id: "o3", title: "出图", creator: "u1", assignee: "ai-2", state: "erp_order_advanced", updated_at: 30 },
  { order_id: "o4", title: "旧活", creator: "u1", assignee: "ai-1", state: "erp_order_approved", updated_at: 40 },
];
const notes = [{ id: "n1", event: "update", created_at: 50, read: false }];

describe("task center face", () => {
  it("buckets scheduled/running/awaiting from erp+notification single source", () => {
    const r = buildTaskCenter({ orders, notifications: notes, switchAllowed: true, now: 100 });
    expect(r.locked).toBe(false);
    expect(r.scheduled.map((x) => x.order_id)).toEqual(["o1"]);
    expect(r.running.map((x) => x.order_id)).toEqual(["o2"]);
    expect(r.awaiting_decision.map((x) => x.order_id)).toEqual(["o3"]);
    expect(r.unread_notifications).toBe(1);
    expect(r.done_count).toBe(1);
    expect(r.price).toBeNull();
  });
  it("membership switch off locks titles, counts only", () => {
    const r = buildTaskCenter({ orders, notifications: notes, switchAllowed: false, now: 100 });
    expect(r.locked).toBe(true);
    expect(r.scheduled).toEqual([]);
    expect(r.counts).toEqual({ scheduled: 1, running: 1, awaiting_decision: 1 });
    expect(JSON.stringify(r)).not.toContain("写稿");
  });
  it("unknown state fail-closed into awaiting, never running", () => {
    const r = buildTaskCenter({ orders: [{ ...orders[1], state: "weird" }], notifications: [], switchAllowed: true, now: 100 });
    expect(r.running).toEqual([]);
    expect(r.awaiting_decision).toHaveLength(1);
  });
});
