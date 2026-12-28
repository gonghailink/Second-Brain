import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch11 } from "../../src/lib/cockpit-ui-backends-batch11";

const admin = { session: { userId: "usr-a", role: "admin" as const, exp: 1_900_000_000 } };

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
            async all() { return { results: [] }; },
            async first() {
              if (sql.includes("FROM memberships")) return { workspace_id: binds[1] };
              if (sql.includes("FROM entries")) {
                return { id: binds[1], content: "hello", source: "manual", workspace_id: "ws-1", created_at: Date.now() - 1000 };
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

describe("cockpit batch11 identity truncation face", () => {
  it("overlong channel/order/ack/workspace ids refuse instead of prefix-colliding", async () => {
    const { db, inserts } = fakeDb();
    const b = buildCockpitBackendsBatch11({ DB: db } as never);
    // 81-char id whose 80-char prefix passes ID_RE: used to post
    // into the truncated channel.
    const longChannel = `ch-${"a".repeat(78)}`;
    expect(longChannel).toHaveLength(81);
    expect(await b["collab-chat"]!.post(longChannel, "hi", admin))
      .toMatchObject({ ok: false, reason: "invalid_channel_id", price: null });
    expect(await b.erp!.approve(`erp-${"b".repeat(77)}`, "", admin))
      .toMatchObject({ ok: false, reason: "invalid_order_id", price: null });
    expect(await b.notification!.ack("x".repeat(121), admin))
      .toMatchObject({ ok: false, reason: "invalid_id", price: null });
    expect(await b["user-data-sovereignty"]!.put("w".repeat(121), "body", admin))
      .toMatchObject({ ok: false, reason: "invalid_args", price: null });
    expect(await b["brain-article"]!.read("e".repeat(121), admin))
      .toMatchObject({ ok: false, reason: "invalid_id", price: null });
    expect(inserts).toHaveLength(0);
  });

  it("overlong notify target refuses, never falls back to self; in-bound ids work", async () => {
    const { db, inserts } = fakeDb();
    const b = buildCockpitBackendsBatch11({ DB: db } as never);
    expect(await b.notification!.notify("u".repeat(121), "hi", admin))
      .toMatchObject({ ok: false, reason: "invalid_target", price: null });
    expect(inserts).toHaveLength(0);
    // Boundary: exactly-80 channel id and normal notify still work.
    const ch = `ch-${"a".repeat(77)}`;
    expect(ch).toHaveLength(80);
    expect(await b["collab-chat"]!.post(ch, "hi", admin))
      .toMatchObject({ ok: true, channel_id: ch, price: null });
    expect(await b.notification!.notify("", "hi", admin))
      .toMatchObject({ ok: true, target_user_id: "usr-a", price: null });
    expect(await b["brain-article"]!.read("e1", admin))
      .toMatchObject({ ok: true, id: "e1", price: null });
    expect(inserts).toHaveLength(2);
  });
});
