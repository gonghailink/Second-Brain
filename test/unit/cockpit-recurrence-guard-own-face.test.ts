import { describe, expect, it } from "vitest";
import {
  COLOR_LITERAL_BASELINE,
  FIRST_FRAME_EXEMPT,
  judgeColorRatchet,
  judgeCorrespondence,
  judgeFirstFrameSync,
  planCockpitRecurrenceGuard,
} from "../../src/lib/cockpit-recurrence-guard-core";

describe("cockpit recurrence guard own face", () => {
  it("baseline/exempt frozen, prototype keys do not impersonate", () => {
    expect(Object.isFrozen(COLOR_LITERAL_BASELINE)).toBe(true);
    expect(Object.isFrozen(FIRST_FRAME_EXEMPT)).toBe(true);
    expect(() => {
      (COLOR_LITERAL_BASELINE as Record<string, number>)["cockpit-new.js"] = 99;
    }).toThrow();
    // Inherited Object.prototype must not read as an allowance/exemption.
    expect(judgeColorRatchet("constructor", '"rgba(1,2,3,.5)"').named).toContain(
      "hardcoded_color_recurrence:constructor:1>0",
    );
    expect(
      judgeFirstFrameSync("constructor", "requestAnimationFrame(frame);").named,
    ).toBe("first_frame_raf_only:constructor");
    expect(judgeColorRatchet("cockpit-deep-space.js", '"rgba(1,2,3,.5)"').ok).toBe(true);
  });

  it("plan input own snapshot: inherited/accessor/ghost rejected, getter never called", () => {
    expect(planCockpitRecurrenceGuard(Object.create({ silent: true })).silent).toBe(false);
    let calls = 0;
    const accessor = {};
    Object.defineProperty(accessor, "silent", {
      enumerable: true,
      get() { calls++; return false; },
    });
    expect(() => planCockpitRecurrenceGuard(accessor)).toThrow("invalid_recurrence_guard_input");
    expect(calls).toBe(0);
    expect(() => planCockpitRecurrenceGuard({ sellable: 0 } as never)).toThrow(
      "invalid_recurrence_guard_input",
    );
    expect(() => planCockpitRecurrenceGuard(null as never)).toThrow(
      "invalid_recurrence_guard_input",
    );
    expect(() => planCockpitRecurrenceGuard({ silent: true })).toThrow(
      "recurrence_guard_silent_forbidden",
    );
    expect(planCockpitRecurrenceGuard({ silent: undefined }).price).toBeNull();
  });

  it("correspondence dense bounded clean names only", () => {
    const sparse = ["a", , "b"] as string[];
    expect(judgeCorrespondence(sparse, ["a", "b"]).named).toBe("correspondence_bad_method");
    expect(judgeCorrespondence(["a"], [42] as never).named).toBe("correspondence_bad_method");
    expect(judgeCorrespondence(["a\uD800"], ["a\uD800"]).named).toBe("correspondence_bad_method");
    expect(judgeCorrespondence(Array(4097).fill("a"), ["a"]).named).toBe(
      "correspondence_bad_method",
    );
    const clean = judgeCorrespondence(["cockpit_😀"], ["cockpit_😀"]);
    expect(clean.ok).toBe(true);
    expect(JSON.stringify(clean)).not.toContain("\uFFFD");
  });
});
