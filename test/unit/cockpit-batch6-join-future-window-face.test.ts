import { describe, expect, it } from "vitest";
import { buildCockpitBackendsBatch6 } from "../../src/lib/cockpit-ui-backends-batch6";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };

describe("cockpit batch6 join/future window face", () => {
  it("future rows windowed in SQL, poll DISTINCT, counts capped, dup workspace deduped", async () => {
    const now = Date.now();
    const sqls: string[] = [];
    const bindsSeen: unknown[][] = [];
    const DB = {
      prepare(sql: string) {
        sqls.push(sql);
        return {
          bind(...b: unknown[]) { bindsSeen.push(b); return this; },
          async all() {
            if (sql.includes("entry_versions")) return { results: [
              { workspace_id: "ws-1", entries: 1e308, versions: 4, latest_at: now - 1000 },
              { workspace_id: "ws-1", entries: 7, versions: 7, latest_at: now },
              { workspace_id: "ws-😀", entries: 2, versions: 1e308, latest_at: now },
            ]};
            if (sql.includes("PRESENCE") || sql.includes("GROUP BY ev.actor_id")) return { results: [
              { actor_id: "usr-42df8d4a", event: "update", created_at: now - 1000 },
            ]};
            if (sql.includes("collab_message_posted")) return { results: [] };
            return { results: [
              { id: "ev1", entry_id: "e1", actor_id: "usr-x", event: "update", created_at: now - 1000 },
            ]};
          },
          async first() { return { members: 1e308, workspaces: 2, latest_at: now - 1000 }; },
        };
      },
    };
    const b = buildCockpitBackendsBatch6({ DB } as never);
    const bk = (await b.backup!.verify_readback({ session: member })) as any;
    expect(bk.workspaces).toHaveLength(2);
    expect(bk.workspaces[0].entries).toBe(0);
    expect(bk.total_entries).toBe(2);
    expect(bk.total_versions).toBe(4);
    expect(bk.workspaces[0].latest_at).toBe(now - 1000);

    const st = (await b["collab-chat"]!.status_light({ session: member })) as any;
    expect(st.light).toBe("green");
    expect(st.members).toBe(0);
    expect(st.workspaces).toBe(2);

    const pr = (await b["collab-chat"]!.presence({ session: member })) as any;
    expect(pr.signals).toHaveLength(1);
    expect(pr.seats.find((x: any) => x.seat === "liudi").state).toBe("working");

    const polled = (await b["collab-chat"]!.poll(0, 50, { session: member })) as any;
    expect(polled.events).toHaveLength(1);

    const all = sqls.join("\n");
    // every aggregate/poll face carries the future window so a future
    // row cannot poison MAX(latest_at), fake presence, or eat LIMIT
    expect(all).toContain("e.created_at > 0 AND e.created_at <= ?");
    expect(all).toContain("v.created_at > 0 AND v.created_at <= ?");
    expect(all.split("ev.created_at > 0 AND ev.created_at <= ?").length - 1).toBeGreaterThanOrEqual(2);
    expect(all).toContain("SELECT DISTINCT ev.id");
    expect(all).toContain("ev.created_at <= ?");
    expect(all).toContain("created_at > ? AND created_at <= ?");
    // window binds are ceilings near now+60s, never unbounded
    const ceilings = bindsSeen.flat().filter((x) => typeof x === "number" && (x as number) > now);
    expect(ceilings.length).toBeGreaterThanOrEqual(5);
    for (const c of ceilings) expect(c as number).toBeLessThanOrEqual(now + 120_000);
    expect(JSON.stringify(bk)).not.toContain("1e+308");
  });
});
