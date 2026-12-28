import { describe, expect, it } from "vitest";
import { ALLOWED_ENDPOINTS, BANNED_ENDPOINTS, judgeEndpoint, planCockpitEndpointGuard } from "../../src/lib/cockpit-endpoint-guard-core";

describe("cockpit endpoint guard own face", () => {
  it("registries frozen: importer cannot ratify a wrong address or ban a real route", () => {
    expect(Object.isFrozen(ALLOWED_ENDPOINTS)).toBe(true);
    expect(Object.isFrozen(BANNED_ENDPOINTS)).toBe(true);
    expect(() => (ALLOWED_ENDPOINTS as string[]).push("/api/ui")).toThrow();
    expect(() => { (BANNED_ENDPOINTS as Record<string, string>)["/health"] = "/api/ui"; }).toThrow();
    expect(judgeEndpoint("/api/ui").ok).toBe(false);
    expect(judgeEndpoint("/health").ok).toBe(true);
    expect(judgeEndpoint("/cockpit/api/call").ok).toBe(true);
  });
  it("plan input own-face: inherited silent absent, ghost/accessor/null named reject, getter never called", () => {
    // Inherited silent does not impersonate a declared call.
    expect(planCockpitEndpointGuard(Object.create({ silent: true })).silent).toBe(false);
    // batch10 present-undefined contract still plans.
    expect(planCockpitEndpointGuard({ silent: undefined }).price).toBeNull();
    let calls = 0;
    const accessor = {};
    Object.defineProperty(accessor, "silent", { enumerable: true, get() { calls++; return true; } });
    const hidden = {};
    Object.defineProperty(hidden, "silent", { enumerable: false, value: true });
    for (const bad of [{ sellable: 0 }, hidden, accessor, null, [], { [Symbol("s")]: 1 }])
      expect(() => planCockpitEndpointGuard(bad as never)).toThrow("invalid_endpoint_guard_input");
    expect(calls).toBe(0);
    // Own declared silent still forbidden, named.
    expect(() => planCockpitEndpointGuard({ silent: true })).toThrow("endpoint_guard_silent_forbidden");
  });
  it("clean producer shape unchanged, astral tail kept whole", () => {
    const p = planCockpitEndpointGuard();
    expect(p.allowed_count).toBe(ALLOWED_ENDPOINTS.length);
    expect(p.wrong_count).toBe(0);
    const r = judgeEndpoint("/entry/🚀-1");
    expect(r.ok).toBe(true);
    expect(r.path).toContain("🚀");
    expect(JSON.stringify(r)).not.toContain("�");
  });
});
