import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch6 } from "../../src/lib/cockpit-ui-backends-batch6";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };

describe("cockpit batch6 collab membership future window face", () => {
  it("channel-exists/member/poll-subquery windowed in SQL, payload guarded, real member posts", async () => {
    const sqls: string[] = [];
    const bindsSeen: unknown[][] = [];
    const DB = {
      prepare(sql: string) {
        sqls.push(sql);
        return {
          bind(...b: unknown[]) { bindsSeen.push(b); return this; },
          async all() {
            if (sql.includes("collab_message_posted")) return { results: [
              { id: "m1", actor_id: "usr-x", created_at: Date.now() - 1000,
                payload: JSON.stringify({ channel_id: "ch-abcd1234", body: "hi 😀" }) },
            ]};
            return { results: [] };
          },
          async first() { return { id: "ev1" }; },
          async run() { return {}; },
        };
      },
    };
    const b = buildCockpitBackendsBatch6({ DB } as never);
    const joined = (await b["collab-chat"]!.join("ch-abcd1234", { session: member })) as any;
    expect(joined.already_member).toBe(true);
    const posted = (await b["collab-chat"]!.post("ch-abcd1234", "hello 😀", { session: member })) as any;
    expect(posted.ok).toBe(true);
    const polled = (await b["collab-chat"]!.poll(0, 50, { session: member })) as any;
    expect(polled.messages).toHaveLength(1);
    expect(polled.messages[0].body).toContain("😀");
    expect(JSON.stringify(polled)).not.toContain("�");

    const all = sqls.join("\n");
    // future-planted channel_created/joined rows must not make the
    // channel exist, grant membership, or unlock message reads today
    expect(all.split("created_at > 0 AND created_at <= ?").length - 1).toBeGreaterThanOrEqual(3);
    expect(all.split("length(payload) BETWEEN 1 AND 16384").length - 1).toBeGreaterThanOrEqual(3);
    // ceiling binds are producer-shaped timestamps near now+60s
    const ceilings = bindsSeen.flat().filter(
      (v): v is number => typeof v === "number" && v > Date.now(),
    );
    expect(ceilings.length).toBeGreaterThanOrEqual(3);
    for (const c of ceilings) expect(c).toBeLessThanOrEqual(Date.now() + 60_000);
  });
});
