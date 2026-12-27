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

// Per-user buckets in a long-lived isolate: cap distinct keys so
// unbounded userIds cannot grow memory forever. On overflow drop
// expired buckets first, then oldest-inserted.
export const WEATHER_LIMITER_MAX_KEYS = 1024;

export function createWeatherLimiter(maxKeys: number = WEATHER_LIMITER_MAX_KEYS, nowMs: () => number = Date.now) {
  const buckets = new Map<string, number[]>();
  return {
    get size() { return buckets.size; },
    check(key: string): boolean {
      const now = nowMs();
      const hits = (buckets.get(key) ?? []).filter((t) => now - t < 60_000);
      if (hits.length >= 60) { buckets.set(key, hits); return false; }
      hits.push(now);
      buckets.delete(key);
      buckets.set(key, hits);
      if (buckets.size > maxKeys) {
        for (const [k, v] of buckets) {
          if (k !== key && v.every((t) => now - t >= 60_000)) buckets.delete(k);
        }
        while (buckets.size > maxKeys) {
          const oldest = buckets.keys().next().value;
          if (oldest === undefined || oldest === key) break;
          buckets.delete(oldest);
        }
      }
      return true;
    },
  };
}

const defaultLimiter = createWeatherLimiter();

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
    // Snapshot each field once and shape-check before it reaches the
    // cockpit face: the freshness/temp checks alone let a polluted
    // organ put an object/toJSON/oversized source or attribution
    // straight on the wire (groups/organs read faces already rebuild
    // bounded strings; this face was the remaining leak), and a
    // getter returning a good value first, junk second, must not
    // split the check from the emitted body.
    const tempC = r?.tempC;
    const source = r?.source;
    const observedAt = r?.observedAt;
    const attribution = r?.attribution;
    const observedMs =
      typeof observedAt === "string" && observedAt.length <= 64
        ? Date.parse(observedAt)
        : NaN;
    const ageMs = (deps.nowMs ?? Date.now)() - observedMs;
    if (
      typeof tempC !== "number" || !Number.isFinite(tempC) ||
      tempC < -90 || tempC > 60 ||
      typeof source !== "string" || source.trim().length === 0 ||
      source.length > 128 ||
      (attribution !== undefined && attribution !== null &&
        (typeof attribution !== "string" || attribution.length > 256)) ||
      !Number.isFinite(observedMs) ||
      ageMs > WEATHER_MAX_AGE_MS || ageMs < -WEATHER_MAX_FUTURE_MS
    ) {
      return json(503, { ok: false, error: "weather_backend_unavailable", tempC: null });
    }
    return json(200, { ok: true, city, tempC, temp_c: tempC, source, observed_at: observedAt, attribution: attribution ?? null });
  } catch {
    return json(503, { ok: false, error: "weather_backend_unavailable", tempC: null });
  }
}
