// Cockpit external chart-source auto-fetch core (线图两类定版
// 2026-12-19 第二类: 用户自添加数据接口自动抓取, 只查看分析).
// Safety shape: HTTPS public endpoints only — no credentials in URL,
// no credential-looking query params (钥匙只登记 key_ref 引用名,
// 不存值不进总线, 抓取不带任何钥匙), private/loopback/link-local
// hosts refused (SSRF), redirects refused (a public URL must not
// bounce the mother somewhere else), 5s timeout, 256KB body cap,
// strict series parse. Anything else fails closed with a reason code;
// fetched data is never fabricated or substituted.
import { normalizeSourceSeries, type ChartPoint } from "./chart-pref-core";

export const SOURCE_FETCH_MAX_BYTES = 262_144;
export const SOURCE_FETCH_TIMEOUT_MS = 5_000;
const CREDENTIAL_PARAM = /^(api[_-]?key|access[_-]?token|token|secret|password|auth|key)$/i;

function isPrivateIpv4(host: string): boolean {
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return a === 0 || a === 10 || a === 127 ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) || a >= 224;
}

/** Validate a user-registered source endpoint before it is stored or
 *  fetched. Returns the normalized URL string. */
export function validateSourceUrl(raw: unknown): string {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 2048)
    throw new Error("bad_endpoint_url");
  let u: URL;
  try { u = new URL(raw); } catch { throw new Error("bad_endpoint_url"); }
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (u.protocol !== "https:" || u.username || u.password ||
      host === "localhost" || host.endsWith(".localhost") ||
      host.endsWith(".local") || host.endsWith(".internal") ||
      host === "::1" || host.startsWith("fe80:") || host.startsWith("fc") && host.includes(":") ||
      host.startsWith("fd") && host.includes(":") || isPrivateIpv4(host) ||
      !host.includes("."))
    throw new Error("bad_endpoint_url");
  for (const key of u.searchParams.keys())
    if (CREDENTIAL_PARAM.test(key)) throw new Error("bad_endpoint_url");
  u.hash = "";
  return u.toString();
}

/** Parse a fetched JSON body into normalized points. Accepts a bare
 *  array or {series|points|data: [...]} of {day, value|entries};
 *  same point rules as render-supplied series. */
export function parseFetchedSeries(body: unknown): ChartPoint[] {
  let arr: unknown = body;
  if (body && typeof body === "object" && !Array.isArray(body)) {
    const o = body as Record<string, unknown>;
    arr = o.series ?? o.points ?? o.data;
  }
  if (!Array.isArray(arr) || arr.length === 0 || arr.length > 366)
    throw new Error("bad_source_response");
  const points = arr.map((pt) => {
    if (!pt || typeof pt !== "object" || Array.isArray(pt))
      throw new Error("bad_source_response");
    const o = pt as Record<string, unknown>;
    const day = o.day;
    const value = o.entries !== undefined ? o.entries : o.value;
    if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
        Number.isNaN(Date.parse(`${day}T00:00:00Z`)) ||
        new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) !== day ||
        typeof value !== "number" || !Number.isFinite(value) || value < 0)
      throw new Error("bad_source_response");
    return { day, entries: value };
  });
  return normalizeSourceSeries(points);
}

/** Fetch one registered endpoint and parse its series. No key is ever
 *  sent (key_ref stays a reference name in the user layer); sources
 *  needing auth fail closed at the source, never by leaking a key. */
export async function fetchChartSource(
  endpointUrl: string,
  fetchFn: typeof fetch = fetch,
): Promise<{ points: ChartPoint[]; fetched_at: string }> {
  const url = validateSourceUrl(endpointUrl);
  let res: Response;
  try {
    res = await fetchFn(url, {
      signal: AbortSignal.timeout(SOURCE_FETCH_TIMEOUT_MS),
      redirect: "manual",
      headers: { accept: "application/json" },
    });
  } catch { throw new Error("source_unreachable"); }
  if (res.status >= 300 && res.status < 400)
    throw new Error("source_redirect_refused");
  if (!res.ok) throw new Error(`source_${res.status}`);
  const declared = Number(res.headers.get("content-length") ?? 0);
  if (declared > SOURCE_FETCH_MAX_BYTES)
    throw new Error("source_response_too_large");
  const text = await res.text();
  if (text.length > SOURCE_FETCH_MAX_BYTES)
    throw new Error("source_response_too_large");
  let body: unknown;
  try { body = JSON.parse(text); } catch { throw new Error("bad_source_response"); }
  return { points: parseFetchedSeries(body), fetched_at: new Date().toISOString() };
}
