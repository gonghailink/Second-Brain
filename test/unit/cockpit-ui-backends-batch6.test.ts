import { describe, expect, it } from "vitest";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
import { buildCockpitBackendsBatch6 } from "../../src/lib/cockpit-ui-backends-batch6";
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
          if (sql.includes("entry_versions")) {
            return {
              results: [
                { workspace_id: "ws-1", entries: 3, versions: 5, latest_at: 9 },
              ],
            };
          }
          return {
            results: [
              { id: "ev1", entry_id: "e1", actor_id: "usr-x", event: "update", created_at: 42 },
            ],
          };
        },
        async first() {
          return { members: 2, workspaces: 1, latest_at: Date.now() };
        },
      };
    },
  };
  return { env: { DB } as never, calls };
}

describe("cockpit UI backends batch6 (UI注入五续)", () => {
  it("batch6 connects exactly backup/collab-chat", () => {
    const { env } = fakeEnv();
    expect(connectedColumns(buildCockpitBackendsBatch6(env))).toEqual([
      "backup",
      "collab-chat",
    ]);
  });

  it("full factory now connects 20/20 columns", () => {
    const { env } = fakeEnv();
    expect(connectedColumns(buildCockpitBackends(env))).toHaveLength(20);
  });

  it("backup readback is session-scoped metadata, R2 honestly unverified", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch6(env);
    const r = (await b.backup!.verify_readback({ session: member })) as {
      total_entries: number;
      total_versions: number;
      r2_package_verified: boolean;
      deletion: string;
    };
    expect(r.total_entries).toBe(3);
    expect(r.total_versions).toBe(5);
    expect(r.r2_package_verified).toBe(false);
    expect(r.deletion).toBe("reserved_helmsman_approval");
    expect(calls[0].binds[2]).toBe("usr-m");
    expect(calls[0].binds[0] as number).toBeGreaterThan(Date.now());
    expect(calls[0].sql).toContain("e.created_at <= ?");
    expect(calls[0].sql).not.toContain("content");
    expect(calls[0].sql).not.toContain("payload");
  });

  it("collab status light green on fresh activity, not realtime", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch6(env);
    const r = (await b["collab-chat"]!.status_light({ session: member })) as {
      light: string;
      members: number;
      realtime: boolean;
    };
    expect(r.light).toBe("green");
    expect(r.members).toBe(2);
    expect(r.realtime).toBe(false);
    expect(calls[0].binds[1]).toBe("usr-m");
    expect(calls[0].sql).toContain("ev.created_at <= ?");
  });

  it("collab poll is cursor-scoped metadata, no payload", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch6(env);
    const r = (await b["collab-chat"]!.poll(10, 50, { session: member })) as {
      events: unknown[];
      cursor: number;
    };
    expect(r.events).toHaveLength(1);
    expect(r.cursor).toBe(42);
    expect(calls[0].binds[0]).toBe("usr-m");
    expect(calls[0].binds[1]).toBe(10);
    expect(calls[0].binds[3]).toBe(50);
    expect(calls[0].sql).toContain("DISTINCT ev.id");
    expect(calls[0].sql).not.toContain("payload");
  });

  it("missing session throws before any query", async () => {
    const { env, calls } = fakeEnv();
    const b = buildCockpitBackendsBatch6(env);
    await expect(b.backup!.verify_readback()).rejects.toThrow("no_session");
    await expect(b["collab-chat"]!.poll()).rejects.toThrow("no_session");
    expect(calls).toHaveLength(0);
  });
});

describe("collab-chat write face (post/create/join ledger)", () => {
  it("create_channel, join, post, poll messages round-trip scoped", async () => {
    const rows: any[] = [];
    const DB = {
      prepare(sql: string) {
        let binds: unknown[] = [];
        return {
          bind(...b: unknown[]) { binds = b; return this; },
          async run() {
            rows.push({ id: binds[0], actor_id: binds[1], event: binds[2], payload: binds[3], created_at: binds[4] });
            return { success: true };
          },
          async first() {
            if (sql.includes("collab_channel_created") && sql.includes("LIMIT 1") && !sql.includes("actor_id = ?")) {
              return rows.find((r) => r.event === "collab_channel_created" && JSON.parse(r.payload).channel_id === binds[1]) ?? null;
            }
            if (sql.includes("actor_id = ?")) {
              return rows.find((r) => ["collab_channel_created", "collab_channel_joined"].includes(r.event) && r.actor_id === binds[0] && JSON.parse(r.payload).channel_id === binds[2]) ?? null;
            }
            return { members: 2, workspaces: 1, latest_at: Date.now() };
          },
          async all() {
            if (sql.includes("collab_message_posted")) {
              const mine = new Set(rows.filter((r) => ["collab_channel_created", "collab_channel_joined"].includes(r.event) && r.actor_id === binds[2]).map((r) => JSON.parse(r.payload).channel_id));
              return { results: rows.filter((r) => r.event === "collab_message_posted" && r.created_at > (binds[0] as number) && mine.has(JSON.parse(r.payload).channel_id)) };
            }
            return { results: [] };
          },
        };
      },
    };
    const b = buildCockpitBackendsBatch6({ DB } as never);
    const c = b["collab-chat"]!;
    const created = (await c.create_channel("团队协同", { session: member })) as any;
    expect(created.ok).toBe(true);
    const ch = created.channel_id as string;
    expect(ch).toMatch(/^ch-/);
    // outsider cannot post
    const outsider = { userId: "usr-out", role: "member" as const, exp: 1_900_000_000 };
    expect(((await c.post(ch, "hi", { session: outsider })) as any).ok).toBe(false);
    expect(((await c.join(ch, { session: outsider })) as any).ok).toBe(true);
    expect(((await c.post(ch, "你好", { session: outsider })) as any).ok).toBe(true);
    expect(((await c.post(ch, "  ", { session: member })) as any).ok).toBe(false);
    expect(((await c.join("ch-nope", { session: member })) as any).ok).toBe(false);
    const polled = (await c.poll(0, 50, { session: member })) as any;
    expect(polled.messages).toHaveLength(1);
    expect(polled.messages[0].body).toBe("你好");
    expect(polled.messages[0].author_id).toBe("usr-out");
    expect(polled.realtime).toBe(false);
  });
});

