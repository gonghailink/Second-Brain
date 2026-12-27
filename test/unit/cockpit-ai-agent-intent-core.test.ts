import { describe, expect, it } from "vitest";
import {
  AGENT_INTENT_MAX_PARAM_KEYS,
  AGENT_INTENT_MAX_TEXT_CHARS,
  isAgentIntentKind,
  parseAgentIntent,
} from "../../src/lib/cockpit-ai-agent-intent-core";

const good = { kind: "chat", text: "hello brain" };

describe("parseAgentIntent strict validation", () => {
  it("accepts a minimal chat intent and defaults target/params", () => {
    const r = parseAgentIntent(good);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.value).toEqual({
        kind: "chat",
        text: "hello brain",
        target: null,
        params: {},
      });
    }
  });

  it("accepts navigate/action with a well-formed target and params", () => {
    const r = parseAgentIntent({
      kind: "navigate",
      text: "open settings",
      target: "settings-display",
      params: { tab: "theme" },
    });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.target).toBe("settings-display");
  });

  it("rejects non-objects, arrays and null", () => {
    for (const bad of [null, undefined, 42, "chat", [], true]) {
      expect(parseAgentIntent(bad).ok).toBe(false);
    }
  });

  it("rejects unknown keys and missing/invalid kind without coercion", () => {
    expect(parseAgentIntent({ ...good, extra: 1 }).ok).toBe(false);
    expect(parseAgentIntent({ text: "hi" }).ok).toBe(false);
    expect(parseAgentIntent({ kind: "CHAT", text: "hi" }).ok).toBe(false);
    expect(parseAgentIntent({ kind: 1, text: "hi" }).ok).toBe(false);
    // Cyrillic homoglyph kind must not pass the allowlist.
    expect(parseAgentIntent({ kind: "сhat", text: "hi" }).ok).toBe(false);
  });

  it("rejects empty, untrimmed, over-long and control-char text", () => {
    expect(parseAgentIntent({ kind: "chat", text: "" }).ok).toBe(false);
    expect(parseAgentIntent({ kind: "chat", text: " hi " }).ok).toBe(false);
    expect(
      parseAgentIntent({
        kind: "chat",
        text: "x".repeat(AGENT_INTENT_MAX_TEXT_CHARS + 1),
      }).ok,
    ).toBe(false);
    expect(parseAgentIntent({ kind: "chat", text: "hi\u0007" }).ok).toBe(false);
    expect(parseAgentIntent({ kind: "chat", text: "hi\u200b" }).ok).toBe(false);
    expect(parseAgentIntent({ kind: "chat", text: 42 }).ok).toBe(false);
  });

  it("enforces target rules per kind", () => {
    expect(parseAgentIntent({ kind: "navigate", text: "go" }).ok).toBe(false);
    expect(
      parseAgentIntent({ kind: "chat", text: "hi", target: "settings" }).ok,
    ).toBe(false);
    expect(
      parseAgentIntent({ kind: "action", text: "go", target: "Bad Target!" })
        .ok,
    ).toBe(false);
    expect(
      parseAgentIntent({ kind: "action", text: "go", target: 7 }).ok,
    ).toBe(false);
  });

  it("strictly validates params keys, values and count", () => {
    expect(
      parseAgentIntent({ ...good, params: { "Bad-Key": "v" } }).ok,
    ).toBe(false);
    expect(parseAgentIntent({ ...good, params: { ok: 1 } }).ok).toBe(false);
    expect(parseAgentIntent({ ...good, params: [] }).ok).toBe(false);
    const many: Record<string, string> = {};
    for (let i = 0; i <= AGENT_INTENT_MAX_PARAM_KEYS; i++) {
      many[`k${i}`] = "v";
    }
    expect(parseAgentIntent({ ...good, params: many }).ok).toBe(false);
  });

  it("rejects prototype-pollution keys anywhere in the payload", () => {
    const payload = JSON.parse(
      '{"kind":"chat","text":"hi","params":{"__proto__":"x"}}',
    );
    const r = parseAgentIntent(payload);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.defects.join()).toContain("pollution-key");
  });

  it("rejects cycles and over-deep nesting", () => {
    const cyclic: Record<string, unknown> = { ...good };
    cyclic.params = cyclic;
    expect(parseAgentIntent(cyclic).ok).toBe(false);
    let deep: Record<string, unknown> = { leaf: "x" };
    for (let i = 0; i < 8; i++) deep = { nest: deep };
    expect(parseAgentIntent({ ...good, params: deep }).ok).toBe(false);
  });

  it("names every defect instead of failing silently", () => {
    const r = parseAgentIntent({ kind: "nope", text: "", bogus: true });
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.defects).toContain("kind-not-allowed");
      expect(r.defects).toContain("text-empty");
      expect(r.defects).toContain("unknown-key:bogus");
    }
  });

  it("rejects lone surrogates and bounds key echo in defects", () => {
    const t = parseAgentIntent({ kind: "chat", text: "hi\ud800" });
    expect(t.ok).toBe(false);
    if (!t.ok) expect(t.defects).toContain("text-lone-surrogate");
    const p = parseAgentIntent({ ...good,
      params: { note: "x\udc00" } });
    expect(p.ok).toBe(false);
    if (!p.ok)
      expect(p.defects).toContain("param-value-lone-surrogate:note");
    // Whole astral pair is fine.
    expect(parseAgentIntent({ kind: "chat",
      text: "hi \u{1F600}" }).ok).toBe(true);
    // Oversized / malformed caller keys are named, not echoed.
    const big = parseAgentIntent({ ...good,
      ["k".repeat(5000)]: true });
    expect(big.ok).toBe(false);
    if (!big.ok) {
      expect(big.defects).toContain("unknown-key");
      expect(big.defects.join(" ").length).toBeLessThan(200);
    }
    const badParam = parseAgentIntent({ ...good,
      params: { ["p".repeat(5000)]: "v" } });
    expect(badParam.ok).toBe(false);
    if (!badParam.ok) {
      expect(badParam.defects).toContain("param-key-pattern");
      expect(badParam.defects.join(" ").length).toBeLessThan(200);
    }
  });

  it("isAgentIntentKind is a strict allowlist check", () => {
    expect(isAgentIntentKind("query")).toBe(true);
    expect(isAgentIntentKind("Query")).toBe(false);
    expect(isAgentIntentKind(null)).toBe(false);
  });
});
