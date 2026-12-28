import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch5 } from "../../src/lib/cockpit-ui-backends-batch5";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };

describe("cockpit batch5 notification future window face", () => {
  it("ack/reclaim/renewal SQL windows, payload guards, ceiling binds", async () => {
    const calls: { sql: string; binds: unknown[] }[] = [];
    const past = Date.now() - 86_400_000;
    const grant = JSON.stringify({
      feature: "data_pack:energy", action: "grant",
      expires_at: past, order_id: "ord-\u{1f600}",
    });
    const DB = {
      prepare(sql: string) {
        const call = { sql, binds: [] as unknown[] };
        calls.push(call);
        return {
          bind(...b: unknown[]) { call.binds = b; return this; },
          async run() { return {}; },
          async first() { return null; },
          async all() {
            if (sql.includes("membership_account_record_events"))
              return { results: [] };
            if (sql.includes("data_pack:"))
              return { results: [{ id: "g1", payload: grant, created_at: past }] };
            if (sql.includes("entry_events"))
              return { results: [{ id: "ev1", entry_id: "e1", actor_id: "usr-x",
                event: "update", created_at: 9, read_flag: 0 }] };
            return { results: [] };
          },
        };
      },
    };
    const b = buildCockpitBackendsBatch5({ DB } as never);
    const before = Date.now();
    const inbox = await b.notification!.list_inbox(10, { session: member }) as any;
    // Expired pack notice survives, unread (ack first() null), emoji intact.
    expect(inbox.inbox.some((r: any) => r.read === false)).toBe(true);
    expect(JSON.stringify(inbox)).not.toContain("\ufffd");

    const ledger = calls.find((c) => c.sql.includes("membership_account_record_events"))!;
    expect(ledger.sql).toContain("typeof(seq) IN ('integer', 'real') AND seq > 0");

    const reclaim = calls.find((c) => c.sql.includes("data_pack:"))!;
    expect(reclaim.sql).toContain("created_at > 0 AND created_at <= ?");
    expect(reclaim.sql).toContain("length(payload) BETWEEN 1 AND 16384");
    expect(reclaim.binds[0]).toBe("usr-m");
    expect(reclaim.binds[1] as number).toBeGreaterThanOrEqual(before + 60_000);
    expect(reclaim.binds[1] as number).toBeLessThanOrEqual(Date.now() + 60_000);

    const insert = calls.find((c) => c.sql.includes("INSERT INTO admin_events"))!;
    expect(insert.sql).toContain("created_at > 0 AND created_at <= ?");
    expect(insert.sql).toContain("length(payload) BETWEEN 1 AND 16384");
    expect(insert.binds[4]).toBe("usr-m");
    expect(insert.binds[5] as number).toBeGreaterThanOrEqual(before + 60_000);

    const ack = calls.find((c) => c.sql.includes("event = 'notification_ack'") &&
      c.sql.includes("LIMIT 1"))!;
    expect(ack.sql).toContain("created_at > 0 AND created_at <= ?");
    expect(ack.sql).toContain("length(payload) BETWEEN 1 AND 16384");
    expect(ack.binds[0]).toBe("usr-m");
    expect(ack.binds[1] as number).toBeGreaterThanOrEqual(before + 60_000);

    const inboxCall = calls.find((c) => c.sql.includes("entry_events") &&
      c.sql.includes("LIMIT ?"))!;
    expect(inboxCall.sql).toContain("ack.created_at > 0 AND ack.created_at <= ?");
    expect(inboxCall.sql).toContain("length(ack.payload) BETWEEN 1 AND 16384");
    expect(inboxCall.binds).toHaveLength(6);
    expect(inboxCall.binds[5]).toBe(10);

    const un = await b.notification!.unread(123, { session: member }) as any;
    expect(un.unread).toBeGreaterThanOrEqual(1);
    const unreadCall = calls.find((c) => c.sql.includes("COUNT(DISTINCT ev.id)"))!;
    expect(unreadCall.sql).toContain("ack.created_at > 0 AND ack.created_at <= ?");
    expect(unreadCall.sql).toContain("length(ack.payload) BETWEEN 1 AND 16384");
    expect(unreadCall.binds[4]).toBe("usr-m");
    expect(unreadCall.binds[5] as number).toBeGreaterThanOrEqual(before + 60_000);
  });
});
