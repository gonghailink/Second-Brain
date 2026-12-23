import { describe, expect, it } from "vitest";
import { appendAccountRecord } from "../../src/lib/membership-account-record-core";
import { deriveRenewalReminder } from "../../src/lib/membership-renewal-reminder-core";

function ledger(expiresAt: string) {
  let rows: any[] = [];
  const add = (e: any) => {
    const r: any = appendAccountRecord(rows, e);
    expect(r.ok).toBe(true);
    rows = r.ledger;
  };
  add({ accountId: "u1", kind: "register", at: "2026-12-01T00:00:00Z", tier: "free", detailZh: "注册自动免费档" });
  add({ accountId: "u1", kind: "order", at: "2026-12-02T00:00:00Z", detailZh: "下单中级档", orderRef: "ord-1" });
  add({ accountId: "u1", kind: "payment", at: "2026-12-02T01:00:00Z", detailZh: "已付款", orderRef: "ord-1" });
  add({ accountId: "u1", kind: "upgrade", at: "2026-12-02T02:00:00Z", tier: "medium", expiresAt, detailZh: "自动升级中级档" });
  return rows;
}

describe("renewal reminder for notification inbox", () => {
  it("due within reminder window: named reminder item", () => {
    const r: any = deriveRenewalReminder(ledger("2027-01-02T00:00:00Z"), "u1", "2026-12-30T00:00:00Z");
    expect(r).not.toBeNull();
    expect(r.event).toBe("membership_renewal_reminder");
    expect(r.id).toBe("renewal-reminder:2027-01-02T00:00:00Z");
    expect(r.days_remaining).toBe(3);
    expect(r.summary_zh).toContain("续费");
    expect(r.price).toBeNull();
  });
  it("not yet due: no reminder", () => {
    expect(deriveRenewalReminder(ledger("2027-03-02T00:00:00Z"), "u1", "2026-12-30T00:00:00Z")).toBeNull();
  });
  it("free / unknown account: no reminder, no invented record", () => {
    expect(deriveRenewalReminder([], "u9", "2026-12-30T00:00:00Z")).toBeNull();
  });
  it("grace period still reminds (readonly, renew to restore)", () => {
    const r: any = deriveRenewalReminder(ledger("2027-01-02T00:00:00Z"), "u1", "2027-01-04T00:00:00Z");
    expect(r).not.toBeNull();
    expect(r.state).toBe("grace");
  });
});

import { buildCockpitBackendsBatch5 } from "../../src/lib/cockpit-ui-backends-batch5";

describe("notification column wiring", () => {
  it("inbox head + unread include due reminder; ack clears unread", async () => {
    const rows = ledger(new Date(Date.now() + 3 * 86400000).toISOString());
    let acked = false;
    const db = {
      prepare: (sql: string) => ({
        bind: (..._a: any[]) => ({
          all: async () => ({ results: sql.includes("membership_account_record_events") ? rows : [] }),
          first: async () => sql.includes("COUNT(*)")
            ? { n: 0 } : (acked ? { n: 1 } : null),
        }),
      }),
    };
    const backends: any = buildCockpitBackendsBatch5({ DB: db } as any);
    const ctx = { session: { userId: "u1", role: "member" } };
    const inbox = await backends.notification.list_inbox(50, ctx);
    expect(inbox.inbox[0].event).toBe("membership_renewal_reminder");
    expect(inbox.inbox[0].read).toBe(false);
    expect((await backends.notification.unread(undefined, ctx)).unread).toBe(1);
    acked = true;
    expect((await backends.notification.unread(undefined, ctx)).unread).toBe(0);
  });
});
