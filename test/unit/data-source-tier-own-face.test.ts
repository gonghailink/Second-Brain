import { describe, expect, it } from "vitest";
import { planDataSourceTier } from "../../src/lib/data-source-tier-core";

describe("data-source tier own face", () => {
  it("clean own grants still resolve, sellable=0", () => {
    const r = planDataSourceTier({ iot_connect: true, data_interface: true }) as any;
    expect(r.current_tier).toBe("advanced");
    expect(r.sellable).toBe(0);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
  });

  it("inherited grants read absent", () => {
    const grants = Object.create({ iot_connect: true, data_interface: true, admin: true });
    expect((planDataSourceTier(grants) as any).current_tier).toBe("basic");
  });

  it("accessor grant is never called and fails closed", () => {
    let calls = 0;
    const grants = {};
    Object.defineProperty(grants, "admin", {
      enumerable: true,
      get() { calls += 1; return true; },
    });
    expect((planDataSourceTier(grants as never) as any).current_tier).toBe("basic");
    expect(calls).toBe(0);
  });

  it("hidden, symbol and ghost keys distrust the whole grant set", () => {
    const hidden = { iot_connect: true };
    Object.defineProperty(hidden, "admin", { value: true, enumerable: false });
    expect((planDataSourceTier(hidden as never) as any).current_tier).toBe("basic");

    const sym = { iot_connect: true, [Symbol("admin")]: true };
    expect((planDataSourceTier(sym as never) as any).current_tier).toBe("basic");

    const ghost = { iot_connect: true, data_interface: true, sellable: 1 };
    expect((planDataSourceTier(ghost as never) as any).current_tier).toBe("basic");
  });
});
