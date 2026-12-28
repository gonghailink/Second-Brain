import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch8 } from "../../src/lib/cockpit-ui-backends-batch8";

// Batch8 catalogue + task_center unread were the remaining
// join/future hole (batch5/6/7/11/base sealed): COUNT(*) over the
// memberships JOIN doubled entries/unread on duplicate membership
// rows, future entries/events counted (future MAX poisoned
// latest_at), a text valid_until never expires under SQLite type
// ordering, 50 polluted source groups ate the catalogue LIMIT
// window, and one malformed ack payload made json_extract throw
// the whole task_center face down.
function fakeEnv() {
  const calls: { sql: string; binds: unknown[] }[] = [];
  const DB = {
    prepare(sql: string) {
      const call = { sql, binds: [] as unknown[] };
      calls.push(call);
      return {
        bind(...b: unknown[]) { call.binds = b; return this; },
        async run() { return { success: true }; },
        async all() {
          if (sql.includes("COALESCE(e.source")) {
            return { results: [
              { source: "aladdin\u{1F600}", entries: 7, latest_at: Date.now() },
              { source: "bad\ud800src", entries: 100, latest_at: Date.now() },
            ] };
          }
          return { results: [] };
        },
        async first() {
          if (sql.includes("COUNT(DISTINCT ev.id) AS n")) return { n: 3 };
          return null;
        },
      };
    },
  };
  return { env: { DB } as never, calls };
}

const admin = { session: { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 } };

describe("cockpit batch8 join/future window face", () => {
  it("catalogue + unread SQL carry DISTINCT, time windows, ack guard; faces stay honest", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch8(env);
    const before = Date.now();
    const c = await b["data-sale"]!.catalogue(admin) as {
      families: { source: string; entries: number }[];
      total_entries: number; sellable: number; pricing: null;
    };
    const tc = await b.erp!.task_center(50, admin) as {
      unread_notifications: number; price: null;
    };
    const after = Date.now();

    const cat = calls.find((x) => x.sql.includes("COALESCE(e.source"))!;
    expect(cat.sql).toContain("COUNT(DISTINCT e.id)");
    expect(cat.sql).toContain("e.created_at > 0 AND e.created_at <= ?");
    expect(cat.sql).toContain("typeof(e.valid_until) IN ('integer', 'real')");
    expect(cat.sql).toContain("LIMIT 500");
    expect(cat.binds[0]).toBe("usr-a");
    expect(cat.binds[1] as number).toBeGreaterThanOrEqual(before + 60_000);
    expect(cat.binds[1] as number).toBeLessThanOrEqual(after + 60_000);
    expect(cat.binds[2] as number).toBeGreaterThanOrEqual(before);
    expect(cat.binds[2] as number).toBeLessThanOrEqual(after);

    const unread = calls.find((x) => x.sql.includes("entry_events ev"))!;
    expect(unread.sql).toContain("COUNT(DISTINCT ev.id) AS n");
    expect(unread.sql).toContain("ev.created_at > 0 AND ev.created_at <= ?");
    expect(unread.sql).toContain("json_valid(ack.payload)");
    expect(unread.sql).toContain("length(ack.payload) <= 16384");
    expect(unread.binds[2] as number).toBeGreaterThanOrEqual(before + 60_000);
    expect(unread.binds[2] as number).toBeLessThanOrEqual(after + 60_000);

    // Rebuilt rows only: polluted source skipped, astral label whole.
    expect(c.families.map((f) => f.source)).toEqual(["aladdin\u{1F600}"]);
    expect(c.total_entries).toBe(7);
    expect(c.sellable).toBe(0);
    expect(c.pricing).toBeNull();
    expect(tc.unread_notifications).toBe(3);
    expect(tc.price).toBeNull();
    expect(JSON.stringify({ c, tc })).not.toContain("\ufffd");
  });
});
