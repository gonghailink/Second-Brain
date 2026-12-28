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
// Brain217: the 256KB byte cap alone left nesting depth unbounded — a
// hostile/broken endpoint can nest brackets ~131k deep inside the byte
// budget and hand JSON.parse a depth bomb, though the producer shape is
// three levels (wrapper > array > point). Scan bracket depth outside
// strings first; over-deep refuses as bad_source_response, same caliber
// as any other unparseable body. Brackets inside strings do not count.
export const SOURCE_FETCH_MAX_JSON_DEPTH = 32;

function exceedsJsonDepth(text: string): boolean {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{" || ch === "[") {
      depth++;
      if (depth > SOURCE_FETCH_MAX_JSON_DEPTH) return true;
    } else if (ch === "}" || ch === "]") {
      if (depth > 0) depth--;
    }
  }
  return false;
}
// 严格校验 (2026-12-24): 凭证参数按规范化名 (去 -/_ 后小写) 判,
// 变体 x-api-key / client_secret / refresh_token / signature 等全拒.
function isCredentialParam(key: string): boolean {
  const n = key.toLowerCase().replace(/[-_]/g, "");
  return ["key", "auth", "bearer", "session", "cookie", "jwt"].includes(n) ||
    ["token", "secret", "password", "passwd", "credential", "signature",
     "apikey", "privatekey"].some((w) => n.includes(w));
}

function isPrivateIpv4(host: string): boolean {
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return false;
  const [a, b, c] = [Number(m[1]), Number(m[2]), Number(m[3])];
  // 非全球单播全拒: 私有/环回/链路本地/CGNAT/基准/文档保留/组播保留.
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 0 && (c === 0 || c === 2)) ||
    (a === 192 && b === 88 && c === 99) ||
    (a === 192 && b === 168) || (a === 198 && (b === 18 || b === 19)) ||
    (a === 198 && b === 51 && c === 100) ||
    (a === 203 && b === 0 && c === 113);
}

/** Validate a user-registered source endpoint before it is stored or
 *  fetched. Returns the normalized URL string. */
export function validateSourceUrl(raw: unknown): string {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > 2048 ||
      /[\s\u0000-\u001f\u007f\\]/.test(raw))
    throw new Error("bad_endpoint_url");
  let u: URL;
  try { u = new URL(raw); } catch { throw new Error("bad_endpoint_url"); }
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const isV6 = host.includes(":");
  const labels = host.split(".");
  const isV4 = /^\d+\.\d+\.\d+\.\d+$/.test(host);
  const badHost = host.length > 253 || host.endsWith(".") ||
    (!isV6 && !isV4 && (labels.length < 2 ||
      labels.some((l) => !/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(l)) ||
      !(/^[a-z]{2,}$/.test(labels[labels.length - 1]) ||
        labels[labels.length - 1].startsWith("xn--")) ||
      labels.every((l) => /^\d+$/.test(l)) && !/^\d+\.\d+\.\d+\.\d+$/.test(host)));
  if (u.protocol !== "https:" || u.username || u.password ||
      (u.port !== "" && u.port !== "443") || badHost ||
      host === "localhost" || host.endsWith(".localhost") ||
      host.endsWith(".local") || host.endsWith(".internal") ||
      host.endsWith(".home") || host.endsWith(".lan") ||
      host === "::" || host === "::1" || host.startsWith("::ffff:") ||
      /^fe[89ab][0-9a-f]:/.test(host) || /^f[cd]/.test(host) && isV6 ||
      host.startsWith("ff") && isV6 || host.startsWith("2001:db8:") ||
      isPrivateIpv4(host))
    throw new Error("bad_endpoint_url");
  for (const key of u.searchParams.keys())
    if (isCredentialParam(key)) throw new Error("bad_endpoint_url");
  u.hash = "";
  return u.toString();
}

