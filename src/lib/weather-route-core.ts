// Weather organ route (cockpit skeleton).
// Jarvis loadWeather reads same-origin GET /cockpit/api/weather?city=
// (was /api/weather with no backend). Source is injected (gw weather
// organ: MET Norway primary, NWS auxiliary, cache + attribution);
// absent source / fault is 503 fail-closed, frontend keeps honest
// --° placeholder. Never fabricate a temperature.
import type { CockpitSession } from "./cockpit-gate-core";

export const WEATHER_PATH = "/cockpit/api/weather";

export interface WeatherReading {
  tempC: number;
  source: string;
  observedAt: string;
  attribution?: string;
}

export interface WeatherRouteDeps {
  fetchWeather?: (city: string) => Promise<WeatherReading>;
  limiter?: { check(key: string): boolean };
  nowMs?: () => number;
}

// A reading is only "current weather" while it is fresh: older than
// this (or implausibly future-dated / unparseable) the route answers
// 503 honest placeholder instead of dressing stale data as live.
export const WEATHER_MAX_AGE_MS = 3 * 60 * 60_000;
export const WEATHER_MAX_FUTURE_MS = 60 * 60_000;

const buckets = new Map<string, number[]>();
const defaultLimiter = {
  check(key: string): boolean {
    const now = Date.now();
    const hits = (buckets.get(key) ?? []).filter((t) => now - t < 60_000);
    if (hits.length >= 60) return false;
    hits.push(now);
    buckets.set(key, hits);
    return true;
  },
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "private, no-store" },
  });
}

export async function handleWeatherRoute(
  request: Request,
  url: URL,
  session: CockpitSession,
  deps: WeatherRouteDeps = {},
): Promise<Response | null> {
  if (url.pathname.toLowerCase() !== WEATHER_PATH) return null;
  if (request.method !== "GET") return json(405, { ok: false, error: "method_not_allowed" });
  if (!(deps.limiter ?? defaultLimiter).check(session.userId)) {
    return json(429, { ok: false, error: "rate_limited" });
  }
  const city = (url.searchParams.get("city") ?? "").trim();
  if (!city || city.length > 80) return json(400, { ok: false, error: "city_required" });
  if (!deps.fetchWeather) {
    return json(503, { ok: false, error: "weather_backend_unavailable", tempC: null });
  }
  try {
    const r = await deps.fetchWeather(city);
    const observedMs = r?.observedAt ? Date.parse(r.observedAt) : NaN;
    const ageMs = (deps.nowMs ?? Date.now)() - observedMs;
    if (!r || typeof r.tempC !== "number" || !Number.isFinite(r.tempC) || r.tempC < -90 || r.tempC > 60 || !r.source || !Number.isFinite(observedMs) || ageMs > WEATHER_MAX_AGE_MS || ageMs < -WEATHER_MAX_FUTURE_MS) {
      return json(503, { ok: false, error: "weather_backend_unavailable", tempC: null });
    }
    return json(200, { ok: true, city, tempC: r.tempC, temp_c: r.tempC, source: r.source, observed_at: r.observedAt, attribution: r.attribution ?? null });
  } catch {
    return json(503, { ok: false, error: "weather_backend_unavailable", tempC: null });
  }
}
