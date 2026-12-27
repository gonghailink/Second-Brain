import { describe, expect, it } from "vitest";
import {
  createMetWeatherOrgan,
  createOpenMeteoWeatherOrgan,
  createFallbackWeatherOrgan,
  WEATHER_CACHE_MAX_ENTRIES,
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
  it("caches per city and dedups inflight, errors not cached", async () => {
    let calls = 0;
    let nowMs = NOW;
    const counting = (async () => {
      calls++;
      return openMeteoFetch(9)();
    }) as typeof fetch;
    const organ = createOpenMeteoWeatherOrgan({ fetchFn: counting, nowMs: () => nowMs });
    const [a, b] = await Promise.all([organ.fetchWeather("shanghai"), organ.fetchWeather("Shanghai ")]);
    expect(a.tempC).toBe(9);
    expect(b.tempC).toBe(9);
    expect(calls).toBe(1);
    await organ.fetchWeather("shanghai");
    expect(calls).toBe(1);
    nowMs += 10 * 60_000 + 1;
    await organ.fetchWeather("shanghai");
    expect(calls).toBe(2);
    let failCalls = 0;
    const flaky = (async () => {
      failCalls++;
      return failCalls === 1
        ? new Response("no", { status: 503 })
        : openMeteoFetch(7)();
    }) as typeof fetch;
    const organ2 = createOpenMeteoWeatherOrgan({ fetchFn: flaky, nowMs: () => NOW });
    await expect(organ2.fetchWeather("beijing")).rejects.toThrow("open_meteo_source_503");
    expect((await organ2.fetchWeather("beijing")).tempC).toBe(7);
    expect(failCalls).toBe(2);
  });
  it("cache is bounded: oldest coordinate evicted past the cap, newest retained", async () => {
    let calls = 0;
    const counting = (async () => {
      calls++;
      return openMeteoFetch(9)();
    }) as typeof fetch;
    const organ = createOpenMeteoWeatherOrgan({ fetchFn: counting, nowMs: () => NOW });
    const coord = (i: number) => `${(i / 100).toFixed(4)},0.0000`;
    for (let i = 0; i <= WEATHER_CACHE_MAX_ENTRIES; i++) {
      await organ.fetchWeather(coord(i));
    }
    expect(calls).toBe(WEATHER_CACHE_MAX_ENTRIES + 1);
    await organ.fetchWeather(coord(WEATHER_CACHE_MAX_ENTRIES));
    expect(calls).toBe(WEATHER_CACHE_MAX_ENTRIES + 1);
    await organ.fetchWeather(coord(0));
    expect(calls).toBe(WEATHER_CACHE_MAX_ENTRIES + 2);
  });
  it("MET far-future Expires is clamped: stale cache cannot lock the top bar", async () => {
    let calls = 0;
    let nowMs = NOW;
    const met = (async () => {
      calls++;
      return new Response(
        JSON.stringify({ properties: { timeseries: [{ time: "2026-12-27T16:00:00Z", data: { instant: { details: { air_temperature: 4 } } } }] } }),
        { status: 200, headers: { expires: new Date(NOW + 24 * 3600_000).toUTCString() } },
      );
    }) as typeof fetch;
    const organ = createMetWeatherOrgan({ userAgent: "nexus-test/1.0 contact@example.com", fetchFn: met, nowMs: () => nowMs });
    await organ.fetchWeather("oslo");
    await organ.fetchWeather("oslo");
    expect(calls).toBe(1);
    nowMs += 60 * 60_000 + 1;
    await organ.fetchWeather("oslo");
    expect(calls).toBe(2);
  });
  it("MET past Expires is clamped: upstream is not hammered per request", async () => {
    let calls = 0;
    const met = (async () => {
      calls++;
      return new Response(
        JSON.stringify({ properties: { timeseries: [{ time: "2026-12-27T16:00:00Z", data: { instant: { details: { air_temperature: 4 } } } }] } }),
        { status: 200, headers: { expires: new Date(NOW - 3600_000).toUTCString() } },
      );
    }) as typeof fetch;
    const organ = createMetWeatherOrgan({ userAgent: "nexus-test/1.0 contact@example.com", fetchFn: met, nowMs: () => NOW });
    await organ.fetchWeather("oslo");
    await organ.fetchWeather("oslo");
    expect(calls).toBe(1);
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