describe("batch6 stored face rebuild", () => {
  it("polluted backup/status/poll rows rebuilt, future never green/cursor", async () => {
    const now = Date.now();
    const DB = {
      prepare(sql: string) {
        return {
          bind() { return this; },
          async all() {
            if (sql.includes("entry_versions")) return { results: [
              { workspace_id: "ws-1", entries: 3.9, versions: Number.NaN, latest_at: now + 3_600_000 },
              { workspace_id: "ws-\ud800", entries: 99, versions: 99, latest_at: now },
              { workspace_id: "ws-2", entries: -5, versions: 2, latest_at: now },
            ]};
            if (sql.includes("collab_message_posted")) return { results: [
              { id: "m1", actor_id: "usr-x", payload: JSON.stringify({ channel_id: "ch-abcd1234", body: "hi\ud800" + "😀".repeat(1500) }), created_at: now },
              { id: "m2", actor_id: "usr-\ud800", payload: JSON.stringify({ channel_id: "ch-abcd1234", body: "x" }), created_at: now },
              { id: "m3", actor_id: "usr-y", payload: JSON.stringify({ channel_id: "bad channel!", body: "x" }), created_at: now },
              { id: "m4", actor_id: "usr-y", payload: "x".repeat(20_000), created_at: now },
              { id: "m5", actor_id: "usr-y", payload: JSON.stringify({ channel_id: "ch-abcd1234", body: "future" }), created_at: now + 3_600_000 },
            ]};
            return { results: [
              { id: "ev1", entry_id: "e1", actor_id: "usr-x", event: "update", created_at: now - 1000 },
              { id: "ev2", entry_id: "e1", actor_id: "usr-x", event: "update", created_at: now + 3_600_000 },
              { id: "ev\ud800", entry_id: "e1", actor_id: "usr-x", event: "update", created_at: now },
            ]};
          },
          async first() { return { members: Number.NaN, workspaces: -2, latest_at: now + 3_600_000 }; },
        };
      },
    };
    const b = buildCockpitBackendsBatch6({ DB } as never);
    const bk = (await b.backup!.verify_readback({ session: member })) as any;
    expect(bk.workspaces).toHaveLength(2);
    expect(bk.total_entries).toBe(3);
    expect(bk.total_versions).toBe(2);
    expect(bk.workspaces[0].latest_at).toBeNull();
    const st = (await b["collab-chat"]!.status_light({ session: member })) as any;
    expect(st.light).toBe("grey");
    expect(st.members).toBe(0);
    expect(st.latest_at).toBeNull();
    const polled = (await b["collab-chat"]!.poll(0, 50, { session: member })) as any;
    expect(polled.events).toHaveLength(1);
    expect(polled.cursor).toBe(now - 1000);
    expect(polled.messages).toHaveLength(1);
    expect(polled.messages[0].body).not.toContain("\ud800");
    expect(polled.messages[0].body.length).toBeLessThanOrEqual(2000);
    expect(JSON.stringify(polled)).not.toContain("\ud800");
  });
});

describe("collab-chat json_valid + write face", () => {
  it("malformed stored payload guarded in SQL, lone name/body rejected, future since clamped", async () => {
    const sqls: string[] = [];
    const bindsSeen: unknown[][] = [];
    const rows: any[] = [];
    const DB = {
      prepare(sql: string) {
        sqls.push(sql);
        let binds: unknown[] = [];
        return {
          bind(...b: unknown[]) { binds = b; bindsSeen.push(b); return this; },
          async run() { rows.push(binds); return { success: true }; },
          async first() { return null; },
          async all() { return { results: [] }; },
        };
      },
    };
    const b = buildCockpitBackendsBatch6({ DB } as never);
    const c = b["collab-chat"]!;
    // lone-surrogate channel name / message body never stored or echoed
    expect(((await c.create_channel("频道\ud800x", { session: member })) as any).ok).toBe(false);
    expect(rows).toHaveLength(0);
    const created = (await c.create_channel("频道😀", { session: member })) as any;
    expect(created.ok).toBe(true);
    expect(created.name).toBe("频道😀");
    expect(rows).toHaveLength(1);
    // join/post lookups carry the json_valid guard (malformed stored
    // payload throws json_extract and would kill the whole face)
    await c.join(created.channel_id, { session: member });
    expect(((await c.post(created.channel_id, "hi\ud800", { session: member })) as any).ok).toBe(false);
    expect(rows).toHaveLength(1);
    // future/huge poll cursor clamps to now+skew, never poisons polling
    const before = Date.now();
    const polled = (await c.poll(1e100, 50, { session: member })) as any;
    const msgBinds = bindsSeen.filter((x) => typeof x[0] === "number");
    for (const x of msgBinds) expect(x[0] as number).toBeLessThanOrEqual(before + 120_000);
    expect(polled.cursor).toBeLessThanOrEqual(before + 120_000);
    const extractSqls = sqls.filter((s) => s.includes("json_extract"));
    expect(extractSqls.length).toBeGreaterThanOrEqual(2);
    expect(sqls.join(" ").split("json_valid(payload) = 1").length - 1).toBeGreaterThanOrEqual(3);
    for (const s of extractSqls) expect(s).toContain("json_valid(payload) = 1");
  });
});
