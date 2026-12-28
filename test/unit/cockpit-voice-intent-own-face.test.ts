import { describe, expect, it } from "vitest";
import { parseVoiceIntent } from "../../src/lib/cockpit-voice-intent-core";

const local = { granted: true, localOnly: true };

describe("cockpit voice intent own face", () => {
  it("inherited/hidden/accessor grant and local-only do not impersonate", () => {
    // Prototype-inherited grant + local proof: nobody granted.
    expect(parseVoiceIntent("打开会员中心",
      Object.create(local) as never))
      .toMatchObject({ ok: false, reason: "microphone_grant_required" });
    expect(parseVoiceIntent("打开会员中心",
      Object.assign(Object.create({ localOnly: true }),
        { granted: true }) as never))
      .toMatchObject({ ok: false, reason: "upload_recognition_forbidden" });
    // Hidden fields reject by name; accessors never invoked.
    const hidden: any = { granted: true };
    Object.defineProperty(hidden, "localOnly",
      { value: true, enumerable: false });
    expect(parseVoiceIntent("打开会员", hidden))
      .toMatchObject({ ok: false, reason: "invalid_voice_intent_input" });
    let calls = 0;
    const flipping: any = { localOnly: true };
    Object.defineProperty(flipping, "granted", {
      enumerable: true,
      get() { calls++; return true; },
    });
    expect(parseVoiceIntent("打开会员", flipping))
      .toMatchObject({ ok: false, reason: "microphone_grant_required" });
    expect(calls).toBe(0);
  });
  it("ghost/symbol/null/array opts reject by name, never crash", () => {
    expect(parseVoiceIntent("打开会员",
      { ...local, sellable: 1 } as never))
      .toMatchObject({ ok: false, reason: "invalid_voice_intent_input" });
    const sym: any = { ...local };
    sym[Symbol("x")] = true;
    expect(parseVoiceIntent("打开会员", sym))
      .toMatchObject({ ok: false, reason: "invalid_voice_intent_input" });
    expect(parseVoiceIntent("打开会员", null as never))
      .toMatchObject({ ok: false, reason: "invalid_voice_intent_input" });
    expect(parseVoiceIntent("打开会员", [true, true] as never))
      .toMatchObject({ ok: false, reason: "invalid_voice_intent_input" });
    expect(parseVoiceIntent("打开会员", undefined as never))
      .toMatchObject({ ok: false, reason: "microphone_grant_required" });
  });
  it("dirty transcript rejected; clean astral producer shape parses", () => {
    expect(parseVoiceIntent("打开会员\uD800", local))
      .toMatchObject({ ok: false, reason: "transcript_invalid" });
    expect(parseVoiceIntent("打开会员�", local))
      .toMatchObject({ ok: false, reason: "transcript_invalid" });
    const ok: any = parseVoiceIntent("打开会员中心😀", local);
    expect(ok.ok).toBe(true);
    expect(ok.intent).toBe("navigate");
    expect(ok.target).toBe("member_center");
    expect(ok.price).toBeNull();
    expect(JSON.stringify(ok)).not.toContain("�");
    const confirm: any = parseVoiceIntent("确认开通", local);
    expect(confirm.requires_confirm).toBe(true);
  });
});
