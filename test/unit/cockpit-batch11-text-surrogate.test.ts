import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch11 } from "../../src/lib/cockpit-ui-backends-batch11";
import { hasLoneSurrogate } from "../../src/text/chunk";

const member = { session: { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 } };

function fakeDb(entryContent: string) {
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
              if (sql.includes("FROM memberships") && sql.includes("workspace_id = ?")) {
                return binds[1] === "ws-own" ? { workspace_id: "ws-own" } : null;
              }
              if (sql.includes("FROM entries")) {
                return { id: "e1", content: entryContent, source: "s", workspace_id: "ws-own", created_at: 1 };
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

describe("cockpit batch11 text surrogate", () => {
  it("ledger text whole-char cap, lone source refused as empty", async () => {
    const { db, inserts } = fakeDb("");
    const b = buildCockpitBackendsBatch11({ DB: db } as never);
    const crossing = "a".repeat(499) + "\u{1F600}tail";
    expect(await b["collab-chat"]!.post("ch-team", crossing, member)).toMatchObject({ ok: true });
    const payload = JSON.parse(String(inserts[0].binds[5])) as { text: string };
    expect(payload.text).toBe("a".repeat(499));
    expect(hasLoneSurrogate(payload.text)).toBe(false);
    expect(await b["collab-chat"]!.post("ch-team", "bad\ud800text", member))
      .toMatchObject({ ok: false, reason: "empty_text" });
    expect(inserts).toHaveLength(1);
  });

  it("sovereignty put 8000 whole-char, lone content invalid, stored read strips", async () => {
    const stored = "x\ud800y" + "b".repeat(3998) + "\u{1F600}tail";
    const { db, inserts } = fakeDb(stored);
    const b = buildCockpitBackendsBatch11({ DB: db } as never);
    const crossing = "a".repeat(7999) + "\u{1F600}";
    expect(await b["user-data-sovereignty"]!.put("ws-own", crossing, member)).toMatchObject({ ok: true });
    const content = String(inserts[0].binds[1]);
    expect(content).toBe("a".repeat(7999));
    expect(hasLoneSurrogate(content)).toBe(false);
    expect(await b["user-data-sovereignty"]!.put("ws-own", "bad\udc00", member))
      .toMatchObject({ ok: false, reason: "invalid_args" });
    expect(inserts).toHaveLength(1);

    const read = await b["user-data-sovereignty"]!.read_raw("e1", member) as { content: string; truncated: boolean };
    expect(hasLoneSurrogate(read.content)).toBe(false);
    expect(read.content.startsWith("xy")).toBe(true);
    expect(read.content).not.toContain("\uFFFD");
    expect(read.truncated).toBe(true);
  });
});
