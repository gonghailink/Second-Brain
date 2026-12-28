import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch5 } from "../../src/lib/cockpit-ui-backends-batch5";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };

describe("cockpit batch5 join/future window face", () => {
  it("distinct counts, SQL time window, dedup, count cap, ack json guard", async () => {
    const calls: { sql: string; binds: unknown[] }[] = [];
    const future = Date.now() + 86_400_000;
    const DB = {
      prepare(sql: string) {
        const call = { sql, binds: [] as unknown[] };
        calls.push(call);
        return {
          bind(...b: unknown[]) { call.binds = b; return this; },
          async run() { return {}; },
          async first() { return { n: 1e308 }; },
          async all() {
            if (sql.includes("membership_account_record_events")) return { results: [] };
            if (sql.includes("data_pack:")) return { results: [] };
            if (sql.includes("GROUP BY e.workspace_id")) return { results: [
              { workspace_id: "ws-1", source: "api", entries: 1e308, latest_at: 9 },
              { workspace_id: "ws-1", source: "api", entries: 5, latest_at: 9 },
              { workspace_id: "ws-1", source: "api\u{1f600}", entries: 2, latest_at: 9 },
            ] };
            if (sql.includes("day_idx")) return { results: [
              { source: "api", day_idx: 20000, entries: 3 },
              { source: "api", day_idx: 20000, entries: 3 },
            ] };
            if (sql.includes("DISTINCT e.source")) return { results: [{ source: "api" }] };
            if (sql.includes("GROUP BY e.source")) return { results: [
              { source: "api", entries: 1e308, latest_at: 9 },
              { source: "api", entries: 5, latest_at: 9 },
              { source: "api\u{1f600}", entries: 3, latest_at: 9 },
            ] };
            if (sql.includes("entry_events")) return { results: [
              { id: "ev-f", entry_id: "e1", actor_id: "usr-x", event: "update", created_at: future, read_flag: 0 },
              { id: "ev1", entry_id: "e1", actor_id: "usr-x", event: "update", created_at: 9, read_flag: 1 },
              { id: "ev1", entry_id: "e1", actor_id: "usr-x", event: "update", created_at: 9, read_flag: 1 },
              null,
            ] };
            return { results: [] };
          },
        };
      },
    };
    const b = buildCockpitBackendsBatch5({ DB } as never);
    const before = Date.now();
    const cat = await b.collection!.catalogue({ session: member }) as any;
    expect(cat.sources).toEqual([
      { source: "api", entries: 0, latest_at: 9 },
      { source: "api\u{1f600}", entries: 3, latest_at: 9 },
    ]);
    expect(cat.total_entries).toBe(3);
    const catCall = calls.find((c) => c.sql.includes("GROUP BY e.source"))!;
    expect(catCall.sql).toContain("COUNT(DISTINCT e.id)");
    expect(catCall.sql).toContain("e.created_at > 0 AND e.created_at <= ?");
    expect(catCall.binds[0]).toBe("usr-m");
    expect(catCall.binds[1] as number).toBeGreaterThanOrEqual(before + 60_000);
    expect(catCall.binds[1] as number).toBeLessThanOrEqual(Date.now() + 60_000);

    const inbox = await b.notification!.list_inbox(10, { session: member }) as any;
    expect(inbox.inbox.map((r: any) => r.id)).toEqual(["ev1"]);
    const inboxCall = calls.find((c) => c.sql.includes("entry_events") && c.sql.includes("LIMIT ?"))!;
    expect(inboxCall.sql).toContain("ev.created_at > 0 AND ev.created_at <= ?");
    expect(inboxCall.sql).toContain("json_valid(ack.payload)");
    expect(inboxCall.binds).toHaveLength(6);
    expect(inboxCall.binds[5]).toBe(10);

    const un = await b.notification!.unread(123, { session: member }) as any;
    expect(un.unread).toBe(0);
    const unreadCall = calls.find((c) => c.sql.includes("COUNT(DISTINCT ev.id)"))!;
    expect(unreadCall.sql).toContain("ev.created_at >= ? AND ev.created_at <= ?");
    expect(unreadCall.sql).toContain("json_valid(ack.payload)");
    expect(unreadCall.binds[2]).toBe(123);
    expect(unreadCall.binds[4]).toBe("usr-m");

    const sov = await b["user-data-sovereignty"]!.export({ session: member }) as any;
    expect(sov.groups).toEqual([
      { workspace_id: "ws-1", source: "api", entries: 0, latest_at: 9 },
      { workspace_id: "ws-1", source: "api\u{1f600}", entries: 2, latest_at: 9 },
    ]);
    expect(sov.total_entries).toBe(2);

    const cad = await b.collection!.run_cadence({ session: member }) as any;
    expect(cad.scope).toBe("session_workspaces");
    const bucketCall = calls.find((c) => c.sql.includes("day_idx"))!;
    expect(bucketCall.sql).toContain("COUNT(DISTINCT e.id)");
    expect(bucketCall.sql).toContain("e.created_at <= ?");
    expect(JSON.stringify([cat, inbox, sov])).not.toContain("\ufffd");
    expect(JSON.stringify([cat, sov])).not.toContain("1e+308");
  });
});
