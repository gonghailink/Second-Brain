// Cockpit weather data-source core (驾驶舱图纸: 日期/天气顶部居中).
// Source: Open-Meteo current weather (free, no key, fixed host — the
// caller supplies only coordinates, never a URL, so no SSRF surface).
// Pure logic: coordinate validation, URL build, response parse with
// provenance. A reading counts only complete + fresh; anything else is
// available:false with a reason, never a fabricated temperature.
export const WEATHER_SOURCE = "open-meteo";
export const WEATHER_MAX_AGE_MS = 2 * 60 * 60 * 1000;

export type WeatherReading =
  | {
      available: true;
      temp_c: number;
      condition: string;
      source: string;
      freshness: string;
      price: null;
    }
  | { available: false; reason: string; source: string; price: null };

const WMO: Record<number, [string, string]> = {
  0: ["晴", "Clear"],
  1: ["晴间多云", "Mainly clear"],
  2: ["多云", "Partly cloudy"],
  3: ["阴", "Overcast"],
  45: ["雾", "Fog"],
  48: ["雾凇", "Rime fog"],
  51: ["毛毛雨", "Light drizzle"],
  53: ["毛毛雨", "Drizzle"],
  55: ["毛毛雨", "Dense drizzle"],
  56: ["冻毛毛雨", "Freezing drizzle"],
  57: ["冻毛毛雨", "Freezing drizzle"],
  61: ["小雨", "Light rain"],
  63: ["雨", "Rain"],
  65: ["大雨", "Heavy rain"],
  66: ["冻雨", "Freezing rain"],
  67: ["冻雨", "Freezing rain"],
  71: ["小雪", "Light snow"],
  73: ["雪", "Snow"],
  75: ["大雪", "Heavy snow"],
  77: ["雪粒", "Snow grains"],
  80: ["阵雨", "Light showers"],
  81: ["阵雨", "Showers"],
  82: ["暴雨", "Violent showers"],
  85: ["阵雪", "Snow showers"],
  86: ["阵雪", "Snow showers"],
  95: ["雷雨", "Thunderstorm"],
  96: ["雷雨伴冰雹", "Thunderstorm with hail"],
  99: ["雷雨伴冰雹", "Thunderstorm with hail"],
};

export function parseWeatherArgs(
  lat: unknown,
  lon: unknown,
): { lat: number; lon: number } | null {
  if (typeof lat !== "number" || typeof lon !== "number") return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  // Round to ~1km: weather needs no precise location, and the precise
  // coordinate never leaves the mother.
  return {
    lat: Math.round(lat * 100) / 100,
    lon: Math.round(lon * 100) / 100,
  };
}

export function weatherUrl(lat: number, lon: number): string {
  const u = new URL("https://api.open-meteo.com/v1/forecast");
  u.searchParams.set("latitude", String(lat));
  u.searchParams.set("longitude", String(lon));
  u.searchParams.set("current", "temperature_2m,weather_code");
  u.searchParams.set("timezone", "auto");
  return u.toString();
}

export function parseWeatherResponse(
  body: unknown,
  locale: unknown,
  nowMs: number = Date.now(),
): WeatherReading {
  const fail = (reason: string): WeatherReading => ({
    available: false,
    reason,
    source: WEATHER_SOURCE,
    price: null,
  });
  if (!body || typeof body !== "object") return fail("bad_response");
  const b = body as Record<string, unknown>;
  const cur = b.current as Record<string, unknown> | undefined;
  if (!cur || typeof cur !== "object") return fail("bad_response");
  const temp = cur.temperature_2m;
  const code = cur.weather_code;
  const time = cur.time;
  const offset = b.utc_offset_seconds;
  if (typeof temp !== "number" || !Number.isFinite(temp)) return fail("bad_response");
  if (temp < -90 || temp > 60) return fail("bad_response");
  if (typeof code !== "number" || !(code in WMO)) return fail("unknown_condition");
  if (typeof time !== "string" || typeof offset !== "number") return fail("bad_response");
  // current.time is local wall time at the location; utc_offset_seconds
  // converts it to an instant for the freshness check.
  const wall = Date.parse(time.endsWith("Z") ? time : time + "Z");
  if (!Number.isFinite(wall)) return fail("bad_response");
  const instant = wall - offset * 1000;
  if (nowMs - instant > WEATHER_MAX_AGE_MS || instant - nowMs > WEATHER_MAX_AGE_MS) {
    return fail("stale");
  }
  const pair = WMO[code];
  return {
    available: true,
    temp_c: temp,
    condition: locale === "zh" ? pair[0] : pair[1],
    source: WEATHER_SOURCE,
    freshness: new Date(instant).toISOString(),
    price: null,
  };
}

export async function fetchWeather(
  lat: unknown,
  lon: unknown,
  locale: unknown,
  fetchFn: typeof fetch = fetch,
  nowMs: number = Date.now(),
): Promise<WeatherReading> {
  const coords = parseWeatherArgs(lat, lon);
  if (!coords) {
    return { available: false, reason: "bad_coords", source: WEATHER_SOURCE, price: null };
  }
  try {
    const res = await fetchFn(weatherUrl(coords.lat, coords.lon), {
      signal: AbortSignal.timeout(5000),
      headers: { accept: "application/json" },
    });
    if (!res.ok) {
      return { available: false, reason: `source_${res.status}`, source: WEATHER_SOURCE, price: null };
    }
    return parseWeatherResponse(await res.json(), locale, nowMs);
  } catch {
    return { available: false, reason: "source_unreachable", source: WEATHER_SOURCE, price: null };
  }
}
