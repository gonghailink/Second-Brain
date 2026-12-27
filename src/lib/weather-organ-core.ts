// Weather organ (gw bus): MET Norway Locationforecast 2.0 primary.
// Free incl. commercial use, CC BY 4.0, no key. Discipline from the
// official docs: real User-Agent (app+version+contact) required,
// coordinates at most 4 decimals, honour Expires/Last-Modified cache.
// No User-Agent configured -> throw (route answers 503, frontend keeps
// honest --°); never fabricate a temperature, never fake the UA.
// City -> coordinates: preset table or cached "lat,lon" from user
// settings; no per-request geocoding (Nominatim public limit 1/s).
import type { WeatherReading } from "./weather-route-core";
import { fetchWeather as fetchOpenMeteo } from "./weather-core";

export const MET_SOURCE = "MET Norway";
export const MET_ATTRIBUTION = "Weather data: MET Norway (CC BY 4.0)";

const PRESET_CITIES: Record<string, [number, number]> = {
  oslo: [59.9139, 10.7522],
  london: [51.5074, -0.1278],
  paris: [48.8566, 2.3522],
  berlin: [52.52, 13.405],
  "new york": [40.7128, -74.006],
  toronto: [43.6532, -79.3832],
  tokyo: [35.6762, 139.6503],
  beijing: [39.9042, 116.4074],
  shanghai: [31.2304, 121.4737],
  sydney: [-33.8688, 151.2093],
};

