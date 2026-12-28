import { describe, expect, it } from "vitest";
import { strategistCitationBrief } from "../../src/lib/data-source-strategist-citation-core";

const locked = { official: true, cross: true, liveGrab: true };

describe("strategist citation levels D6", () => {
  it("locked+licensed citable, unlocked signal-only, stopped never cite", () => {
    const b = strategistCitationBrief({
      sources: [
        { sourceId: "worldbank", locks: locked, licence: "verified_ok" },
        {
          sourceId: "imf",
          locks: { official: true, cross: false, liveGrab: false },
          licence: "conditional_unverified",
        },
        { sourceId: "sipri", locks: locked, licence: "stopped" },
      ],
    });
    expect(b.citableCount).toBe(1);
    expect(b.signalOnlyCount).toBe(1);
    expect(b.neverCiteCount).toBe(1);
    expect(b.rows[0].mayConclude).toBe(true);
    expect(b.rows[1].mark).toBe("信号·待补");
    expect(b.rows[1].mayConclude).toBe(false);
    expect(b.rows[2].level).toBe("never_cite");
    expect(b.sellable).toBe(0);
    expect(b.strategistApiSold).toBe(false);
  });

  it("inherited locks/licence and accessors never impersonate citable", () => {
    let calls = 0;
    const ghost = Object.create({
      locks: locked,
      licence: "verified_ok",
    });
    ghost.sourceId = "ghost";
    const acc: Record<string, unknown> = { sourceId: "acc" };
    Object.defineProperty(acc, "licence", {
      enumerable: true,
      get() {
        calls++;
        return "verified_ok";
      },
    });
    const b = strategistCitationBrief({ sources: [ghost, acc] });
    expect(b.citableCount).toBe(0);
    expect(b.signalOnlyCount).toBe(2);
    expect(calls).toBe(0);
  });

  it("bad/duplicate ids named rejected, empty input safe", () => {
    const b = strategistCitationBrief({
      sources: [
        { sourceId: "a", locks: locked, licence: "verified_ok" },
        { sourceId: "a", locks: locked, licence: "verified_ok" },
        { sourceId: "bad id!", locks: locked, licence: "verified_ok" },
        null,
      ],
    });
    expect(b.rows).toHaveLength(1);
    expect(b.rejected).toContain("duplicate_source:a");
    expect(b.rejected.filter((r) => r === "invalid_source_id")).toHaveLength(2);
    expect(strategistCitationBrief(null).rows).toEqual([]);
    expect(JSON.stringify(b)).not.toContain("�");
  });
});
