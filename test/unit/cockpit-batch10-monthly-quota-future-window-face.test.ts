import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";

const now = Date.now();
const future = now + 86_400_000;
// Stored created_at values per creation event: one true row this
// month, future/text-time planted rows that used to eat the
// monthly quota forever under the bare `created_at >= since`.
const stamps: Record<string, unknown[]> = {
  document_created: [now - 1000, future, "9999999999999", -5],
  code_created: [now - 1000, future, future],
  design_created: [future, "9999999999999"],
  image_created: [now - 1000, future],
};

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
          if (sql.includes("COUNT(*) AS n FROM admin_events") &&
              typeof call.binds[1] === "string" &&
              call.binds[1] in stamps) {
            // Honour the SQL window the way SQLite would: text
            // sorts above every integer, so a text stamp passes
            // `>= since` and only the ceiling excludes it.
            const [, event, since, ceiling] = call.binds as
              [string, string, number, number | undefined];
            const n = stamps[event].filter((t) =>
              (t as number) >= since &&
              (ceiling === undefined || (t as number) <= ceiling)).length;
            return { n };
          }
          if (sql.includes("FROM memberships")) {
            return { workspace_id: "ws-1" };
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

describe("cockpit batch10 monthly quota future window face", () => {
  it("future/text-time rows eat no monthly creation quota", async () => {
    const { env, calls } = fakeEnv();
    const b = (buildCockpitBackendsBatch10(env) as any)["membership-switch"];

    const face = await b.dev_assistant_face(ctx);
    expect(face).toMatchObject({ ok: true, used_this_month: 1, price: null });

    const doc = await b.document_create(
      "document", "标题\u{1f600}", "正文", ctx);
    expect(doc.ok).toBe(true);
    expect(JSON.stringify(doc)).not.toContain("\u{fffd}");

    const design = await b.design_create("page", "海报", "内容", ctx);
    expect(design.ok).toBe(true);

    const image = await b.image_create("image", "图", "描述", ctx);
    expect(image.ok).toBe(true);

    const counts = calls.filter((c) =>
      c.sql.includes("COUNT(*) AS n FROM admin_events"));
    expect(counts.map((c) => c.binds[1]).sort()).toEqual([
      "code_created", "design_created", "document_created", "image_created",
    ]);
    for (const c of counts) {
      expect(c.sql).toContain("created_at >= ? AND created_at <= ?");
      const ceiling = c.binds[3] as number;
      expect(ceiling).toBeGreaterThan(now);
      expect(ceiling).toBeLessThanOrEqual(Date.now() + 60_000);
      expect(c.binds[2] as number)
        .toBeLessThanOrEqual(now - 30 * 86400000 + 60_000);
    }
  });
});
