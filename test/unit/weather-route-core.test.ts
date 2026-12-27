import { describe, expect, it } from "vitest";
import { handleWeatherRoute } from "../../src/lib/weather-route-core";
const session = { userId: "u1", role: "member" as const, exp: 9999999999 };
const req = (m = "GET", q = "?city=Oslo") => new Request("https://x/cockpit/api/weather" + q, { method: m });
const url = (q = "?city=Oslo") => new URL("https://x/cockpit/api/weather" + q);
const good = async () => ({ tempC: 3.5, source: "MET Norway", observedAt: "2026-12-27T14:00:00Z", attribution: "CC BY 4.0" });
describe("weather route", () => {
  it("other path null", async () => { expect(await handleWeatherRoute(req(), new URL("https://x/other"), session)).toBeNull(); });
  it("POST 405", async () => { const r = await handleWeatherRoute(req("POST"), url(), session, { fetchWeather: good }); expect(r!.status).toBe(405); });
  it("no city 400", async () => { const r = await handleWeatherRoute(req("GET", ""), url(""), session, { fetchWeather: good }); expect(r!.status).toBe(400); });
  it("absent source 503 honest", async () => { const r = await handleWeatherRoute(req(), url(), session); expect(r!.status).toBe(503); expect((await r!.json() as any).tempC).toBeNull(); });
  it("good reading 200 with source", async () => { const r = await handleWeatherRoute(req(), url(), session, { fetchWeather: good, nowMs: () => Date.parse("2026-12-27T14:30:00Z") }); expect(r!.status).toBe(200); const d = await r!.json() as any; expect(d.tempC).toBe(3.5); expect(d.source).toBe("MET Norway"); });
  it("stale reading 503 honest", async () => { const r = await handleWeatherRoute(req(), url(), session, { fetchWeather: good, nowMs: () => Date.parse("2026-12-27T17:00:01Z") }); expect(r!.status).toBe(503); expect((await r!.json() as any).tempC).toBeNull(); });
  it("future reading 503 honest", async () => { const r = await handleWeatherRoute(req(), url(), session, { fetchWeather: good, nowMs: () => Date.parse("2026-12-27T12:59:59Z") }); expect(r!.status).toBe(503); });
  it("unparseable observedAt 503 honest", async () => { const r = await handleWeatherRoute(req(), url(), session, { fetchWeather: async () => ({ tempC: 3.5, source: "x", observedAt: "t" }) }); expect(r!.status).toBe(503); });
  it("fault 503", async () => { const r = await handleWeatherRoute(req(), url(), session, { fetchWeather: async () => { throw new Error("x"); } }); expect(r!.status).toBe(503); });
  it("bad temp 503", async () => { const r = await handleWeatherRoute(req(), url(), session, { fetchWeather: async () => ({ tempC: 999, source: "x", observedAt: "t" }) }); expect(r!.status).toBe(503); });
  it("limiter 429", async () => { const r = await handleWeatherRoute(req(), url(), session, { fetchWeather: good, limiter: { check: () => false } }); expect(r!.status).toBe(429); });
  it("polluted source/attribution shape 503 honest", async () => {
    const nowMs = () => Date.parse("2026-12-27T14:30:00Z");
    const base = { tempC: 3.5, source: "MET Norway", observedAt: "2026-12-27T14:00:00Z" };
    for (const bad of [
      { ...base, source: { toJSON: () => "x" } },
      { ...base, source: "s".repeat(129) },
      { ...base, source: "   " },
      { ...base, attribution: { toJSON: () => "CC" } },
      { ...base, attribution: "a".repeat(257) },
      { ...base, observedAt: 1798401600000 },
      { ...base, observedAt: "2026-12-27T14:00:00Z" + " ".repeat(50) },
    ]) {
      const r = await handleWeatherRoute(req(), url(), session, { fetchWeather: async () => bad as any, nowMs });
      expect(r!.status).toBe(503);
      expect((await r!.json() as any).tempC).toBeNull();
    }
    // Getter that answers good once, junk after: snapshot must win.
    let reads = 0;
    const flip = { ...base, get source() { return ++reads === 1 ? "MET Norway" : { evil: 1 }; } };
    const r = await handleWeatherRoute(req(), url(), session, { fetchWeather: async () => flip as any, nowMs });
    expect(r!.status).toBe(200);
    expect((await r!.json() as any).source).toBe("MET Norway");
  });
  it("lone surrogate source/attribution 503, whole pair passes", async () => {
    const nowMs = () => Date.parse("2026-12-27T14:30:00Z");
    const base = { tempC: 3.5, source: "MET Norway", observedAt: "2026-12-27T14:00:00Z" };
    for (const bad of [
      { ...base, source: "MET\ud800Norway" },
      { ...base, source: "\udc00MET" },
      { ...base, attribution: "CC\udfffBY" },
    ]) {
      const r = await handleWeatherRoute(req(), url(), session, { fetchWeather: async () => bad as any, nowMs });
      expect(r!.status).toBe(503);
      expect((await r!.json() as any).tempC).toBeNull();
    }
    const ok = await handleWeatherRoute(req(), url(), session, { fetchWeather: async () => ({ ...base, source: "MET \u{1F600}" }) as any, nowMs });
    expect(ok!.status).toBe(200);
  });
});
import { createWeatherLimiter } from "../../src/lib/weather-route-core";
describe("weather limiter bound", () => {
  it("caps distinct keys, keeps current", () => {
    let now = 1_000_000;
    const lim = createWeatherLimiter(3, () => now);
    for (const k of ["a","b","c","d","e"]) expect(lim.check(k)).toBe(true);
    expect(lim.size).toBeLessThanOrEqual(3);
    expect(lim.check("e")).toBe(true);
  });
  it("still limits 60/min per key", () => {
    const lim = createWeatherLimiter(10, () => 2_000_000);
    for (let i=0;i<60;i++) expect(lim.check("u")).toBe(true);
    expect(lim.check("u")).toBe(false);
  });
});
