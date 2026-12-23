import { describe, expect, it } from "vitest";
// @ts-ignore plain JS client
import client from "../../public/js/cockpit-evolution-interface.js";
import {
  planCockpitEvolutionInterface, decideEvolutionAdapterRegister,
} from "../../src/lib/cockpit-evolution-interface-core";

describe("cockpit evolution interface", () => {
  it("touch active, gesture/voice/eye/ai-agent reserved on one intent bus", () => {
    const r: any = planCockpitEvolutionInterface();
    expect(r.ok).toBe(true); expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.channel_count).toBe(5);
    expect(r.active_count).toBe(1); expect(r.reserved_count).toBe(4);
    const byId = Object.fromEntries(r.channels.map((c: any) => [c.id, c]));
    expect(byId.touch.enabled).toBe(true);
    for (const id of ["gesture", "voice", "eye", "ai_agent"]) {
      expect(byId[id].status).toBe("reserved");
      expect(byId[id].enabled).toBe(false);
      expect(byId[id].enable_blocked_reason)
        .toBe("adapter_and_user_grant_required");
      expect(byId[id].privacy_zh.length).toBeGreaterThan(0);
    }
    // asking to enable reserved never self-enables them
    const asked: any = planCockpitEvolutionInterface({ enableReserved: true });
    expect(asked.channels.every((c: any) =>
      c.status !== "reserved" || c.enabled === false)).toBe(true);
    expect(planCockpitEvolutionInterface({ enableReserved: "yes" as never }).ok)
      .toBe(false);
    expect(r.intent_bus).toContain("select");
    expect(r.intent_bus).toContain("query");
  });
  it("adapter registration gate fails closed", () => {
    const good: any = decideEvolutionAdapterRegister({
      id: "gesture-cam-v1", channel: "gesture",
      intents: ["select", "drag"], permission_zh: "摄像头授权后本机识别",
      credential_scope: "none", version: "1.0.0",
    });
    expect(good.ok).toBe(true); expect(good.status).toBe("reserved");
    expect(decideEvolutionAdapterRegister({
      id: "x1", channel: "telepathy", intents: ["select"], version: "1.0.0",
    }).ok).toBe(false);
    expect(decideEvolutionAdapterRegister({
      id: "voice-1", channel: "voice", intents: ["zoom"],
      permission_zh: "麦克风授权", version: "1.0.0",
    }).ok).toBe(false); // zoom not in voice channel
    expect(decideEvolutionAdapterRegister({
      id: "eye-1", channel: "eye", intents: ["select"], version: "1.0.0",
    }).ok).toBe(false); // permission declaration missing
    expect(decideEvolutionAdapterRegister({
      id: "agent-1", channel: "ai_agent", intents: ["query"],
      permission_zh: "用户划定可见范围", credential_scope: "bus_key",
      version: "1.0.0",
    }).ok).toBe(false); // credential scope forbidden
    expect(decideEvolutionAdapterRegister(null).ok).toBe(false);
  });
  it("client validator + intent bus: grant gate, dispatch, tamper reject", () => {
    const r: any = planCockpitEvolutionInterface();
    expect(client.validEvolutionInterface(r)).toBe(true);
    const tampered = JSON.parse(JSON.stringify(r));
    tampered.channels.find((c: any) => c.id === "eye").enabled = true;
    expect(client.validEvolutionInterface(tampered)).toBe(false);
    expect(client.validEvolutionInterface({ ...r, price: 9 })).toBe(false);
    expect(client.validEvolutionInterface(null)).toBe(false);

    const bus = client.createIntentBus();
    expect(bus.registerAdapter({
      id: "g1", channel: "gesture", intents: ["select"],
    }).ok).toBe(false); // no user grant
    expect(bus.registerAdapter({
      id: "g1", channel: "gesture", intents: ["select"], user_granted: true,
    }).ok).toBe(true);
    const seen: any[] = [];
    expect(bus.onIntent("select", (e: any) => seen.push(e)).ok).toBe(true);
    expect(bus.emit("g1", "select", { node: "brain" }))
      .toEqual({ ok: true, delivered: 1 });
    expect(seen[0].channel).toBe("gesture");
    expect(bus.emit("g1", "zoom").ok).toBe(false);
    expect(bus.emit("nope", "select").ok).toBe(false);
    bus.unregisterAdapter("g1");
    expect(bus.emit("g1", "select").ok).toBe(false);
  });
});