export function resolveCityCoords(city: string): [number, number] | null {
  const key = city.trim().toLowerCase();
  if (PRESET_CITIES[key]) return PRESET_CITIES[key];
  const m = key.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lon = Number(m[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
  return [Math.round(lat * 10000) / 10000, Math.round(lon * 10000) / 10000];
}

export function metUrl(lat: number, lon: number): string {
  const u = new URL("https://api.met.no/weatherapi/locationforecast/2.0/compact");
  u.searchParams.set("lat", lat.toFixed(4));
  u.searchParams.set("lon", lon.toFixed(4));
  return u.toString();
}

export function parseMetResponse(body: unknown): WeatherReading {
  const b = body as any;
  const first = b?.properties?.timeseries?.[0];
  const temp = first?.data?.instant?.details?.air_temperature;
  const time = first?.time;
  if (typeof temp !== "number" || !Number.isFinite(temp) || temp < -90 || temp > 60) {
    throw new Error("met_bad_response");
  }
  if (typeof time !== "string" || !Number.isFinite(Date.parse(time))) {
    throw new Error("met_bad_response");
  }
  return { tempC: temp, source: MET_SOURCE, observedAt: time, attribution: MET_ATTRIBUTION };
}

interface CacheEntry {
  reading: WeatherReading;
  expiresMs: number;
  lastModified: string | null;
}

// Geolocation sends arbitrary "lat,lon" (4dp), so distinct cache keys
// are unbounded: without a cap a long-lived isolate accumulates one
// entry per coordinate ever seen. Cap both organs' caches; on insert
// drop expired entries first, then oldest-inserted (Map order).
export const WEATHER_CACHE_MAX_ENTRIES = 128;

export function setBoundedCacheEntry<V extends { expiresMs: number }>(
  cache: Map<string, V>,
  key: string,
  value: V,
  nowMs: number,
  maxEntries: number = WEATHER_CACHE_MAX_ENTRIES,
): void {
  cache.delete(key);
  for (const [k, v] of cache) {
    if (nowMs >= v.expiresMs) cache.delete(k);
  }
  while (cache.size >= maxEntries) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
  cache.set(key, value);
}

// MET Expires is upstream-controlled: a far-future value would lock a
// stale reading in cache (route freshness gate then 503s forever and
// the top bar never recovers), a past value would hammer upstream on
// every request. Clamp the cache TTL to [1min, 60min]; missing or
// unparseable Expires keeps the 30min default.
export const MET_CACHE_MIN_MS = 60_000;
export const MET_CACHE_MAX_MS = 60 * 60_000;
export const MET_CACHE_DEFAULT_MS = 30 * 60_000;

export function metCacheExpiryMs(expiresHeader: string | null, nowMs: number): number {
  const exp = Date.parse(expiresHeader ?? "");
  if (!Number.isFinite(exp)) return nowMs + MET_CACHE_DEFAULT_MS;
  return Math.min(Math.max(exp, nowMs + MET_CACHE_MIN_MS), nowMs + MET_CACHE_MAX_MS);
}

export interface WeatherOrganDeps {
  userAgent?: string;
  fetchFn?: typeof fetch;
  nowMs?: () => number;
}

export function createMetWeatherOrgan(deps: WeatherOrganDeps = {}) {
  const cache = new Map<string, CacheEntry>();
  const inflight = new Map<string, Promise<WeatherReading>>();
  const fetchFn = deps.fetchFn ?? fetch;
  const now = deps.nowMs ?? Date.now;

  async function fetchWeather(city: string): Promise<WeatherReading> {
    const ua = (deps.userAgent ?? "").trim();
    if (!ua) throw new Error("weather_user_agent_unconfigured");
    const coords = resolveCityCoords(city);
    if (!coords) throw new Error("weather_city_unknown");
    const key = coords.map((n) => n.toFixed(4)).join(",");
    const hit = cache.get(key);
    if (hit && now() < hit.expiresMs) return hit.reading;
    const pending = inflight.get(key);
    if (pending) return pending;
    const job = (async (): Promise<WeatherReading> => {
      const headers: Record<string, string> = { "user-agent": ua, accept: "application/json" };
      if (hit?.lastModified) headers["if-modified-since"] = hit.lastModified;
      const res = await fetchFn(metUrl(coords[0], coords[1]), {
        headers,
        signal: AbortSignal.timeout(5000),
      });
      if (res.status === 304 && hit) {
        hit.expiresMs = metCacheExpiryMs(res.headers.get("expires"), now());
        return hit.reading;
      }
      if (!res.ok) throw new Error(`met_${res.status}`);
      const reading = parseMetResponse(await res.json());
      setBoundedCacheEntry(cache, key, {
        reading,
        expiresMs: metCacheExpiryMs(res.headers.get("expires"), now()),
        lastModified: res.headers.get("last-modified"),
      }, now());
      return reading;
    })();
    inflight.set(key, job);
    try {
      return await job;
    } finally {
      inflight.delete(key);
    }
  }
  return { fetchWeather };
}

// Open-Meteo fallback organ (no key, no UA requirement): used when
// WEATHER_USER_AGENT is unconfigured or MET faults, so the cockpit
// top bar shows a real temperature instead of a permanent --°.
// Still fail-closed: unknown city / stale / source fault throws,
// route answers 503 honest placeholder. Never fabricate.

export const OPEN_METEO_ATTRIBUTION = "Weather data: Open-Meteo (CC BY 4.0)";

export const OPEN_METEO_CACHE_MS = 10 * 60_000;

export function createOpenMeteoWeatherOrgan(deps: WeatherOrganDeps = {}) {
  const fetchFn = deps.fetchFn ?? fetch;
  const now = deps.nowMs ?? Date.now;
  // Same discipline as the MET organ: cache + inflight dedup so many
  // cockpit users in one city do not hammer the free upstream on
  // every top-bar refresh. Errors are never cached.
  const cache = new Map<string, { reading: WeatherReading; expiresMs: number }>();
  const inflight = new Map<string, Promise<WeatherReading>>();
  async function fetchWeather(city: string): Promise<WeatherReading> {
    const coords = resolveCityCoords(city);
    if (!coords) throw new Error("weather_city_unknown");
    const key = coords.map((n) => n.toFixed(4)).join(",");
    const hit = cache.get(key);
    if (hit && now() < hit.expiresMs) return hit.reading;
    const pending = inflight.get(key);
    if (pending) return pending;
    const job = (async (): Promise<WeatherReading> => {
      const r = await fetchOpenMeteo(coords[0], coords[1], "en", fetchFn, now());
      if (!r.available) throw new Error(`open_meteo_${r.reason}`);
      const reading: WeatherReading = {
        tempC: r.temp_c,
        source: r.source,
        observedAt: r.freshness,
        attribution: OPEN_METEO_ATTRIBUTION,
      };
      setBoundedCacheEntry(cache, key, { reading, expiresMs: now() + OPEN_METEO_CACHE_MS }, now());
      return reading;
    })();
    inflight.set(key, job);
    try {
      return await job;
    } finally {
      inflight.delete(key);
    }
  }
  return { fetchWeather };
}

// Primary (MET) with Open-Meteo fallback: primary fault falls
// through once; both faulting rethrows the fallback error so the
// route stays 503 honest.
export function createFallbackWeatherOrgan(
  primary: { fetchWeather(city: string): Promise<WeatherReading> },
  fallback: { fetchWeather(city: string): Promise<WeatherReading> },
) {
  async function fetchWeather(city: string): Promise<WeatherReading> {
    try {
      return await primary.fetchWeather(city);
    } catch {
      return fallback.fetchWeather(city);
    }
  }
  return { fetchWeather };
}
