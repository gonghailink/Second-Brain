import { describe, expect, it } from "vitest";
import {
  createMetWeatherOrgan,
  createOpenMeteoWeatherOrgan,
  createFallbackWeatherOrgan,
} from "./weather-organ-core";

const NOW = Date.parse("2026-12-27T16:00:00Z");
function openMeteoFetch(temp = 8.5) {
  return (async () =>
    new Response(
      JSON.stringify({
        utc_offset_seconds: 28800,
        current: { time: "2026-12-28T00:00", temperature_2m: temp, weather_code: 1 },
      }),
      { status: 200, headers: { "content-type": "application/json" } },
    )) as typeof fetch;
}

describe("cockpit weather fallback organ", () => {
  it("MET without UA throws, fallback serves real Open-Meteo reading", async () => {
    const organ = createFallbackWeatherOrgan(
      createMetWeatherOrgan({ userAgent: "" }),
      createOpenMeteoWeatherOrgan({ fetchFn: openMeteoFetch(), nowMs: () => NOW }),
    );
    const r = await organ.fetchWeather("shanghai");
    expect(r.tempC).toBe(8.5);
    expect(r.source).toBe("open-meteo");
    expect(r.attribution).toContain("Open-Meteo");
  });
  it("unknown city stays fail-closed, no fabricated temp", async () => {
    const organ = createOpenMeteoWeatherOrgan({ fetchFn: openMeteoFetch(), nowMs: () => NOW });
    await expect(organ.fetchWeather("nowhere-city")).rejects.toThrow("weather_city_unknown");
  });
  it("source fault throws so route answers 503 honest", async () => {
    const bad = (async () => new Response("no", { status: 503 })) as typeof fetch;
    const organ = createOpenMeteoWeatherOrgan({ fetchFn: bad, nowMs: () => NOW });
    await expect(organ.fetchWeather("beijing")).rejects.toThrow("open_meteo_source_503");
  });
  it("primary success is used, fallback untouched", async () => {
    let fallbackHit = false;
    const organ = createFallbackWeatherOrgan(
      { fetchWeather: async () => ({ tempC: 3, source: "MET Norway", observedAt: "2026-12-27T16:00:00Z" }) },
      { fetchWeather: async () => { fallbackHit = true; throw new Error("x"); } },
    );
    expect((await organ.fetchWeather("oslo")).tempC).toBe(3);
    expect(fallbackHit).toBe(false);
  });
});
