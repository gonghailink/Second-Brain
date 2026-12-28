import { describe, expect, it } from "vitest";
import { strategistCitationBrief } from "../../src/lib/data-source-strategist-citation-core";

const locked = { official: true, cross: true, liveGrab: true };
const src = (id = "worldbank") => ({
  sourceId: id,
  locks: locked,
  licence: "verified_ok",
});

describe("strategist citation source list bound", () => {
  it("over-cap list refused whole, never silently truncated; at-cap passes", () => {
    const over = Array.from({ length: 1025 }, (_, i) => src(`s-${i}`));
    const b = strategistCitationBrief({ sources: over });
    expect(b.rows).toEqual([]);
    expect(b.citableCount).toBe(0);
    expect(b.rejected).toEqual(["too_many_sources"]);
    expect(b.sellable).toBe(0);
    expect(b.strategistApiSold).toBe(false);

    const atCap = Array.from({ length: 1024 }, (_, i) => src(`s-${i}`));
    const ok = strategistCitationBrief({ sources: atCap });
    expect(ok.rows).toHaveLength(1024);
    expect(ok.citableCount).toBe(1024);
    expect(ok.rejected).toEqual([]);
  });

  it("accessor / hidden / ghost / sparse elements refused, getter never called", () => {
    let calls = 0;
    const accessor: unknown[] = [src()];
    Object.defineProperty(accessor, "1", {
      enumerable: true,
      get() {
        calls++;
        return src("ghost");
      },
    });
    expect(strategistCitationBrief({ sources: accessor }).rejected).toEqual([
      "invalid_source_list",
    ]);
    expect(calls).toBe(0);

    const hidden: unknown[] = [];
    Object.defineProperty(hidden, "0", { enumerable: false, value: src() });
    expect(strategistCitationBrief({ sources: hidden }).rejected).toEqual([
      "invalid_source_list",
    ]);

    const ghost = [src()] as unknown[] & Record<string, unknown>;
    ghost.extra = src("ghost");
    expect(strategistCitationBrief({ sources: ghost }).rejected).toEqual([
      "invalid_source_list",
    ]);

    const sparse = new Array(2);
    sparse[1] = src();
    expect(strategistCitationBrief({ sources: sparse }).rejected).toEqual([
      "invalid_source_list",
    ]);
  });

  it("non-array and accessor sources refused named; clean list still citable", () => {
    expect(
      strategistCitationBrief({ sources: "worldbank" }).rejected,
    ).toEqual(["sources_not_array"]);

    let calls = 0;
    const input: Record<string, unknown> = {};
    Object.defineProperty(input, "sources", {
      enumerable: true,
      get() {
        calls++;
        return [src()];
      },
    });
    expect(strategistCitationBrief(input).rejected).toEqual([
      "invalid_source_list",
    ]);
    expect(calls).toBe(0);

    const b = strategistCitationBrief({ sources: [src()] });
    expect(b.citableCount).toBe(1);
    expect(b.rows[0].mayConclude).toBe(true);
    expect(b.sellable).toBe(0);
  });
});
