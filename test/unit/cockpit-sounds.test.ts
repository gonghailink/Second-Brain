import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function loadSounds() {
  const src = readFileSync("public/js/cockpit-sounds.js", "utf8");
  const g: any = {};
  new Function("window", "globalThis", src)(g, g);
  return g.CockpitSounds;
}

function fakeCtx() {
  const started: any[] = [];
  return {
    started,
    currentTime: 0,
    state: "running",
    destination: {},
    createOscillator: () => ({
      frequency: { value: 0 },
      connect() {},
      start(at: number) { started.push({ freq: (this as any).frequency.value, at }); },
      stop() {},
    }),
    createGain: () => ({ gain: { value: 0 }, connect() {} }),
  };
}

describe("cockpit operation sounds (shipped public/js)", () => {
  it("off by default: play is a silent no-op, never fakes sound", () => {
    const s = loadSounds();
    expect(s.isEnabled()).toBe(false);
    expect(s.play("success")).toBe(false);
    expect(s.tonePlan("bogus")).toBeNull();
  });

  it("user toggle on plays distinct synthesized tones at capped gain", () => {
    const s = loadSounds();
    const ctx = fakeCtx();
    expect(s.setEnabled(true, ctx)).toBe(true);
    expect(s.play("success")).toBe(true);
    expect(ctx.started.map((t: any) => t.freq)).toEqual([660, 990]);
    expect(s.play("error")).toBe(true);
    expect(ctx.started.at(-1).freq).toBe(220);
    expect(s.MAX_GAIN).toBeLessThanOrEqual(0.1);
    s.setEnabled(false);
    expect(s.play("click")).toBe(false);
  });

  it("outcome caller: success/error tones, value and rejection pass through", async () => {
    const s = loadSounds();
    const ctx = fakeCtx();
    s.setEnabled(true, ctx);
    await expect(s.outcome(Promise.resolve(42))).resolves.toBe(42);
    expect(ctx.started.map((t: any) => t.freq)).toEqual([660, 990]);
    await expect(s.outcome(Promise.reject(new Error("boom")))).rejects.toThrow("boom");
    expect(ctx.started.at(-1).freq).toBe(220);
    expect(s.notify()).toBe(true);
    expect(ctx.started.slice(-2).map((t: any) => t.freq)).toEqual([880, 880]);
  });

  it("pref memory client: load validates, persist sends boolean only", async () => {
    const s = loadSounds();
    const seen: any[] = [];
    const fetchFn = async (_url: string, opts: any) => {
      const body = JSON.parse(opts.body);
      seen.push(body);
      const result = body.method === "get_sound_pref"
        ? { ok: true, sound_enabled: true, scope: "own_user" }
        : { ok: true, sound_enabled: body.args[0], scope: "own_user" };
      return { ok: true, status: 200, json: async () => ({ ok: true, result }) };
    };
    await expect(s.loadPref(fetchFn)).resolves.toBe(true);
    expect(s.isEnabled()).toBe(true);
    await expect(s.persistPref(false, fetchFn)).resolves.toBe(false);
    expect(seen).toEqual([
      { column: "health", method: "get_sound_pref", args: [] },
      { column: "health", method: "set_sound_pref", args: [false] },
    ]);
    const badFetch = async () => ({
      ok: true, status: 200,
      json: async () => ({ ok: true, result: { ok: true, sound_enabled: "yes" } }),
    });
    await expect(s.loadPref(badFetch)).rejects.toThrow("bad_sound_pref_response");
    await expect(s.persistPref("on", fetchFn)).rejects.toThrow("bad_sound_pref");
  });

  it("operation surfaces call outcome/notify (chart-source, junshi, package)", () => {
    for (const f of ["cockpit-chart-source", "cockpit-junshi"]) {
      const src = readFileSync(`public/js/${f}.js`, "utf8");
      expect(src).toContain("CockpitSounds");
      expect(src).toContain("outcome(");
    }
    const pkg = readFileSync("public/js/membership-package-area.js", "utf8");
    expect(pkg).toContain("CockpitSounds");
    expect(pkg).toContain("play(\"error\")");
  });

  it("index.html wires the sound host and script; no external audio", () => {
    const html = readFileSync("public/index.html", "utf8");
    expect(html).toContain('id="cockpit-sounds"');
    expect(html).toContain('src="js/cockpit-sounds.js"');
    const src = readFileSync("public/js/cockpit-sounds.js", "utf8");
    expect(src).not.toMatch(/https?:\/\//);
    expect(src).not.toContain("localStorage");
  });
});
