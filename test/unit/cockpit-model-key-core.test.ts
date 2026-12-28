import { describe, expect, it } from "vitest";
import { detectModelKeyProtocol, MODEL_KEY_PLACEHOLDER_ZH } from "../../src/lib/cockpit-model-key-core";
describe("cockpit model key 双协议一Key框 (sellable=0)", () => {
  it("sk-ant- prefix -> claude-native, fixed mask only", () => {
    const k = "sk-ant-api03-FAKEFAKEFAKE1234";
    const r = detectModelKeyProtocol(k);
    expect(r.protocol).toBe("claude-native");
    expect(r.masked).toBe("••••");
    expect(JSON.stringify(r)).not.toContain(k);
    expect(r.sellable).toBe(0); expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false); expect(r.deployed).toBe(false);
  });
  it("other key -> openai-compatible", () => {
    const r = detectModelKeyProtocol("sk-proj-FAKEFAKE9876");
    expect(r.protocol).toBe("openai-compatible");
    expect(r.masked).toBe("••••");
  });
  it("empty/invalid/placeholder, garbage throws", () => {
    expect(detectModelKeyProtocol("  ").protocol).toBe("empty");
    expect(detectModelKeyProtocol("short").protocol).toBe("invalid");
    expect(detectModelKeyProtocol("has space in key here").protocol).toBe("invalid");
    expect(MODEL_KEY_PLACEHOLDER_ZH).toContain("自动识别");
    expect(() => detectModelKeyProtocol(42 as never)).toThrow();
    expect(detectModelKeyProtocol("a".repeat(15)).protocol).toBe("invalid");
    expect(detectModelKeyProtocol("a".repeat(513)).protocol).toBe("invalid");
    expect(detectModelKeyProtocol("sk-ant-全角key123456789").protocol).toBe("invalid");
    expect(detectModelKeyProtocol("sk-ant-abc\u200bdef12345678").protocol).toBe("invalid");
  });
});
