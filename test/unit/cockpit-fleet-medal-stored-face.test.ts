import { describe, expect, it } from "vitest";
import {
  planFleetMedalFace, planFleetMedalRank,
} from "../../src/lib/cockpit-fleet-medal-rank-core";

describe("cockpit fleet medal stored face", () => {
  it("polluted accumulation never echoes smuggled fields or Infinity score", () => {
    const plan: any = planFleetMedalRank({
      tier: "free",
      accumulation: { knowledge_nodes: 3, price: 999, role: "admin" } as never,
    });
    expect(plan.ok).toBe(true);
    expect(plan.accumulation).toEqual({
      knowledge_nodes: 3, works: 0, skill_uses: 0, lessons_completed: 0,
    });
    expect(plan.price).toBeNull();
    expect((planFleetMedalRank({
      tier: "advanced", accumulation: { knowledge_nodes: 1e308 },
    }) as any).ok).toBe(false);
    expect((planFleetMedalRank(null as never) as any).reason)
      .toBe("invalid_fleet_medal_input");
    expect((planFleetMedalRank({
      tier: "free", accumulation: "x" as never,
    }) as any).reason).toBe("accumulation_must_be_object");
  });

  it("duplicate/null stored rows do not inflate or crash the face", async () => {
    const db = {
      prepare: (sql: string) => ({
        bind: () => ({
          all: async () => ({
            results: sql.includes("FROM entries")
              ? [{ id: "e1" }, { id: "e1" }, { id: "e2" }, null,
                 { id: null }, { id: 7 }, { id: "\ud800" },
                 { id: "x".repeat(129) }, "e3"]
              : sql.includes("membership_account_record_events")
                ? [{ seq: 1, account_id: "u1", kind: "register",
                    at: "2026-12-01T00:00:00Z", tier: "free",
                    detail_zh: "注册自动免费档", order_ref: null,
                    expires_at: null }]
                : [null, { event: "document_created" },
                   { event: 7 }, { event: "user_skill_used" }, "x"],
          }),
        }),
      }),
    };
    const face: any = await planFleetMedalFace(
      db as never, { userId: "u1", role: "member" }, undefined, NaN);
    expect(face.ok).toBe(true);
    expect(face.accumulation.knowledge_nodes).toBe(2);
    expect(face.accumulation.works).toBe(1);
    expect(face.accumulation.skill_uses).toBe(1);
    expect(face.price).toBeNull();
    expect((await planFleetMedalFace(
      db as never, null as never) as any).reason).toBe("invalid_session");
    expect((await planFleetMedalFace(
      db as never, { userId: "u1", role: "member" },
      "\ud800") as any).reason).toBe("invalid_target_user");
  });
});
