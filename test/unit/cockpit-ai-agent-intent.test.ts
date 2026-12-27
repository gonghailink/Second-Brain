import { describe, expect, it } from "vitest";
// @ts-ignore plain JS client
import client from "../../public/js/cockpit-ai-agent-intent.js";
import {
  decideAiAgentIntent, decideAiAgentRegister,
  decideAiAgentRemove, planCockpitAiAgentIntentFace,
} from "../../src/lib/cockpit-ai-agent-intent-core";

const desc = {
  id: "user-brought-ai", identity_label_zh: "第三方AI·小助手",
  provider_zh: "用户自带模型", user_granted: true,
  intents: ["select", "confirm", "navigate", "query"],
  scopes: ["knowledge_read", "starmap_read"],
};

describe("cockpit ai agent intent", () => {
  it("face catalog: restricted, auditable, price null", () => {
    const r: any = planCockpitAiAgentIntentFace();
    expect(r.ok).toBe(true); expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.channel).toBe("ai_agent");
    expect(r.credential_scope).toBe("none");
    expect(r.sees_bus).toBe(false);
    expect(r.agent_intents).not.toContain("drag");
    expect(r.agent_intents).not.toContain("zoom");
    expect(r.scope_count).toBe(r.scopes.length);
    expect(client.validAiAgentIntentFace(r)).toBe(true);
    const tampered = JSON.parse(JSON.stringify(r));
    tampered.sees_bus = true;
    expect(client.validAiAgentIntentFace(tampered)).toBe(false);
    const priced = JSON.parse(JSON.stringify(r));
    priced.price = 9;
    expect(client.validAiAgentIntentFace(priced)).toBe(false);
  });
  it("register gate: labelled, granted, scoped, no credential", () => {
    const a: any = decideAiAgentRegister(desc);
    expect(a.ok).toBe(true);
    expect(a.sees_bus).toBe(false);
    expect(a.removable).toBe(true);
    expect(a.auditable).toBe(true);
    expect(client.decideAiAgentRegister(desc).ok).toBe(true);
    expect((decideAiAgentRegister(
      { ...desc, api_key: "x" }) as any).reason)
      .toBe("credential_field_forbidden");
    expect((decideAiAgentRegister(
      { ...desc, credential_scope: "bus" }) as any).reason)
      .toBe("credential_scope_forbidden");
    expect((decideAiAgentRegister(
      { ...desc, identity_label_zh: "" }) as any).reason)
      .toBe("identity_label_required");
    expect((decideAiAgentRegister(
      { ...desc, user_granted: false }) as any).reason)
      .toBe("user_grant_required");
    expect((decideAiAgentRegister(
      { ...desc, intents: ["drag"] }) as any).reason)
      .toBe("intent_not_in_ai_agent_channel");
    expect((decideAiAgentRegister(
      { ...desc, scopes: ["admin_write"] }) as any).reason)
      .toBe("scope_not_grantable");
  });
  it("intent gate: audit always, confirm re-confirms", () => {
    const a: any = decideAiAgentRegister(desc);
    const q: any = decideAiAgentIntent(a, "query",
      { granted: true, target: "星图" });
    expect(q.ok).toBe(true); expect(q.channel).toBe("ai_agent");
    expect(q.audit.event).toBe("ai_agent_intent");
    expect(q.audit.agent_id).toBe(a.agent_id);
    expect(q.requires_confirm).toBe(false);
    const c: any = decideAiAgentIntent(a, "confirm",
      { granted: true });
    expect(c.requires_confirm).toBe(true);
    expect(client.decideAiAgentIntent(a, "query",
      { granted: true }).ok).toBe(true);
    expect((decideAiAgentIntent(a, "cancel",
      { granted: true }) as any).reason)
      .toBe("intent_not_registered_for_agent");
    expect((decideAiAgentIntent(a, "query",
      { granted: false }) as any).reason)
      .toBe("user_grant_required");
    expect((decideAiAgentIntent(a, "query",
      { granted: true, emittedLastMin: 30 }) as any).reason)
      .toBe("agent_rate_limited");
    expect((decideAiAgentIntent(null, "query",
      { granted: true }) as any).reason)
      .toBe("agent_not_registered");
  });
  it("removal immediate and audited", () => {
    const a: any = decideAiAgentRegister(desc);
    const rm: any = decideAiAgentRemove(a);
    expect(rm.ok).toBe(true); expect(rm.removed).toBe(true);
    expect(rm.audit.event).toBe("ai_agent_removed");
    expect((decideAiAgentIntent(a, "query",
      { granted: true, removed: true }) as any).reason)
      .toBe("agent_removed");
  });
  it("lone surrogate / oversized identity, target whole-char", () => {
    expect((decideAiAgentRegister({ ...desc,
      identity_label_zh: "助手\ud800" }) as any).reason)
      .toBe("identity_label_invalid");
    expect((decideAiAgentRegister({ ...desc,
      identity_label_zh: "助".repeat(129) }) as any).reason)
      .toBe("identity_label_invalid");
    expect((decideAiAgentRegister({ ...desc,
      provider_zh: "模型\udc00" }) as any).reason)
      .toBe("provider_invalid");
    const a: any = decideAiAgentRegister(desc);
    expect(a.ok).toBe(true);
    // Astral pair straddling the 128 cap drops whole, pair
    // wholly inside is kept.
    const cut: any = decideAiAgentIntent(a, "query",
      { granted: true, target: "a".repeat(127) + "\u{1F600}" });
    expect(cut.ok).toBe(true);
    expect(cut.target).toBe("a".repeat(127));
    expect(cut.audit.target).toBe(cut.target);
    const kept: any = decideAiAgentIntent(a, "query",
      { granted: true, target: "星图\u{1F600}" });
    expect(kept.target).toBe("星图\u{1F600}");
    expect((decideAiAgentIntent(a, "query",
      { granted: true, target: "星\ud800" }) as any).reason)
      .toBe("target_invalid");
    // Stored registration re-read: tampered id/label refused.
    expect((decideAiAgentIntent(
      { ...a, agent_id: "x".repeat(200) }, "query",
      { granted: true }) as any).reason)
      .toBe("agent_not_registered");
    expect((decideAiAgentIntent(
      { ...a, identity_label_zh: "助手\ud800" }, "query",
      { granted: true }) as any).reason)
      .toBe("agent_not_registered");
    expect((decideAiAgentRemove(
      { ...a, agent_id: "bad\ud800id" }) as any).reason)
      .toBe("agent_not_registered");
  });
});
