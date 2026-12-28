import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch11 } from "../../src/lib/cockpit-ui-backends-batch11";

const admin = { session: { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 } };
const now = Date.now();

function fakeDb() {
  const inserts: { sql: string; binds: unknown[] }[] = [];
  const db = {
    prepare(sql: string) {
      const stmt = {
        first: () => stmt.bind().first(),
        all: () => stmt.bind().all(),
        run: () => stmt.bind().run(),
        bind(...binds: unknown[]) {
          return {
            async all() {
              if (sql.includes("ev.entry_id AS")) {
                return { results: [
                  { id: "ev-future", entry_id: "e1", actor_id: "u1", event: "created", created_at: now + 86_400_000 },
                  { id: "ev\ud800x", entry_id: "e1", actor_id: "u1", event: "created", created_at: now - 1000 },
                  { id: "ev-real", entry_id: "e\ud800", actor_id: "u1", event: "created", created_at: now - 2000 },
                  { id: "ev-real", entry_id: "e1", actor_id: "u1", event: "created", created_at: now - 3000 },
                  { id: "ev-real", entry_id: "e1", actor_id: "u1", event: "updated", created_at: now - 4000 },
                  { id: "ev-astral-\u{1F600}", entry_id: "e2", actor_id: "u2", event: "created", created_at: now - 5000 },
                ] };
              }
              if (sql.includes("FROM entry_events")) {
                return { results: [
                  { id: "v-future", created_at: now + 86_400_000 },
                  { id: "v1", created_at: now - 1000 },
                  { id: "v1", created_at: now - 2000 },
                  { id: "v\ud800", created_at: now - 3000 },
                ] };
              }
              if (sql.includes("event LIKE")) {
                return { results: [
                  { event: "erp_order_approved", payload: JSON.stringify({ order_id: "erp-1" }), created_at: now + 86_400_000 },
                  { event: "erp_order_rejected", payload: "x".repeat(20_000), created_at: now - 1000 },
                  { event: "erp_order_rejected", payload: JSON.stringify([{ order_id: "erp-1" }]), created_at: now - 2000 },
                  { event: "erp_order_created", payload: JSON.stringify({ order_id: "erp-1", title: "t" }), created_at: now - 3000 },
                ] };
              }
              if (sql.includes("GROUP BY event")) {
                return { results: [
                  { event: "bad\ud800event", n: 5, latest_at: now },
                  { event: "erp_order_created", n: -3, latest_at: now + 86_400_000 },
                  { event: "collab_channel_posted", n: 7.9, latest_at: now - 1000 },
                ] };
              }
              if (sql.includes("GROUP BY e.source")) {
                return { results: [
                  { source: "bad\ud800", entries: 9 },
                  { source: "manual", entries: "12" },
                  { source: "import", entries: 4 },
                ] };
              }
              return { results: [] };
            },
            async first() {
              if (sql.includes("SELECT 1")) return { ok: 1 };
              if (sql.includes("MAX(created_at) AS latest_at FROM admin_events")) {
                return { n: "99", latest_at: now + 86_400_000 };
              }
              if (sql.includes("FROM entries")) {
                return { id: "e1", content: { fake: true }, source: "s\ud800", workspace_id: "w".repeat(200), created_at: now + 86_400_000 };
              }
              return null;
            },
            async run() { inserts.push({ sql, binds }); return { success: true }; },
          };
        },
      };
      return stmt;
    },
  };
  return { db, inserts };
}

describe("cockpit batch11 stored face", () => {
  it("audit log skips future/lone/duplicate rows, astral kept, no U+FFFD", async () => {
    const { db } = fakeDb();
    const b = buildCockpitBackendsBatch11({ DB: db } as never);
    const r = await b.audit!.audit_log(50, admin) as { events: { id: string }[] };
    expect(r.events.map((e) => e.id)).toEqual(["ev-real", "ev-astral-\u{1F600}"]);
    expect(JSON.stringify(r)).not.toContain("\uFFFD");
    const v = await b.audit!.verify_chain(50, admin) as Record<string, unknown>;
    expect(v).toMatchObject({ checked: 2, duplicate_ids: 1, monotonic_desc: true, ok: false });
  });

  it("future/oversize/array ledger rows do not freeze erp order terminal", async () => {
    const { db, inserts } = fakeDb();
    const b = buildCockpitBackendsBatch11({ DB: db } as never);
    const r = await b.erp!.approve("erp-1", "", admin) as Record<string, unknown>;
    expect(r).toMatchObject({ ok: true, state: "erp_order_approved" });
    expect(inserts).toHaveLength(1);
  });

  it("readOwnEntry rebuilds polluted fields, overview/health/aggregate sanitized", async () => {
    const { db } = fakeDb();
    const b = buildCockpitBackendsBatch11({ DB: db } as never);
    const read = await b["brain-article"]!.read("e1", admin) as Record<string, unknown>;
    expect(read).toMatchObject({ ok: true, id: "e1", content: "", source: null, workspace_id: null, created_at: null, price: null });
    const ov = await b["admin-superset"]!.overview(50, admin) as { families: unknown[]; total_events: number };
    expect(ov.families).toEqual([
      { event: "erp_order_created", n: 0, latest_at: null },
      { event: "collab_channel_posted", n: 7, latest_at: expect.any(Number) },
    ]);
    expect(ov.total_events).toBe(7);
    const h = await b["admin-superset"]!.health(admin) as Record<string, unknown>;
    expect(h).toMatchObject({ ok: true, ledger_events: 0, latest_event_at: null });
    const agg = await b["user-data-sovereignty"]!.aggregate(admin) as Record<string, unknown>;
    expect(agg).toMatchObject({ groups: [{ source: "manual", entries: 0 }, { source: "import", entries: 4 }], total_entries: 4 });
  });
});
