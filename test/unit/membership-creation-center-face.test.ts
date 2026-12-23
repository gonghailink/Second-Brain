import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-creation-center.js";
import { planCreationCenterFace } from "../../src/lib/membership-creation-center-face-core";
import { appendAccountRecord } from "../../src/lib/membership-account-record-core";

const NOW = Date.parse("2026-12-23T00:00:00Z");
function ledger(tier = "medium") {
  let rows: any[] = [];
  const add = (e: any) => {
    const r: any = appendAccountRecord(rows, e);
    expect(r.ok).toBe(true);
    rows = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-01T00:00:00Z", tier: "free", detailZh: "注册自动免费档" });
  if (tier !== "free") {
    add({ accountId: "u1", kind: "upgrade", at: "2026-12-02T00:00:00Z", tier, detailZh: "付费升级", expiresAt: "2027-12-02T00:00:00Z" });
  }
  return rows;
}
const ev = (event: string, payload: any, created: number, actor = "u1") => ({
  actor_id: actor, event, payload: JSON.stringify(payload), created_at: created,
});
const dbOf = (ledgerRows: any[], events: any[], entries: any[]) => ({
  prepare: (sql: string) => ({
    bind: (...args: any[]) => ({
      all: async () => ({
        results: sql.includes("admin_events")
          ? events
          : sql.includes("FROM entries")
            ? entries
            : ledgerRows.filter((r) => r.account_id === args[0]),
      }),
    }),
  }),
});

describe("creation center cockpit face", () => {
  it("one face: work-order outcomes, channels, brain docs/pages/images", async () => {
    const events = [
      ev("erp_order_created", { order_id: "erp-1", title: "做落地页", creator: "u1", assignee: "" }, 100),
      ev("erp_order_approved", { order_id: "erp-1", title: "做落地页", creator: "u1", assignee: "ai" }, 300),
      ev("erp_order_created", { order_id: "erp-2", title: "别人的单", creator: "u2", assignee: "" }, 400, "u2"),
      ev("collab_channel_created", { channel_id: "ch-1" }, 200),
      ev("collab_message_posted", { channel_id: "ch-1", body: "hi" }, 250),
      { actor_id: "u1", event: "erp_order_created", payload: "not-json", created_at: 500 },
    ];
    const entries = [
      { id: "e1", content: "# 季度报告\n正文不应外露全文", tags: '["doc"]', source: "api", created_at: 350 },
      { id: "e2", content: "海报图", tags: '["image"]', source: "api", created_at: 150 },
      { id: "e3", content: "活动页", tags: '["page"]', source: "browser", created_at: 50 },
    ];
    const r: any = await planCreationCenterFace(
      dbOf(ledger(), events, entries) as any,
      { userId: "u1", role: "member" }, undefined, NOW);
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.items.map((i: any) => [i.kind, i.title])).toEqual([
      ["document", "季度报告"],
      ["work_order", "做落地页"],
      ["channel", "ch-1"],
      ["image", "海报图"],
      ["page", "活动页"],
    ]);
    expect(r.items[1].state_zh).toBe("已批准");
    expect(r.total_count).toBe(5);
    expect(r.counts).toEqual({ work_order: 1, channel: 1, document: 1, page: 1, image: 1 });
    expect(r.can_view_full).toBe(true);
    expect(r.truncated).toBe(false);
    expect(JSON.stringify(r)).not.toContain("正文不应外露全文");
    expect(JSON.stringify(r)).not.toContain("别人的单");
  });

  it("free tier basic view is capped, membership switch decides full", async () => {
    const entries = Array.from({ length: 25 }, (_, i) => ({
      id: "e" + i, content: "文档" + i, tags: "[]", source: "api", created_at: i,
    }));
    const r: any = await planCreationCenterFace(
      dbOf(ledger("free"), [], entries) as any,
      { userId: "u1", role: "member" }, undefined, NOW);
    expect(r.can_view_full).toBe(false);
    expect(r.items.length).toBe(20);
    expect(r.total_count).toBe(25);
    expect(r.truncated).toBe(true);
    expect(r.summary_zh).toContain("免费基础版");
  });

  it("other user refused; admin audits", async () => {
    const denied: any = await planCreationCenterFace(
      dbOf(ledger(), [], []) as any, { userId: "u9", role: "member" }, "u1", NOW);
    expect(denied.ok).toBe(false);
    const admin: any = await planCreationCenterFace(
      dbOf(ledger(), [], []) as any, { userId: "root", role: "admin" }, "u1", NOW);
    expect(admin.ok).toBe(true);
    expect(admin.can_view_full).toBe(true);
  });

  it("frontend renders backend fields and refuses malformed payloads", async () => {
    const good: any = await planCreationCenterFace(
      dbOf(ledger(), [], [{ id: "e1", content: "报告", tags: "[]", source: "api", created_at: 1 }]) as any,
      { userId: "u1", role: "member" }, undefined, NOW);
    const html = client.renderCreationCenter(good);
    expect(html).toContain("报告");
    expect(html).toContain("创作中心");
    const fetchOf = (result: any) => async () => ({ ok: true, json: async () => ({ result }) });
    await expect(client.callCreationCenter(fetchOf(good))).resolves.toEqual(good);
    await expect(client.callCreationCenter(fetchOf({ ...good, price: 100 })))
      .rejects.toThrow("bad_creation_center_response");
    await expect(client.callCreationCenter(fetchOf({ ...good, total_count: 99 })))
      .rejects.toThrow("bad_creation_center_response");
  });
});
