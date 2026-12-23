import { describe, expect, it } from "vitest";
// @ts-ignore plain JS client
import client from "../../public/js/cockpit-voice-intent.js";
import {
  parseVoiceIntent, planCockpitVoiceIntentFace,
} from "../../src/lib/cockpit-voice-intent-core";

const local = { granted: true, localOnly: true };

describe("cockpit voice intent", () => {
  it("face catalog: local-only, targets, price null", () => {
    const r: any = planCockpitVoiceIntentFace();
    expect(r.ok).toBe(true); expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.local_only).toBe(true); expect(r.uploaded).toBe(false);
    expect(r.target_count).toBe(r.targets.length);
    expect(r.target_count).toBeGreaterThanOrEqual(8);
    expect(client.validVoiceIntentFace(r)).toBe(true);
    const tampered = JSON.parse(JSON.stringify(r));
    tampered.uploaded = true;
    expect(client.validVoiceIntentFace(tampered)).toBe(false);
    const priced = JSON.parse(JSON.stringify(r)); priced.price = 9;
    expect(client.validVoiceIntentFace(priced)).toBe(false);
  });
  it("parses navigate/select/cancel/query onto the intent bus", () => {
    const nav: any = parseVoiceIntent("打开会员中心", local);
    expect(nav.ok).toBe(true); expect(nav.intent).toBe("navigate");
    expect(nav.target).toBe("member_center");
    expect(nav.uploaded).toBe(false); expect(nav.local_only).toBe(true);
    const bare: any = parseVoiceIntent("知识库星图", local);
    expect(bare.intent).toBe("navigate");
    expect(bare.target).toBe("knowledge_starmap");
    const cancel: any = parseVoiceIntent("取消", local);
    expect(cancel.intent).toBe("cancel");
    const query: any = parseVoiceIntent("今天怎么样", local);
    expect(query.intent).toBe("query"); expect(query.target).toBeNull();
    const unknown: any = parseVoiceIntent("随便聊聊", local);
    expect(unknown.intent).toBe("query"); // never guessed into action
    expect(unknown.confidence).toBeLessThan(nav.confidence);
  });
  it("confirm requires on-screen re-confirmation", () => {
    const c: any = parseVoiceIntent("确认开通", local);
    expect(c.intent).toBe("confirm");
    expect(c.requires_confirm).toBe(true);
  });
  it("privacy gates fail closed by name", () => {
    expect(parseVoiceIntent("打开会员", { localOnly: true }))
      .toMatchObject({ ok: false, reason: "microphone_grant_required" });
    expect(parseVoiceIntent("打开会员", { granted: true }))
      .toMatchObject({ ok: false, reason: "upload_recognition_forbidden" });
    expect(parseVoiceIntent("打开会员",
      { granted: true, localOnly: false }).ok).toBe(false);
    expect(parseVoiceIntent("", local).ok).toBe(false);
    expect(parseVoiceIntent(42 as never, local).ok).toBe(false);
    expect(parseVoiceIntent("好".repeat(200), local).ok).toBe(false);
  });
  it("client parser mirrors core; local-only recognizer gate", () => {
    const env: any = client.parseVoiceIntent("打开技能中心", local);
    expect(env.intent).toBe("navigate"); expect(env.target).toBe("skill_center");
    expect(client.parseVoiceIntent("打开技能", { granted: true }).ok)
      .toBe(false);
    // recognizer without processLocally is refused, never cloud
    const states: string[] = [];
    class CloudRec { start() { throw new Error("must not start"); } }
    expect(client.startLocalVoice({
      ctor: CloudRec, granted: true,
      onState: (s: string) => states.push(s),
    })).toBe(false);
    expect(states).toContain("unsupported_local_only");
    // on-device recognizer starts and emits a bus intent
    const intents: any[] = [];
    class LocalRec {
      processLocally = false; lang = ""; interimResults = true;
      continuous = true; onresult: any; onerror: any; onend: any;
      start() {
        expect(this.processLocally).toBe(true);
        this.onresult({ results: [[{ transcript: "打开任务中心" }]] });
      }
    }
    expect(client.startLocalVoice({
      ctor: LocalRec, granted: true,
      onIntent: (e: any) => intents.push(e),
      onState: (s: string) => states.push(s),
    })).toBe(true);
    expect(intents).toHaveLength(1);
    expect(intents[0].intent).toBe("navigate");
    expect(intents[0].target).toBe("task_center");
    expect(intents[0].uploaded).toBe(false);
  });
});
