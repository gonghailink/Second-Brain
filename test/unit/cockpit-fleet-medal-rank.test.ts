import { describe, expect, it } from "vitest";
import client from "../../public/js/cockpit-fleet-medal-rank.js";
import {
  planFleetMedalFace, planFleetMedalRank,
} from "../../src/lib/cockpit-fleet-medal-rank-core";

describe("fleet medal & rank face", () => {
  it("rank grows with tier gate and accumulation score", () => {
    const fresh: any = planFleetMedalRank({ tier: "free" });
    expect(fresh.ok).toBe(true);
    expect(fresh.price).toBeNull();
    expect(fresh.rank.key).toBe("stardust_recruit");
    expect(fresh.earned_medal_count).toBe(0);
    expect(fresh.next_rank.key).toBe("cabin_cadet");

    // Free user with heavy accumulation caps at free ceiling.
    const freeRich: any = planFleetMedalRank({
      tier: "free",
      accumulation: { knowledge_nodes: 500, works: 100,
        skill_uses: 100, lessons_completed: 50 },
    });
    expect(freeRich.rank.key).toBe("nebula_sailor");
    expect(freeRich.next_rank.tier_met).toBe(false);
    expect(freeRich.next_rank.guide_zh).toContain("入门档");

    const captain: any = planFleetMedalRank({
      tier: "entry",
      accumulation: { knowledge_nodes: 60, works: 40,
        skill_uses: 20, lessons_completed: 5 },
    });
    expect(captain.score).toBe(60 * 2 + 40 * 5 + 20 * 3 + 5 * 4);
    expect(captain.rank.key).toBe("fleet_captain");
    const earned = captain.medals.filter((m: any) => m.earned)
      .map((m: any) => m.key);
    expect(earned).toContain("knowledge_nebula");
    expect(earned).toContain("works_fleet");
    expect(earned).toContain("paid_crew");
    expect(earned).not.toContain("developer_fleet");
  });

  it("admin superset passes tier gate, score still honest", () => {
    const admin: any = planFleetMedalRank({
      tier: "free", isAdmin: true, accumulation: {},
    });
    expect(admin.rank.key).toBe("stardust_recruit");
    expect(admin.medals.find((m: any) => m.key === "admin_flagship")
      .earned).toBe(true);
    expect(admin.medals.find((m: any) => m.key === "vendor_flagship")
      .earned).toBe(true);
  });

  it("unknown tier and bad counts refuse by name", () => {
    expect((planFleetMedalRank({ tier: "gold" }) as any).reason)
      .toBe("unknown_tier");
    expect((planFleetMedalRank({ tier: "free",
      accumulation: { works: -1 } }) as any).reason)
      .toBe("works_must_be_nonnegative_integer");
    expect((planFleetMedalRank({ tier: "free",
      isAdmin: "yes" as never }) as any).reason)
      .toBe("isAdmin_must_be_boolean");
  });

  it("face derives from entries + event ledgers, others refused", async () => {
    const db = {
      prepare: (sql: string) => ({
        bind: () => ({
          all: async () => ({
            results: sql.includes("FROM entries")
              ? Array.from({ length: 55 }, (_, i) => ({ id: `e${i}` }))
              : sql.includes("membership_account_record_events")
                ? [{ seq: 1, account_id: "u1", kind: "register",
                    at: "2026-12-01T00:00:00Z", tier: "free",
                    detail_zh: "注册自动免费档", order_ref: null,
                    expires_at: null }]
                : [{ event: "document_created" },
                   { event: "user_skill_used" },
                   { event: "learning_lesson_completed" }],
          }),
        }),
      }),
    };
    const face: any = await planFleetMedalFace(
      db as never, { userId: "u1", role: "member" });
    expect(face.ok).toBe(true);
    expect(face.accumulation.knowledge_nodes).toBe(55);
    expect(face.accumulation.works).toBe(1);
    expect(face.medals.find((m: any) => m.key === "knowledge_nebula")
      .earned).toBe(true);
    expect(client.validFleetMedal(face)).toBe(true);
    expect(client.validFleetMedal({ ...face, earned_medal_count: 99 }))
      .toBe(false);
    const other: any = await planFleetMedalFace(
      db as never, { userId: "u1", role: "member" }, "u2");
    expect(other.ok).toBe(false);
    expect(other.reason).toBe("cannot_read_other_user");
  });
});
