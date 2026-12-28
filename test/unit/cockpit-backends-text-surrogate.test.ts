import { describe, expect, it } from "vitest";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { buildCockpitBackendsBatch8 } from "../../src/lib/cockpit-ui-backends-batch8";
import { buildCockpitBackendsBatch9 } from "../../src/lib/cockpit-ui-backends-batch9";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { hasLoneSurrogate } from "../../src/text/chunk";

const member = { session: { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 } };
const admin = { session: { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 } };

// Generic ledger fake: inserts recorded, admin_events first() reads
// back the latest insert (erp order state), users row for batch9,
// entries row for the semantic title face.
function fakeDb(entryContent = "") {
  const inserts: { sql: string; binds: unknown[] }[] = [];
  const db = {
    prepare(sql: string) {
      const stmt = {
        bind(...binds: unknown[]) {
          return {
            async all() {
              if (sql.includes("FROM entries")) {
                return { results: [{ id: "e1", content: entryContent, source: "s", created_at: 1 }] };
              }
              if (sql.includes("admin_events") && inserts.length) {
                const b = inserts[inserts.length - 1].binds;
                return { results: [{ id: b[0], actor_id: b[1], event: b[3], payload: b[4], created_at: b[5] }] };
              }
              return { results: [] };
            },
            async first() {
              if (sql.includes("FROM users")) {
                return { user_id: "usr-m", role: "member", suspended: 0, workspaces: 2 };
              }
              if (sql.includes("admin_events") && inserts.length) {
                const b = inserts[inserts.length - 1].binds;
                // erpAppend binds: id, actor, assignee, event, payload, ts
                return { id: b[0], actor_id: b[1], event: b[3], payload: b[4], created_at: b[5] };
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

describe("cockpit backends text surrogate", () => {
  it("batch10 str(): cap cuts whole chars, lone source reads empty", async () => {
    const { db } = fakeDb();
    const b = buildCockpitBackendsBatch10({ DB: db } as never);
    const crossing = "a".repeat(79) + "\u{1F600}tail";
    const r = await b["membership-switch"]!.can_use(crossing, member) as { feature: string };
    expect(r.feature).toBe("a".repeat(79));
    expect(hasLoneSurrogate(r.feature)).toBe(false);
    const lone = await b["membership-switch"]!.can_use("bad\ud800x", member) as { feature: string };
    expect(lone.feature).toBe("");
    const inside = await b["membership-switch"]!.can_use("ok\u{1F600}", member) as { feature: string };
    expect(inside.feature).toBe("ok\u{1F600}");
  });

  it("batch9 identity args never truncated: over-cap/lone dev falls back, review invalid", async () => {
    const { db, inserts } = fakeDb();
    const b = buildCockpitBackendsBatch9({ DB: db } as never);
    const over = "d".repeat(80) + "x";
    await b["developer-ecosystem"]!.apply(over, true, true, ["public_api"], member);
    expect(inserts[inserts.length - 1].binds[2]).toBe("usr-m");
    await b["developer-ecosystem"]!.apply("dev\ud800", true, true, ["public_api"], member);
    expect(inserts[inserts.length - 1].binds[2]).toBe("usr-m");
    const before = inserts.length;
    const r = await b["developer-ecosystem"]!.review("a".repeat(121), "approve", admin);
    expect(r).toMatchObject({ ok: false, reason: "invalid_args" });
    expect(inserts).toHaveLength(before);
  });

  it("batch8 erp assignee identity never truncated, overlong/lone refused unnamed", async () => {
    const { db, inserts } = fakeDb();
    const b = buildCockpitBackendsBatch8({ DB: db } as never);
    const created = await b.erp!.create("工单", member) as { order_id: string };
    // Identity is compared to the session userId for visibility and
    // advance rights: a >120-char assignee lands whole (session
    // bound 256), never as its 120-char prefix person.
    const crossing = "a".repeat(119) + "\u{1F600}tail";
    expect(await b.erp!.assign(created.order_id, crossing, member)).toMatchObject({ ok: true });
    const payload = JSON.parse(String(inserts[inserts.length - 1].binds[4])) as { assignee: string };
    expect(payload.assignee).toBe(crossing);
    expect(hasLoneSurrogate(payload.assignee)).toBe(false);
    const before = inserts.length;
    expect(await b.erp!.assign(created.order_id, "a".repeat(257), member))
      .toMatchObject({ ok: false, reason: "指派须具名接单人" });
    expect(await b.erp!.assign(created.order_id, "bad\udc00", member))
      .toMatchObject({ ok: false, reason: "指派须具名接单人" });
    expect(inserts).toHaveLength(before);
  });

  it("base semantic title strips stored halves, query bounded; admin target/reason gated", async () => {
    const stored = "# x\ud800y" + "b".repeat(117) + "\u{1F600}tail";
    const { db, inserts } = fakeDb(stored);
    const b = buildCockpitBackends({ DB: db } as never);
    const r = await b["semantic-column"]!.search("q", 5, member) as
      { hits: { title: string }[] };
    expect(hasLoneSurrogate(r.hits[0].title)).toBe(false);
    expect(r.hits[0].title.startsWith("xy")).toBe(true);
    expect(r.hits[0].title).not.toContain("\uFFFD");
    await expect(b["semantic-column"]!.search("bad\ud800", 5, member))
      .rejects.toThrow("empty_query");

    const over = await b["admin-superset"]!.admin_action(
      "audit", "t".repeat(81), {}, admin);
    expect(over).toMatchObject({ ok: false, reason: "invalid_target" });
    const crossingReason = "a".repeat(199) + "\u{1F600}tail";
    expect(await b["admin-superset"]!.admin_action(
      "audit", "usr-x", { reason: crossingReason }, admin)).toMatchObject({ ok: true });
    const payload = JSON.parse(String(inserts[inserts.length - 1].binds[5])) as { reason: string };
    expect(payload.reason).toBe("a".repeat(199));
    expect(hasLoneSurrogate(payload.reason)).toBe(false);
  });
});
