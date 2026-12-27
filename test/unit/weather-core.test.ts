import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  fetchWeather,
  parseWeatherArgs,
  parseWeatherResponse,
  weatherUrl,
} from "../../src/lib/weather-core";

const NOW = Date.parse("2026-12-23T03:00:00Z");
const GOOD = {
  utc_offset_seconds: 28800,
  current: { time: "2026-12-23T11:00", temperature_2m: 18.6, weather_code: 1 },
};

describe("weather-core (Open-Meteo face)", () => {
  it("coords validated and rounded to ~1km", () => {
    expect(parseWeatherArgs(31.230416, 121.473701)).toEqual({ lat: 31.23, lon: 121.47 });
    expect(parseWeatherArgs(91, 0)).toBeNull();
    expect(parseWeatherArgs("31", 121)).toBeNull();
    expect(parseWeatherArgs(NaN, 0)).toBeNull();
  });

  it("url is fixed-host open-meteo, coords only", () => {
    const u = new URL(weatherUrl(31.23, 121.47));
    expect(u.host).toBe("api.open-meteo.com");
    expect(u.searchParams.get("current")).toBe("temperature_2m,weather_code");
  });

  it("complete fresh response parses with provenance, zh condition", () => {
    expect(parseWeatherResponse(GOOD, "zh", NOW)).toEqual({
      available: true,
      temp_c: 18.6,
      condition: "晴间多云",
      source: "open-meteo",
      freshness: "2026-12-23T03:00:00.000Z",
      price: null,
    });
    expect(parseWeatherResponse(GOOD, "en", NOW)).toMatchObject({ condition: "Mainly clear" });
  });

  it("stale, unknown code, garbage all fail closed", () => {
    const stale = { ...GOOD, current: { ...GOOD.current, time: "2026-12-23T06:00" } };
    expect(parseWeatherResponse(stale, "zh", NOW)).toMatchObject({ available: false, reason: "stale" });
    const badCode = { ...GOOD, current: { ...GOOD.current, weather_code: 42 } };
    expect(parseWeatherResponse(badCode, "zh", NOW)).toMatchObject({ available: false });
    expect(parseWeatherResponse(null, "zh", NOW)).toMatchObject({ available: false });
    expect(parseWeatherResponse({ current: { time: "x" } }, "zh", NOW)).toMatchObject({ available: false });
  });

  it("fetchWeather: bad coords zero requests, source error fail-closed", async () => {
    let calls = 0;
    const spy = (async () => { calls++; return new Response("{}", { status: 500 }); }) as typeof fetch;
    expect(await fetchWeather(999, 0, "zh", spy, NOW)).toMatchObject({ available: false, reason: "bad_coords" });
    expect(calls).toBe(0);
    expect(await fetchWeather(31.23, 121.47, "zh", spy, NOW)).toMatchObject({ available: false, reason: "source_500" });
    const ok = (async () => new Response(JSON.stringify(GOOD), { status: 200 })) as typeof fetch;
    expect(await fetchWeather(31.23, 121.47, "zh", ok, NOW)).toMatchObject({ available: true, temp_c: 18.6 });
  });

  it("whitelist + backend + frontend wiring present", () => {
    expect(readFileSync("src/lib/cockpit-ui-api-core.ts", "utf8")).toContain('"health": ["check", "weather", "get_sound_pref", "set_sound_pref", "get_language_pref", "set_language_pref", "clear_language_pref", "audit_log"]');
    expect(readFileSync("src/lib/cockpit-ui-backends.ts", "utf8")).toContain("fetchWeather(args[0], args[1], args[2])");
    const js = readFileSync("public/js/cockpit-header.js", "utf8");
    expect(js).toContain("refreshWeather");
    expect(js).toContain("/cockpit/api/weather?city=");
    expect(js).toContain("navigator.geolocation.getCurrentPosition");
  });
});