// Own-enumerable data-descriptor snapshot: inherited/accessor/hidden/
// symbol/ghost keys cannot impersonate wrapper, list or point fields,
// and getters are never called. JSON.parse output is plain, so clean
// bodies are unaffected; only hand-built pollution is refused.
function ownSnapshot(v: unknown): Record<string, unknown> | null {
  if (!v || typeof v !== "object" || Array.isArray(v)) return null;
  const out: Record<string, unknown> = Object.create(null);
  for (const k of Reflect.ownKeys(v)) {
    if (typeof k !== "string") return null;
    const d = Object.getOwnPropertyDescriptor(v, k);
    if (!d || !d.enumerable || !("value" in d)) return null;
    out[k] = d.value;
  }
  return out;
}

function ownArraySnapshot(v: unknown): unknown[] | null {
  if (!Array.isArray(v)) return null;
  const lenDesc = Object.getOwnPropertyDescriptor(v, "length");
  if (!lenDesc || !("value" in lenDesc) ||
      !Number.isInteger(lenDesc.value) || lenDesc.value < 0) return null;
  const len = lenDesc.value as number;
  const keys = Reflect.ownKeys(v);
  if (keys.length !== len + 1) return null;
  const out: unknown[] = [];
  for (let i = 0; i < len; i++) {
    const d = Object.getOwnPropertyDescriptor(v, String(i));
    if (!d || !d.enumerable || !("value" in d)) return null;
    out.push(d.value);
  }
  return out;
}

/** Parse a fetched JSON body into normalized points. Accepts a bare
 *  array or {series|points|data: [...]} of {day, value|entries};
 *  same point rules as render-supplied series. */
export function parseFetchedSeries(body: unknown): ChartPoint[] {
  let arr: unknown = body;
  if (body && typeof body === "object" && !Array.isArray(body)) {
    const o = ownSnapshot(body);
    if (!o) throw new Error("bad_source_response");
    const keys = Object.keys(o);
    // 严格: 包装恰一个 series/points/data 键, 多键/异键整单拒.
    if (keys.length !== 1 || !["series", "points", "data"].includes(keys[0]))
      throw new Error("bad_source_response");
    arr = o[keys[0]];
  }
  const list = ownArraySnapshot(arr);
  if (!list || list.length === 0 || list.length > 366)
    throw new Error("bad_source_response");
  const points = list.map((pt) => {
    const o = ownSnapshot(pt);
    if (!o) throw new Error("bad_source_response");
    const keys = Object.keys(o);
    // 严格: 点恰 {day, value|entries}, 多字段/双值整单拒.
    if (keys.length !== 2 || !keys.includes("day") ||
        keys.filter((k) => k === "value" || k === "entries").length !== 1)
      throw new Error("bad_source_response");
    const day = o.day;
    const value = "entries" in o ? o.entries : o.value;
    if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
        Number.isNaN(Date.parse(`${day}T00:00:00Z`)) ||
        new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) !== day ||
        typeof value !== "number" || !Number.isFinite(value) || value < 0 ||
        value > Number.MAX_SAFE_INTEGER ||
        Number(day.slice(0, 4)) < 2000 || Number(day.slice(0, 4)) > 2100)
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
): Promise<{ points: ChartPoint[]; fetched_at: string; sellable: 0 }> {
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
  const ct = (res.headers.get("content-type") ?? "").toLowerCase();
  if (ct && !ct.includes("json") && !ct.startsWith("text/plain"))
    throw new Error("bad_source_response");
  const declaredRaw = res.headers.get("content-length");
  const declared = declaredRaw === null ? 0 : Number(declaredRaw);
  if (!Number.isInteger(declared) || declared < 0)
    throw new Error("bad_source_response");
  if (declared > SOURCE_FETCH_MAX_BYTES)
    throw new Error("source_response_too_large");
  let text: string;
  try { text = await res.text(); } catch { throw new Error("source_unreachable"); }
  if (new TextEncoder().encode(text).length > SOURCE_FETCH_MAX_BYTES)
    throw new Error("source_response_too_large");
  if (exceedsJsonDepth(text)) throw new Error("bad_source_response");
  let body: unknown;
  try { body = JSON.parse(text); } catch { throw new Error("bad_source_response"); }
  return { points: parseFetchedSeries(body), fetched_at: new Date().toISOString(), sellable: 0 };
}
