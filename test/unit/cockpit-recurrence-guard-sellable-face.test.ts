import { describe, expect, it } from "vitest";
import {
  judgeColorRatchet, judgeCorrespondence, judgeEndpointText,
  judgeFirstFrameSync, judgeHardcodedColor, judgeHoloVarDefined,
  judgeTruncation, planCockpitRecurrenceGuard,
} from "../../src/lib/cockpit-recurrence-guard-core";

describe("cockpit recurrence guard sellable face", () => {
  it("every judge/plan shape carries sellable=0, zero U+FFFD", () => {
    const shapes: any[] = [
      judgeHardcodedColor(1), judgeHardcodedColor("color:#fff"),
      judgeHardcodedColor("color:var(--holo-x)"),
      judgeColorRatchet("a.js", 1), judgeColorRatchet("a.js", "#abc"),
      judgeColorRatchet("a.js", "rgba(1,2,3,1)"), judgeColorRatchet("a.js", "x"),
      judgeEndpointText(1), judgeEndpointText('"/api/ui"'),
      judgeEndpointText('"/cockpit/api/ca'), judgeEndpointText("ok"),
      judgeTruncation(1), judgeTruncation("/*"), judgeTruncation("}"),
      judgeTruncation("{"), judgeTruncation("{}"),
      judgeCorrespondence(null, []), judgeCorrespondence(["a", "a"], ["a"]),
      judgeCorrespondence(["a"], []), judgeCorrespondence([], ["a"]),
      judgeCorrespondence(["a"], ["a"]),
      judgeHoloVarDefined("a.js", 1),
      judgeHoloVarDefined("a.js", "holoVar(1)"),
      judgeHoloVarDefined("a.js", "function holoVar(){} holoVar(1)"),
      judgeFirstFrameSync("a.js", 1), judgeFirstFrameSync("a.js", "x"),
      judgeFirstFrameSync("cockpit-fps-guard.js", "requestAnimationFrame(f)"),
      judgeFirstFrameSync("a.js", "requestAnimationFrame(f)"),
      planCockpitRecurrenceGuard(), planCockpitRecurrenceGuard({ silent: undefined }),
    ];
    for (const s of shapes) {
      expect(s.sellable).toBe(0);
      expect(s.purchasable).toBe(false);
      expect(JSON.stringify(s)).not.toContain("\uFFFD");
    }
    expect(planCockpitRecurrenceGuard().price).toBeNull();
  });
});
