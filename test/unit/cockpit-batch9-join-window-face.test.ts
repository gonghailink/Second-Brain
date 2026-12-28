import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch9 } from "../../src/lib/cockpit-ui-backends-batch9";

// batch9 join/window face: applicant workspace count must not double
// over duplicate membership rows; applications LIMIT 200 window must
// not be eaten by unbounded-id polluted rows JS would drop anyway;
// review/set_switch origin lookup must carry the same event/time/id
// guards in SQL instead of a bare id match.
const admin = { userId: "usr-admin", role: "admin" as const, exp: 1_900_000_000 };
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
        async first() {
          if (sql.includes("FROM users")) {
            return { user_id: "usr-m", role: "member", suspended: 0, workspaces: 1 };
          }
          return null;
        },
        async run() {
          return { success: true };
        },
        async all() {
          return {
            results: [
              {
                id: "app-😀",
                actor_id: "usr-m",
                target_user_id: "dev-1",
                event: "developer_application_pending",
                payload: JSON.stringify({ scopes: ["public_api"] }),
                created_at: Date.now() - 1000,
              },
            ],
          };
        },
      };
    },
  };
  return { env: { DB } as never, calls };
}

describe("cockpit batch9 join/window face", () => {
  it("DISTINCT workspace count, id-length window guards, guarded origin", async () => {
    const { env, calls } = fakeEnv();
    const dev = buildCockpitBackendsBatch9(env)["developer-ecosystem"]!;

    const applied = (await dev.apply("dev-1", true, true, ["public_api"], {
      session: member,
    })) as any;
    expect(applied.status).toBe("pending");
    const applicantSql = calls.find((c) => c.sql.includes("FROM users"))!.sql;
    expect(applicantSql).toContain("COUNT(DISTINCT m.workspace_id)");

    const list = (await dev.applications({ session: admin })) as any;
    expect(list.applications).toHaveLength(1);
    expect(list.applications[0].application_id).toBe("app-😀");
    expect(JSON.stringify(list)).not.toContain("�");
    const listCall = calls.find((c) => c.sql.includes("LIMIT 200"))!;
    for (const col of ["id", "actor_id", "target_user_id"]) {
      expect(listCall.sql).toContain(`length(${col}) BETWEEN 1 AND 128`);
    }
    expect(listCall.sql).toContain("created_at > 0 AND created_at <= ?");
    expect(typeof listCall.binds[listCall.binds.length - 1]).toBe("number");

    const review = (await dev.review("app-x", "approve", { session: admin })) as any;
    expect(review).toMatchObject({ ok: false, reason: "not_found" });
    const originCall = calls.find(
      (c) => c.sql.includes("WHERE id = ?") && c.sql.includes("developer_application_pending"),
    )!;
    expect(originCall.sql).toContain("created_at > 0 AND created_at <= ?");
    expect(originCall.sql).toContain("length(actor_id) BETWEEN 1 AND 128");
    expect(originCall.sql).toContain("length(target_user_id) BETWEEN 1 AND 128");
    expect(originCall.binds[0]).toBe("app-x");
    expect(typeof originCall.binds[1]).toBe("number");
    expect(list.price).toBeNull();
  });
});
