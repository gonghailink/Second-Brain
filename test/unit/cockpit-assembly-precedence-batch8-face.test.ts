import { describe, expect, it } from "vitest";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";

// Assembled cockpit must keep production faces: batch11 is a
// method-gap fill, but the merge spread previously let its
// duplicates replace batch8 ERP (state machine / visibility /
// self-approve denial, creator+assignee payload) and batch6
// collab-chat (channel existence / membership). Batch8 identity,
// catalogue and unread faces are sealed in the same item.
function fakeEnv() {
  const ledger: Record<string, unknown>[] = [];
  let catalogueRows: Record<string, unknown>[] = [];
  let unreadN: unknown = 0;
  const DB = {
    prepare(sql: string) {
      const stmt = {
        bind(...binds: unknown[]) {
          return {
            async run() {
              if (sql.includes("VALUES (?, ?, '', '', ?, ?, ?)")) {
                ledger.push({ id: binds[0], actor_id: binds[1], event: binds[2], payload: binds[3], created_at: binds[4] });
              } else if (sql.includes("VALUES (?, ?, ?, '', ?, ?, ?)")) {
                ledger.push({ id: binds[0], actor_id: binds[1], target_user_id: binds[2], event: binds[3], payload: binds[4], created_at: binds[5] });
              } else {
                ledger.push({ id: binds[0], actor_id: binds[1], target_user_id: binds[2], event: binds[4], payload: binds[5], created_at: binds[6] });
              }
              return { success: true };
            },
            async all() {
              if (sql.includes("COALESCE(e.source")) return { results: catalogueRows };
              const parse = (raw: unknown) => {
                try {
                  const v = JSON.parse(String(raw));
                  return v && typeof v === "object" && !Array.isArray(v) ? v : null;
                } catch { return null; }
              };
              if (sql.includes("LIMIT 200")) {
                const oid = binds[1];
                return { results: ledger.filter((r) => parse(r.payload)?.order_id === oid).slice().reverse() };
              }
              if (sql.includes("ROW_NUMBER")) {
                const [cutoff, role, uid, , limit] =
                  binds as [number, string, string, string, number];
                const latest = new Map<string, Record<string, unknown>>();
                for (const r of ledger) {
                  if (typeof r.created_at !== "number" || r.created_at <= 0 || r.created_at > cutoff) continue;
                  const pl = parse(r.payload);
                  if (!pl) continue;
                  if (!(role === "admin" || pl.creator === uid || pl.assignee === uid)) continue;
                  latest.set(String(pl.order_id), r);
                }
                return { results: [...latest.values()].reverse().slice(0, limit)
                  .map((r) => ({ event: r.event, payload: r.payload, created_at: r.created_at })) };
              }
              return { results: [] };
            },
            async first() {
              if (sql.includes("COUNT(DISTINCT ev.id) AS n")) return { n: unreadN };
              if (sql.includes("collab_channel_created")) {
                const channelId = binds[binds.length - 1];
                const row = ledger.find((r) => {
                  try { return JSON.parse(String(r.payload))?.channel_id === channelId; }
                  catch { return false; }
                });
                return row ? { id: row.id } : null;
              }
              return null;
            },
          };
        },
      };
      return stmt;
    },
  };
  return {
    env: { DB } as never,
    ledger,
    setCatalogue(rows: Record<string, unknown>[]) { catalogueRows = rows; },
    setUnread(n: unknown) { unreadN = n; },
  };
}

const exp = 1_900_000_000;
const longCreator = { session: { userId: "c".repeat(121), role: "member" as const, exp } };
const longAssigneeId = "a".repeat(200);
const longAssignee = { session: { userId: longAssigneeId, role: "member" as const, exp } };
const stranger = { session: { userId: "usr-z", role: "member" as const, exp } };
const admin = { session: { userId: "usr-a", role: "admin" as const, exp } };

