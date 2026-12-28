import { describe, expect, it } from "vitest";
import { judgeEndpoint, planCockpitEndpointGuard } from "../../src/lib/cockpit-endpoint-guard-core";

describe("cockpit endpoint guard sellable face", () => {
  it("every judge/plan return shape carries the sellable=0 hard gate", () => {
    const shapes = [
      judgeEndpoint("/health"), // allowed
      judgeEndpoint("/entry/abc-123"), // dynamic tail
      judgeEndpoint("/api/cockpit-ui"), // banned + rewrite
      judgeEndpoint("/api/nope"), // unknown
      judgeEndpoint(42), // not a string
      judgeEndpoint("/" + "x".repeat(3000)), // too long
      judgeEndpoint("health"), // not a path
      judgeEndpoint("/health\\..\\api"), // malformed
      judgeEndpoint("/health//x"), // empty segment
      judgeEndpoint("/health/%zz"), // bad encoding
      judgeEndpoint("/health/../api/ui"), // traversal
      planCockpitEndpointGuard(),
    ];
    for (const s of shapes) {
      expect(s.sellable).toBe(0);
      expect(s.purchasable).toBe(false);
      expect(JSON.stringify(s)).not.toContain("\uFFFD");
    }
    expect(planCockpitEndpointGuard().price).toBeNull();
  });
});
