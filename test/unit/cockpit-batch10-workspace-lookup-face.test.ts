import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";

// Polluted membership rows: empty and unbounded workspace ids sort
// before the true workspace under ORDER BY workspace_id, so the
// bare lookup wrote new entries into a bogus workspace.
const rows = ["", "x".repeat(200), "ws-true\u{1f600}"];

function fakeEnv() {
  const calls: { sql: string; binds: unknown[] }[] = [];
  const DB = {
    prepare(sql: string) {
      const call = { sql, binds: [] as unknown[] };
      calls.push(call);
      const stmt: any = {
        bind(...b: unknown[]) { call.binds = b; return stmt; },
        async run() { return { meta: { changes: 1 } }; },
        async first() {
          if (sql.includes("COUNT(*) AS n FROM admin_events")) return { n: 0 };
          if (sql.includes("FROM memberships")) {
            const guarded = sql.includes(
              "length(workspace_id) BETWEEN 1 AND 128");
            const wanted = call.binds[1] as string | undefined;
            const pool = rows.filter((ws) =>
              (!wanted || ws === wanted) &&
              (!guarded || (ws.length >= 1 && ws.length <= 128)));
            pool.sort();
            return pool.length ? { workspace_id: pool[0] } : null;
          }
          return null;
        },
        async all() { return { results: [] }; },
      };
      return stmt;
    },
  };
  return { env: { DB } as never, calls };
}
const ctx = { session: { userId: "usr-1", role: "member" } };

describe("cockpit batch10 workspace lookup face", () => {
  it("polluted membership rows never receive new entries", async () => {
    const { env, calls } = fakeEnv();
    const b = (buildCockpitBackendsBatch10(env) as any)["membership-switch"];

    const doc = await b.document_create(
      "document", "标题\u{1f600}", "正文", ctx);
    expect(doc).toMatchObject({ ok: true, workspace_id: "ws-true\u{1f600}" });
    expect(JSON.stringify(doc)).not.toContain("\u{fffd}");

    const design = await b.design_create("page", "海报", "内容", ctx);
    expect(design.ok).toBe(true);
    const image = await b.image_create("image", "图", "描述", ctx);
    expect(image.ok).toBe(true);

    // Wanted branch: an unbounded planted workspace is not selectable.
    const planted = await b.document_create(
      "document", "标题", "正文", "x".repeat(120), ctx);
    expect(planted).toMatchObject({ ok: false, reason: "no_user_repo" });

    const lookups = calls.filter((c) => c.sql.includes("FROM memberships"));
    expect(lookups.length).toBeGreaterThanOrEqual(4);
    for (const c of lookups) {
      expect(c.sql).toContain("length(workspace_id) BETWEEN 1 AND 128");
    }
    const inserts = calls.filter((c) => c.sql.includes("INSERT INTO entries"));
    for (const c of inserts) {
      expect(c.binds).toContain("ws-true\u{1f600}");
    }
  });
});
