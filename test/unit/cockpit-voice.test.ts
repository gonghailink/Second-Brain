import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function loadVoice(extra: any = {}) {
  const src = readFileSync("public/js/cockpit-voice.js", "utf8");
  const g: any = { ...extra };
  new Function("window", "globalThis", src)(g, g);
  return g.CockpitVoice;
}

function fakeCtor() {
  const instances: any[] = [];
  class FakeRecognition {
    lang = "";
    interimResults = false;
    continuous = true;
    started = false;
    stopped = false;
    onresult: any = null;
    onerror: any = null;
    onend: any = null;
    constructor() { instances.push(this); }
    start() { this.started = true; }
    stop() { this.stopped = true; if (this.onend) this.onend(); }
  }
  return { FakeRecognition, instances };
}

const result = (transcript: string, isFinal: boolean) =>
  Object.assign([{ transcript }], { isFinal });

describe("cockpit voice input (shipped public/js)", () => {
  it("unsupported browser fails closed, never fakes listening", () => {
    const v = loadVoice();
    expect(v.isSupported()).toBe(false);
    const states: string[] = [];
    expect(v.start({ onState: (s: string) => states.push(s) })).toBe(false);
    expect(states).toEqual(["unsupported"]);
    expect(v.isListening()).toBe(false);
  });

  it("user start: zh-CN interim+final fill the field, never auto-submit", () => {
    const { FakeRecognition, instances } = fakeCtor();
    const v = loadVoice({ SpeechRecognition: FakeRecognition });
    expect(v.isSupported()).toBe(true);
    const field: any = { value: "记住" };
    const inputs: string[] = [];
    const states: string[] = [];
    expect(v.start({
      field,
      onInput: (f: any) => inputs.push(f.value),
      onState: (s: string) => states.push(s),
    })).toBe(true);
    const rec = instances[0];
    expect(rec.lang).toBe("zh-CN");
    expect(rec.interimResults).toBe(true);
    expect(rec.started).toBe(true);
    expect(states).toEqual(["listening"]);
    rec.onresult({ results: [result("明天开会", false)] });
    expect(field.value).toBe("记住 明天开会");
    rec.onresult({ results: [result("明天开会", true)] });
    expect(field.value).toBe("记住 明天开会");
    expect(inputs.length).toBe(2);
    // No submit surface exists on the module at all.
    expect(v.submit).toBeUndefined();
    expect(v.stop()).toBe(true);
    expect(rec.stopped).toBe(true);
    expect(v.isListening()).toBe(false);
  });

  it("mic denied / error stops honestly with the error name", () => {
    const { FakeRecognition, instances } = fakeCtor();
    const v = loadVoice({ webkitSpeechRecognition: FakeRecognition });
    const seen: string[] = [];
    v.start({ field: { value: "" }, onState: (s: string, d: string) => seen.push(`${s}:${d || ""}`) });
    instances[0].onerror({ error: "not-allowed" });
    expect(seen).toEqual(["listening:", "error:not-allowed"]);
    expect(v.isListening()).toBe(false);
  });

  it("transcript/join helpers are exact", () => {
    const v = loadVoice();
    expect(v.transcriptOf([result("你好", true), result("世界", false)]))
      .toEqual({ final: "你好", interim: "世界" });
    expect(v.transcriptOf(null)).toEqual({ final: "", interim: "" });
    expect(v.joinText("", "你好")).toBe("你好");
    expect(v.joinText("你好。", "世界")).toBe("你好。世界");
    expect(v.joinText("hello", "world")).toBe("hello world");
  });

  it("index.html wires voice host+script into composer; no keys/storage", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-voice"');
    expect(html).toContain('src="js/cockpit-voice.js"');
    const src = readFileSync("public/js/cockpit-voice.js", "utf8");
    expect(src).not.toContain("localStorage");
    expect(src).not.toMatch(/api[_-]?key/i);
    expect(src).not.toContain("submitHome");
  });
});
