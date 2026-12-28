import { describe, expect, it } from "vitest";
import {
  decideAiAgentIntent, decideAiAgentRegister,
  decideAiAgentRemove,
} from "../../src/lib/cockpit-ai-agent-intent-core";

const desc = {
  id: "user-brought-ai", identity_label_zh: "第三方AI·小助手",
  provider_zh: "用户自带模型", user_granted: true,
  intents: ["select", "confirm"], scopes: ["knowledge_read"],
};

describe("cockpit ai agent intent own face", () => {
  it("inherited/hidden/accessor grant and identity do not impersonate", () => {
    const inherited = Object.create(desc);
    expect(decideAiAgentRegister(inherited).ok).toBe(false);
    const noGrant: any = { ...desc };
    delete noGrant.user_granted;
    Object.setPrototypeOf(noGrant, { user_granted: true });
    expect(decideAiAgentRegister(noGrant))
      .toMatchObject({ ok: false, reason: "user_grant_required" });
    let calls = 0;
    const acc: any = { ...desc };
    Object.defineProperty(acc, "user_granted", {
      enumerable: true, get() { calls++; return true; },
    });
    expect(decideAiAgentRegister(acc).ok).toBe(false);
    expect(calls).toBe(0);
    const hiddenKey: any = { ...desc };
    Object.defineProperty(hiddenKey, "api_key", { value: "x" });
    expect(decideAiAgentRegister(hiddenKey))
      .toMatchObject({ ok: false, reason: "credential_field_forbidden" });
    const sparse: any = { ...desc, intents: ["select", , "confirm"] };
    expect(decideAiAgentRegister(sparse).ok).toBe(false);
  });

  it("inherited registration/grant do not emit; accessor never called", () => {
    const reg: any = decideAiAgentRegister(desc);
    expect(reg.ok).toBe(true);
    const inheritedAgent = Object.create(reg);
    expect(decideAiAgentIntent(inheritedAgent, "select",
      { granted: true }).ok).toBe(false);
    expect(decideAiAgentIntent(reg, "select",
      Object.create({ granted: true })).ok).toBe(false);
    let calls = 0;
    const opts: any = {};
    Object.defineProperty(opts, "granted", {
      enumerable: true, get() { calls++; return true; },
    });
    expect(decideAiAgentIntent(reg, "select", opts).ok).toBe(false);
    expect(calls).toBe(0);
    expect(decideAiAgentRemove(Object.create(reg)).ok).toBe(false);
    expect(decideAiAgentIntent(null, "select", null as any).ok)
      .toBe(false);
  });

  it("clean producer shape still registers, emits, removes", () => {
    const reg: any = decideAiAgentRegister(desc);
    expect(reg.ok).toBe(true);
    const env: any = decideAiAgentIntent(reg, "confirm",
      { granted: true, target: "星图😀" });
    expect(env.ok).toBe(true);
    expect(env.requires_confirm).toBe(true);
    expect(env.target).toBe("星图😀");
    expect(env.target).not.toContain("\uFFFD");
    expect(decideAiAgentRemove(reg).ok).toBe(true);
  });
});
