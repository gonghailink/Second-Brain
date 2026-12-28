import { describe, expect, it } from "vitest";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";

const member = { session: { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 } };

function fakeEnv(wsRows: unknown[], evRows: unknown[]) {
  const DB = {
    prepare(sql: string) {
      return {
        bind() { return this; },
        async run() { return { success: true }; },
        async first() { return { ok: 1 }; },
        async all() {
          return { results: sql.includes("GROUP BY m.workspace_id") ? wsRows : evRows };
        },
      };
    },
  };
  return { DB } as never;
}

describe("cockpit base navigate/audit stored face", () => {
  it("navigate rebuilds polluted membership rows, dedupes, bounds count", async () => {
    const env = fakeEnv([
      { workspace_id: "ws-1", role: "admin", entries: 3 },
      { workspace_id: "ws-\ud800", role: "admin", entries: 99 },
      { workspace_id: "ws-1", role: "member", entries: 50 },
      { workspace_id: "x".repeat(200), role: "admin", entries: 1 },
      { workspace_id: "ws-2", role: "superuser\ud800", entries: -5 },
      { workspace_id: "ws-3", role: "member", entries: Number.NaN },
      null,
    ], []);
    const fn = buildCockpitBackends(env)["brain-article"]!.navigate!;
    const r = (await fn(member)) as Record<string, unknown>;
    expect(r.workspaces).toEqual([
      { workspace_id: "ws-1", role: "admin", entries: 3 },
      { workspace_id: "ws-2", role: "member", entries: 0 },
      { workspace_id: "ws-3", role: "member", entries: 0 },
    ]);
    expect(r.total_entries).toBe(3);
    expect(JSON.stringify(r)).not.toContain("\ufffd");
  });

  it("audit query skips future/lone-surrogate/duplicate rows, keeps true row", async () => {
    const now = Date.now();
    const env = fakeEnv([], [
      { id: "ev-future", entry_id: "en-1", actor_id: "usr-a", event: "created", created_at: now + 86_400_000 },
      { id: "ev-\ud800", entry_id: "en-1", actor_id: "usr-a", event: "created", created_at: now },
      { id: "ev-1", entry_id: "en-1", actor_id: "usr-a", event: "created", created_at: now - 1000 },
      { id: "ev-1", entry_id: "en-2", actor_id: "usr-b", event: "updated", created_at: now - 500 },
      { id: "ev-2", entry_id: "en-1", actor_id: "usr-a", event: "x".repeat(200), created_at: now },
      { id: "ev-3", entry_id: "en-1", actor_id: "", event: "created", created_at: now },
      { id: "ev-4", entry_id: "en-1", actor_id: "usr-a", event: "held\ud800", created_at: now },
      { id: "ev-5", entry_id: "en-1", actor_id: "usr-a", event: "jev_verdict", created_at: "now" },
    ]);
    const fn = buildCockpitBackends(env).audit!.query!;
    const r = (await fn(50, member)) as Record<string, unknown>;
    expect(r.events).toEqual([
      { id: "ev-1", entry_id: "en-1", actor_id: "usr-a", event: "created", created_at: now - 1000 },
    ]);
    expect(JSON.stringify(r)).not.toContain("\ufffd");
  });
});
