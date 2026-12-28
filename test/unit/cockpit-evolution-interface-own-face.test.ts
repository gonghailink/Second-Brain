import { describe, expect, it } from "vitest";
// @ts-ignore plain JS client
import client from "../../public/js/cockpit-evolution-interface.js";
import {
  planCockpitEvolutionInterface, decideEvolutionAdapterRegister,
} from "../../src/lib/cockpit-evolution-interface-core";

const goodDesc = {
  id: "gesture-cam-v1", channel: "gesture",
  intents: ["select", "drag"], permission_zh: "摄像头授权后本机识别",
  credential_scope: "none", version: "1.0.0",
};

describe("cockpit evolution interface own face", () => {
  it("inherited fields never impersonate declared settings", () => {
    // inherited enableReserved reads absent: plan still ok, reserved stay off
    const opts: any = Object.create({ enableReserved: "yes" });
    const r: any = planCockpitEvolutionInterface(opts);
    expect(r.ok).toBe(true);
    expect(r.channels.every((c: any) =>
      c.status !== "reserved" || c.enabled === false)).toBe(true);
    // inherited adapter descriptor fields read absent -> named refusal
    const desc: any = Object.create(goodDesc);
    const d: any = decideEvolutionAdapterRegister(desc);
    expect(d.ok).toBe(false);
    expect(d.reason).toBe("adapter_id_invalid");
    // hidden own field rejects whole input
    const hidden: any = { enableReserved: true };
    Object.defineProperty(hidden, "sellable", { value: 1, enumerable: false });
    expect((planCockpitEvolutionInterface(hidden) as any).reason)
      .toBe("invalid_evolution_interface_input");
  });
  it("ghost/symbol/accessor/null/array rejected by name, getter never called", () => {
    let calls = 0;
    const acc: any = {};
    Object.defineProperty(acc, "enableReserved", {
      enumerable: true, get() { calls++; return true; },
    });
    for (const bad of [{ sellable: 1 }, { [Symbol("x")]: 1 }, acc, null, []] as any[]) {
      const r: any = planCockpitEvolutionInterface(bad);
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("invalid_evolution_interface_input");
      expect(r.sellable).toBe(0);
    }
    const dAcc: any = { ...goodDesc };
    Object.defineProperty(dAcc, "version", {
      enumerable: true, get() { calls++; return "1.0.0"; },
    });
    for (const bad of [{ ...goodDesc, sellable: 1 }, dAcc, []] as any[]) {
      const d: any = decideEvolutionAdapterRegister(bad);
      expect(d.ok).toBe(false);
      expect(d.reason).toBe("invalid_evolution_adapter_input");
      expect(d.sellable).toBe(0);
    }
    expect(calls).toBe(0);
    expect(JSON.stringify(planCockpitEvolutionInterface({} as any)))
      .not.toContain("�");
  });
  it("clean shapes, present-undefined and existing reasons preserved, sellable=0 everywhere", () => {
    const r: any = planCockpitEvolutionInterface({ enableReserved: undefined });
    expect(r.ok).toBe(true);
    expect(r.sellable).toBe(0); expect(r.purchasable).toBe(false);
    expect(r.price).toBeNull();
    expect(client.validEvolutionInterface(r)).toBe(true);
    expect(client.validEvolutionInterface({ ...r, sellable: 1 })).toBe(false);
    const noGate = { ...r }; delete noGate.sellable;
    expect(client.validEvolutionInterface(noGate)).toBe(false);
    const bad: any = planCockpitEvolutionInterface({ enableReserved: "yes" as never });
    expect(bad.reason).toBe("enable_reserved_must_be_boolean");
    expect(bad.sellable).toBe(0);
    const good: any = decideEvolutionAdapterRegister(goodDesc);
    expect(good.ok).toBe(true); expect(good.sellable).toBe(0);
    const noPerm: any = decideEvolutionAdapterRegister({
      id: "eye-1", channel: "eye", intents: ["select"], version: "1.0.0",
    });
    expect(noPerm.reason).toBe("permission_declaration_required");
    expect(noPerm.sellable).toBe(0);
  });
});
