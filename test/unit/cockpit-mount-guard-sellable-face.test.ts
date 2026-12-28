import { describe, expect, it } from "vitest";
import {
  judgeMountReports, planCockpitMountGuard,
} from "../../src/lib/cockpit-mount-guard-core";

describe("cockpit mount guard sellable face", () => {
  it("every return shape carries the sellable=0 hard gate", () => {
    const shapes: unknown[] = [
      judgeMountReports({}),
      judgeMountReports({ glow_brain: { ok: true } }),
      planCockpitMountGuard(),
      planCockpitMountGuard({ deadlineMs: 6000, extraArgs: [] }),
      planCockpitMountGuard({ extraArgs: ["x"] }),
      planCockpitMountGuard({ fallback: false }),
      planCockpitMountGuard({ silent: true }),
      planCockpitMountGuard({ deadlineMs: 10 }),
    ];
    for (const shape of shapes) {
      const s = shape as { sellable: unknown; purchasable: unknown };
      expect(s.sellable).toBe(0);
      expect(s.purchasable).toBe(false);
      expect(JSON.stringify(shape)).not.toContain("\ufffd");
    }
    const p = planCockpitMountGuard();
    expect(p.ok).toBe(true);
    if (p.ok) expect(p.price).toBeNull();
  });
});
