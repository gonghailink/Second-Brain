import { describe, expect, it } from "vitest";
import {
  defaultSoundSettings, planSoundDesignFace, setSoundDesign,
} from "../../src/lib/cockpit-sound-design-core";

const fakeDb = {
  prepare: () => ({
    bind: () => ({
      first: async () => null,
      run: async () => ({}),
    }),
    run: async () => ({}),
  }),
};

describe("cockpit sound design sellable face", () => {
  it("plan and set success/failure all carry sellable=0 hard gate", async () => {
    const plan = planSoundDesignFace(defaultSoundSettings());
    expect(plan.sellable).toBe(0);
    expect(plan.purchasable).toBe(false);
    expect(plan.price).toBeNull();

    const saved = await setSoundDesign(fakeDb as never, "u1", {
      enabled: true, volume: 50,
      categories: { operation: true, ritual: true, notify: true },
    });
    expect(saved.ok).toBe(true);
    expect(saved.sellable).toBe(0);
    expect(saved.purchasable).toBe(false);
    expect(saved.price).toBeNull();

    const bad = await setSoundDesign(fakeDb as never, "u1", {
      enabled: "yes", volume: 50,
    });
    expect(bad.ok).toBe(false);
    expect(bad.sellable).toBe(0);
    expect(bad.purchasable).toBe(false);
    expect(bad.price).toBeNull();
    expect(JSON.stringify([plan, saved, bad])).not.toContain("�");
  });
});
