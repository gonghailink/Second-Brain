import { describe, expect, it } from "vitest";
// @ts-ignore plain JS client
import client from "../../public/js/cockpit-responsive-acceptance.js";
import {
  PARITY_FEATURES, classifyViewport, planCockpitResponsiveAcceptance,
} from "../../src/lib/cockpit-responsive-acceptance-core";

describe("cockpit responsive acceptance", () => {
  it("breakpoint boundaries mobile/tablet/desktop", () => {
    expect(classifyViewport(390)).toBe("mobile");
    expect(classifyViewport(767)).toBe("mobile");
    expect(classifyViewport(768)).toBe("tablet");
    expect(classifyViewport(1023)).toBe("tablet");
    expect(classifyViewport(1024)).toBe("desktop");
    expect(classifyViewport(0)).toBeNull();
    expect(client.classify(390)).toBe("mobile");
    expect(client.classify(1440)).toBe("desktop");
  });

  it("mobile and desktop defaults pass, parity complete, price null", () => {
    for (const width of [390, 1440]) {
      const r: any = planCockpitResponsiveAcceptance({ width, pointerFine: width > 1023 });
      expect(r.ok).toBe(true);
      expect(r.verdict).toBe("pass");
      expect(r.failures).toEqual([]);
      expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
      expect(r.parity_count).toBe(PARITY_FEATURES.length);
      expect(r.checklist).toHaveLength(6);
      expect(client.validResponsive(r)).toBe(true);
    }
    const m: any = planCockpitResponsiveAcceptance({ width: 390 });
    expect(m.columns).toBe(1); expect(m.touch_min_px).toBe(44);
    const d: any = planCockpitResponsiveAcceptance({ width: 1440, pointerFine: true });
    expect(d.columns).toBe(3); expect(d.touch_min_px).toBe(32);
  });

  it("parity gap, small touch, hover-only, h-scroll fail by name", () => {
    const r: any = planCockpitResponsiveAcceptance({
      width: 390, touchTargetPx: 32, hoverOnly: true, horizontalScroll: true,
      features: [
        { key: "knowledge_starmap", mobile: true, desktop: true },
        { key: "right_market", mobile: false, desktop: true },
      ],
    });
    expect(r.verdict).toBe("fail");
    expect(r.failures).toContain("touch_target");
    expect(r.failures).toContain("no_hover_only");
    expect(r.failures).toContain("no_horizontal_scroll");
    expect(r.failures).toContain("feature_parity");
    expect(r.checklist.find((c: any) => c.key === "feature_parity").detail_zh)
      .toContain("right_market");
    expect(client.validResponsive(r)).toBe(true);
  });

  it("bad width/booleans/features named refusals; tamper rejected", () => {
    expect((planCockpitResponsiveAcceptance({ width: 0 }) as any).reason)
      .toBe("width_must_be_positive_integer");
    expect((planCockpitResponsiveAcceptance({ width: 390.5 }) as any).reason)
      .toBe("width_must_be_positive_integer");
    expect((planCockpitResponsiveAcceptance({ hoverOnly: "yes" as never }) as any).reason)
      .toBe("hoverOnly_must_be_boolean");
    expect((planCockpitResponsiveAcceptance({ features: [] }) as any).reason)
      .toBe("features_must_be_nonempty_array");
    expect((planCockpitResponsiveAcceptance({ features: [
      { key: "a", mobile: true, desktop: true },
      { key: "a", mobile: true, desktop: true }] }) as any).reason)
      .toBe("duplicate_feature:a");
    const good: any = planCockpitResponsiveAcceptance({ width: 390 });
    expect(client.validResponsive({ ...good, price: 9 })).toBe(false);
    expect(client.validResponsive({ ...good, verdict: "fail" })).toBe(false);
    expect(client.validResponsive({ ...good, breakpoint: "desktop" })).toBe(false);
    expect(client.validResponsive({ ...good, touch_min_px: 20 })).toBe(false);
    expect(client.validResponsive(null)).toBe(false);
  });
});
