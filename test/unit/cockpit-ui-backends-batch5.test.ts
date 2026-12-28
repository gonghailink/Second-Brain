import { describe, expect, it } from "vitest";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { buildCockpitBackendsBatch5 } from "../../src/lib/cockpit-ui-backends-batch5";
import { connectedColumns } from "../../src/lib/cockpit-ui-api-core";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };

function fakeEnv() {
  const calls: { sql: string; binds: unknown[] }[] = [];
  const DB = {
    prepare(sql: string) {
      const call = { sql, binds: [] as unknown[] };
      calls.push(call);
      return {
        bind(...b: unknown[]) {
          call.binds = b;
          return this;
        },
        async all() {
          if (sql.includes("GROUP BY e.workspace_id")) {
            return {
              results: [
                { workspace_id: "ws-1", source: "api", entries: 3, latest_at: 9 },
              ],
            };
          }
          if (sql.includes("GROUP BY e.source")) {
            return {
              results: [{ source: "api", entries: 3, latest_at: 9 }],
            };
          }
          return {
            results: [
              { id: "ev1", entry_id: "e1", actor_id: "usr-x", event: "update", created_at: 9, read_flag: 1 },
            ],
          };
        },
        async first() {
          return { n: 2, ok: 1 };
        },
      };
    },
  };
  return { env: { DB } as never, calls };
}

describe("cockpit UI backends batch5 (UI注入五)", () => {
  it("batch5 connects exactly collection/notification/sovereignty", () => {
    const { env } = fakeEnv();
    expect(connectedColumns(buildCockpitBackendsBatch5(env))).toEqual([
      "collection",
      "notification",
      "user-data-sovereignty",
    ]);
  });

  it("full factory now connects 20/20 columns (batch6+batch7+batch8+batch9 added 8)", () => {
    const { env } = fakeEnv();
    expect(connectedColumns(buildCockpitBackends(env))).toHaveLength(20);
  });

  it("collection catalogue is session-scoped, read-only, no content", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch5(env);
    const r = (await b.collection!.catalogue({ session: member })) as {
      total_entries: number;
      ignition: string;
    };
    expect(r.total_entries).toBe(3);
    expect(r.ignition).toBe("commander_order_only");
    expect(calls[0].binds[0]).toBe("usr-m");
    expect(calls[0].binds[1] as number).toBeGreaterThan(Date.now());
    expect(calls[0].sql).not.toContain("content");
  });

  it("notification inbox excludes self, no payload; unread since window", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch5(env);
    const inbox = (await b.notification!.list_inbox(10, { session: member })) as {
      inbox: { read: boolean }[];
      read_state: string;
    };
    expect(inbox.inbox).toHaveLength(1);
    expect(inbox.inbox[0].read).toBe(true);
    expect(inbox.read_state).toBe("ack_ledger");
    expect(calls[0].binds[0]).toBe("usr-m");
    expect(calls[0].binds[1] as number).toBeGreaterThan(Date.now());
    expect(calls[0].binds.slice(2, 4)).toEqual(["usr-m", "usr-m"]);
    expect(calls[0].binds[4] as number).toBeGreaterThan(Date.now());
    expect(calls[0].binds[5]).toBe(10);
    expect(calls[0].sql).toContain("notification_ack");
    expect(calls[0].sql).not.toContain("ev.payload");
    const un = (await b.notification!.unread(123, { session: member })) as {
      unread: number;
      since: number;
      read_state: string;
    };
    expect(un.unread).toBe(2);
    expect(un.since).toBe(123);
    expect(un.read_state).toBe("ack_ledger");
    const unreadCall = calls.find((c) =>
      c.sql.includes("COUNT(DISTINCT ev.id)") && c.sql.includes("entry_events"))!;
    expect(unreadCall.sql).toContain("NOT EXISTS");
    expect(unreadCall.sql).toContain("notification_ack");
    expect(unreadCall.binds.slice(0, 3)).toEqual(["usr-m", "usr-m", 123]);
    expect(unreadCall.binds[3] as number).toBeGreaterThan(Date.now());
    expect(unreadCall.binds[4]).toBe("usr-m");
  });

  it("sovereignty export is own metadata only, admin cannot read others raw", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch5(env);
    const r = (await b["user-data-sovereignty"]!.export({ session: member })) as {
      total_entries: number;
      raw_content_included: boolean;
      admin_can_read_others_raw: boolean;
    };
    expect(r.total_entries).toBe(3);
    expect(r.raw_content_included).toBe(false);
    expect(r.admin_can_read_others_raw).toBe(false);
    expect(calls[0].sql).not.toContain("content");
  });

  it("missing session throws before any query", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch5(env);
    await expect(b.collection!.catalogue()).rejects.toThrow("no_session");
    await expect(b.notification!.unread()).rejects.toThrow("no_session");
    expect(calls).toHaveLength(0);
  });

  it("polluted stored rows rebuilt: lone/future dropped, prototype cadence defaulted", async () => {
    const future = Date.now() + 86_400_000;
    const DB = { prepare(sql: string) { return { bind() { return this; },
      async all() {
        if (sql.includes("GROUP BY e.workspace_id")) return { results: [
          { workspace_id: "ws\ud800", source: "api", entries: 5, latest_at: 9 },
          { workspace_id: "ws-1", source: "api\u{1f600}", entries: 2.9, latest_at: future }] };
        if (sql.includes("GROUP BY e.source")) return { results: [
          { source: "bad\ud800", entries: 9, latest_at: 9 },
          { source: "toString", entries: -5, latest_at: future },
          { source: "api\u{1f600}", entries: 3, latest_at: 9 }] };
        if (sql.includes("entry_events")) return { results: [
          { id: "ev-f", entry_id: "e1", actor_id: "usr-x", event: "update", created_at: future, read_flag: 0 },
          { id: "ev-b", entry_id: "e1", actor_id: "usr\ud800", event: "update", created_at: 9, read_flag: 0 },
          { id: "ev1", entry_id: "e1", actor_id: "usr-x", event: "update", created_at: 9, read_flag: 1 }] };
        return { results: [] };
      },
      async first() { return { n: -3 }; } }; } };
    const b = buildCockpitBackendsBatch5({ DB } as never);
    const cat = await b.collection!.catalogue({ session: member }) as any;
    expect(cat.sources).toEqual([
      { source: "toString", entries: 0, latest_at: null },
      { source: "api\u{1f600}", entries: 3, latest_at: 9 }]);
    expect(cat.total_entries).toBe(3);
    const fresh = await b.collection!.freshness_check({}, { session: member }) as any;
    expect(fresh.cadence_defaulted).toContain("toString");
    const inbox = await b.notification!.list_inbox(10, { session: member }) as any;
    expect(inbox.inbox.map((r: any) => r.id)).toEqual(["ev1"]);
    const un = await b.notification!.unread(future, { session: member }) as any;
    expect(un.unread).toBe(0); expect(un.since).toBeLessThanOrEqual(Date.now());
    const sov = await b["user-data-sovereignty"]!.export({ session: member }) as any;
    expect(sov.groups).toEqual([{ workspace_id: "ws-1", source: "api\u{1f600}", entries: 2, latest_at: null }]);
    expect(JSON.stringify([cat, inbox, sov])).not.toContain("\ufffd");
  });
});
