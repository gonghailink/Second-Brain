import { describe, expect, it } from "vitest";
import { createMetWeatherOrgan, resolveCityCoords } from "../../src/lib/weather-organ-core";
import { handleWeatherRoute } from "../../src/lib/weather-route-core";

const UA = "NexusPrimeCockpit/1.0 (+https://example.invalid/contact)";
const body = {
  properties: {
    timeseries: [
      { time: "2026-12-27T14:00:00Z", data: { instant: { details: { air_temperature: 3.5 } } } },
    ],
  },
};
function metResponse(expires: string, status = 200) {
  return new Response(status === 304 ? null : JSON.stringify(body), {
    status,
    headers: { expires, "last-modified": "Sun, 27 Dec 2026 13:00:00 GMT" },
  });
}

describe("weather organ (MET, mock only, no first fetch)", () => {
  it("preset + cached coords resolve, unknown city null", () => {
    expect(resolveCityCoords("Oslo")).toEqual([59.9139, 10.7522]);
    expect(resolveCityCoords("59.91391,10.75221")).toEqual([59.9139, 10.7522]);
    expect(resolveCityCoords("Atlantis")).toBeNull();
    expect(resolveCityCoords("999,0")).toBeNull();
  });
  it("no user-agent configured rejects (503 upstream, no fake UA)", async () => {
    const organ = createMetWeatherOrgan({ fetchFn: async () => metResponse("x") });
    await expect(organ.fetchWeather("Oslo")).rejects.toThrow("user_agent");
  });
  it("unknown city rejects without fetching", async () => {
    let calls = 0;
    const organ = createMetWeatherOrgan({ userAgent: UA, fetchFn: async () => { calls++; return metResponse("x"); } });
    await expect(organ.fetchWeather("Atlantis")).rejects.toThrow("city_unknown");
    expect(calls).toBe(0);
  });
  it("mock MET reading with UA header, 4-decimal coords, attribution", async () => {
    let seenUrl = ""; let seenUa = "";
    const organ = createMetWeatherOrgan({
      userAgent: UA,
      nowMs: () => Date.parse("2026-12-27T14:05:00Z"),
      fetchFn: async (input: any, init: any) => {
        seenUrl = String(input); seenUa = init.headers["user-agent"];
        return metResponse("Sun, 27 Dec 2026 15:00:00 GMT");
      },
    });
    const r = await organ.fetchWeather("Oslo");
    expect(r.tempC).toBe(3.5);
    expect(r.source).toBe("MET Norway");
    expect(r.attribution).toContain("CC BY 4.0");
    expect(seenUa).toBe(UA);
    expect(seenUrl).toContain("api.met.no/weatherapi/locationforecast/2.0/compact");
    expect(seenUrl).toContain("lat=59.9139");
    expect(seenUrl).toContain("lon=10.7522");
  });
  it("unexpired cache: second read zero outer fetch", async () => {
    let calls = 0;
    const organ = createMetWeatherOrgan({
      userAgent: UA,
      nowMs: () => Date.parse("2026-12-27T14:05:00Z"),
      fetchFn: async () => { calls++; return metResponse("Sun, 27 Dec 2026 15:00:00 GMT"); },
    });
    await organ.fetchWeather("Oslo");
    await organ.fetchWeather("oslo");
    expect(calls).toBe(1);
  });
  it("expired cache revalidates If-Modified-Since, 304 reuses reading", async () => {
    let calls = 0; let ims = "";
    let now = Date.parse("2026-12-27T14:05:00Z");
    const organ = createMetWeatherOrgan({
      userAgent: UA,
      nowMs: () => now,
      fetchFn: async (_i: any, init: any) => {
        calls++; ims = init.headers["if-modified-since"] ?? "";
        return calls === 1
          ? metResponse("Sun, 27 Dec 2026 14:30:00 GMT")
          : metResponse("Sun, 27 Dec 2026 16:00:00 GMT", 304);
      },
    });
    await organ.fetchWeather("Oslo");
    now = Date.parse("2026-12-27T14:40:00Z");
    const r = await organ.fetchWeather("Oslo");
    expect(calls).toBe(2);
    expect(ims).toContain("13:00:00");
    expect(r.tempC).toBe(3.5);
  });
  it("bad payload and source fault reject (no fabricated temp)", async () => {
    const bad = createMetWeatherOrgan({ userAgent: UA, fetchFn: async () => new Response("{}", { status: 200 }) });
    await expect(bad.fetchWeather("Oslo")).rejects.toThrow("bad_response");
    const down = createMetWeatherOrgan({ userAgent: UA, fetchFn: async () => new Response("", { status: 503 }) });
    await expect(down.fetchWeather("Oslo")).rejects.toThrow("met_503");
  });
  it("route returns temp_c alias the Jarvis face reads", async () => {
    const organ = createMetWeatherOrgan({
      userAgent: UA,
      nowMs: () => Date.parse("2026-12-27T14:05:00Z"),
      fetchFn: async () => metResponse("Sun, 27 Dec 2026 15:00:00 GMT"),
    });
    const session = { userId: "u1", role: "member" as const, exp: 9999999999 };
    const r = await handleWeatherRoute(
      new Request("https://x/cockpit/api/weather?city=Oslo"),
      new URL("https://x/cockpit/api/weather?city=Oslo"),
      session,
      { fetchWeather: organ.fetchWeather, nowMs: () => Date.parse("2026-12-27T14:05:00Z") },
    );
    expect(r!.status).toBe(200);
    const d = await r!.json() as any;
    expect(d.temp_c).toBe(3.5);
    expect(d.source).toBe("MET Norway");
    expect(d.attribution).toContain("CC BY 4.0");
  });
});