describe("cockpit assembly precedence + batch8 faces", () => {
  it("assembled erp is batch8: long identities whole, state/visibility/self-approve held", async () => {
    const { env, ledger } = fakeEnv();
    const b = buildCockpitBackends(env);
    const created = await b.erp!.create("修水管", longCreator) as { ok: boolean; order_id: string };
    expect(created.ok).toBe(true);
    const createPayload = JSON.parse(String(ledger[0].payload)) as Record<string, unknown>;
    expect(createPayload.creator).toBe(longCreator.session.userId);
    expect(createPayload.assignee).toBe("");
    // Overlong assignee refused whole, never truncated to a prefix person.
    const before = ledger.length;
    expect(await b.erp!.assign(created.order_id, "a".repeat(257), longCreator))
      .toMatchObject({ ok: false, reason: "指派须具名接单人" });
    expect(ledger).toHaveLength(before);
    expect(await b.erp!.assign(created.order_id, longAssigneeId, longCreator))
      .toMatchObject({ ok: true, state: "erp_order_assigned" });
    // Overview reads the order back (batch11 payloads vanished here).
    const overview = await b.erp!.overview(50, longCreator) as {
      total: number; orders: { creator: string; assignee: string }[];
    };
    expect(overview.total).toBe(1);
    expect(overview.orders[0].creator).toBe(longCreator.session.userId);
    expect(overview.orders[0].assignee).toBe(longAssigneeId);
    // Stranger cannot advance; admin cannot approve before advance.
    expect(await b.erp!.advance(created.order_id, stranger)).toMatchObject({ ok: false });
    expect(await b.erp!.approve(created.order_id, admin)).toMatchObject({ ok: false });
    expect(await b.erp!.advance(created.order_id, longAssignee))
      .toMatchObject({ ok: true, state: "erp_order_advanced" });
    expect(await b.erp!.approve(created.order_id, admin))
      .toMatchObject({ ok: true, state: "erp_order_approved" });
  });

  it("assembled collab-chat is batch6: name bound and membership held", async () => {
    const { env, ledger } = fakeEnv();
    const b = buildCockpitBackends(env);
    expect(await b["collab-chat"]!.create_channel("x".repeat(81), admin))
      .toMatchObject({ ok: false });
    const before = ledger.length;
    expect(await b["collab-chat"]!.post("ch-nonexistent", "hi", admin))
      .toMatchObject({ ok: false, reason: "先加入频道才能发帖" });
    expect(ledger).toHaveLength(before);
    const ch = await b["collab-chat"]!.create_channel("团队", admin) as { ok: boolean; channel_id: string };
    expect(ch.ok).toBe(true);
    expect(await b["collab-chat"]!.post(ch.channel_id, "hi", admin)).toMatchObject({ ok: true });
  });

  it("data-sale catalogue rebuilds polluted stored rows, sellable=0", async () => {
    const { env, setCatalogue } = fakeEnv();
    const now = Date.now();
    setCatalogue([
      { source: "aladdin", entries: 7, latest_at: now },
      { source: "bad\ud800src", entries: 100, latest_at: now },
      { source: "s".repeat(257), entries: 90, latest_at: now },
      { source: "aladdin", entries: 50, latest_at: now },
      { source: "nan-count", entries: Number.NaN, latest_at: now },
      { source: "str-count", entries: "9", latest_at: now },
      { source: "future", entries: 3, latest_at: now + 86_400_000 },
      { source: "emoji\u{1F600}", entries: 2, latest_at: "soon" },
    ]);
    const b = buildCockpitBackends(env);
    const c = await b["data-sale"]!.catalogue(admin) as {
      families: { source: string; entries: number; latest_at: number | null }[];
      total_entries: number; sellable: number; pricing: null;
    };
    expect(c.families.map((f) => f.source)).toEqual(["aladdin", "future", "emoji\u{1F600}"]);
    expect(c.families[1].latest_at).toBeNull();
    expect(c.families[2].latest_at).toBeNull();
    expect(c.total_entries).toBe(12);
    expect(c.sellable).toBe(0);
    expect(c.pricing).toBeNull();
    expect(JSON.stringify(c)).not.toContain("\ufffd");
  });

  it("task_center unread is a bounded count, never materialized", async () => {
    const { env, setUnread } = fakeEnv();
    const b = buildCockpitBackends(env);
    setUnread(1_000_000_000_000);
    const huge = await b.erp!.task_center(50, admin) as { unread_notifications: number; price: null };
    expect(huge.unread_notifications).toBe(1_000_000_000);
    expect(huge.price).toBeNull();
    setUnread(Number.NaN);
    const bad = await b.erp!.task_center(50, admin) as { unread_notifications: number };
    expect(bad.unread_notifications).toBe(0);
  });
});
