// Cockpit chart preference core — 十二图自选 + 形状推荐 + 偏好落表
// (线图两类定版 2026-12-19: 两类同等自选十二图、形状推荐、偏好服务端
// 记忆、八维判定色+来源新鲜度必带; 只查看分析不交易托管).
// Pure validation/resolution plus a minimal D1-shaped table skeleton:
// chart_prefs is additive (old code never reads it, rollback is a no-op),
// one row per user, user-layer isolated by user_id primary key.
export const CHART_TYPES = [
  "line",
  "bar",
  "ring",
  "scatter",
  "heatmap",
  "candlestick",
  "bazi_radar",
  "sankey",
  "map_heat",
  "network",
  "calendar_heat",
  "funnel",
] as const;
export type ChartType = (typeof CHART_TYPES)[number];

/** 数据形状 -> 推荐图 (skeleton chart.py RECOMMEND, same 12 shapes). */
export const CHART_SHAPE_RECOMMEND: Record<string, ChartType> = {
  time_series: "line",
  category: "bar",
  share: "ring",
  correlation: "scatter",
  matrix: "heatmap",
  ohlc: "candlestick",
  dimensions: "bazi_radar",
  flow: "sankey",
  geo: "map_heat",
  relations: "network",
  daily: "calendar_heat",
  conversion: "funnel",
};
export const CHART_SHAPES: readonly string[] = Object.keys(
  CHART_SHAPE_RECOMMEND,
);

export function isChartType(v: unknown): v is ChartType {
  return typeof v === "string" && (CHART_TYPES as readonly string[]).includes(v);
}

export function isChartShape(v: unknown): v is string {
  return typeof v === "string" && v in CHART_SHAPE_RECOMMEND;
}

export interface ChartPoint { day: string; entries: number }

export interface ChartRenderArgs {
  days: number;
  chart: ChartType | null;
  shape: string;
  sid: string | null;
  series: ChartPoint[] | null;
}

/** Parse chart.render args before any D1 read: garbage chart/shape must
 *  400 without burning the series query. Accepts the legacy positional
 *  days number, positional (days, chart, shape), or one options object
 *  {days?, chart?, shape?} with a strict field whitelist. */
export function parseChartRenderArgs(args: unknown[]): ChartRenderArgs {
  let days: unknown = 14;
  let chart: unknown = null;
  let shape: unknown = "time_series";
  let sid: unknown = null;
  let series: unknown = null;
  const first = args[0];
  if (first !== undefined && first !== null && typeof first === "object") {
    if (Array.isArray(first)) throw new Error("bad_render_args");
    const o = first as Record<string, unknown>;
    for (const key of Object.keys(o)) {
      if (key !== "days" && key !== "chart" && key !== "shape" &&
          key !== "sid" && key !== "series") {
        throw new Error(`unknown_field:${key}`);
      }
    }
    if (o.days !== undefined) days = o.days;
    if (o.chart !== undefined) chart = o.chart;
    if (o.shape !== undefined) shape = o.shape;
    if (o.sid !== undefined) sid = o.sid;
    if (o.series !== undefined) series = o.series;
  } else {
    if (first !== undefined) days = first;
    if (args[1] !== undefined) chart = args[1];
    if (args[2] !== undefined) shape = args[2];
  }
  if (typeof days !== "number" || !Number.isFinite(days)) {
    throw new Error("bad_days");
  }
  if (chart !== null && !isChartType(chart)) throw new Error("bad_chart");
  if (!isChartShape(shape)) throw new Error("bad_shape");
  // 自添加源数据接 render (骨架 render(actor,sid,shape,series,...)):
  // sid 与 series 必须成对; 无 sid 的 series 无归属可验, 有 sid 无
  // series 则源数据抓取面未接, 明拒不拿母体序列冒充源数据.
  if (series !== null && sid === null) throw new Error("series_requires_source");
  if (sid !== null && series === null) throw new Error("source_series_required");
  let parsedSeries: ChartPoint[] | null = null;
  if (sid !== null) {
    if (typeof sid !== "string" || !SOURCE_ID_RE.test(sid)) throw new Error("bad_sid");
    if (!Array.isArray(series) || series.length === 0) throw new Error("empty_series");
    if (series.length > 366) throw new Error("series_too_large");
    parsedSeries = series.map((pt) => {
      if (!pt || typeof pt !== "object" || Array.isArray(pt))
        throw new Error("bad_series_point");
      const o = pt as Record<string, unknown>;
      for (const key of Object.keys(o)) {
        if (key !== "day" && key !== "entries" && key !== "value")
          throw new Error(`unknown_field:${key}`);
      }
      const day = o.day;
      const value = o.entries !== undefined ? o.entries : o.value;
      if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
          Number.isNaN(Date.parse(`${day}T00:00:00Z`)) ||
          new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) !== day ||
          typeof value !== "number" || !Number.isFinite(value) || value < 0)
        throw new Error("bad_series_point");
      return { day, entries: value };
    });
  }
  return {
    days: Math.min(Math.max(Math.floor(days), 1), 90),
    chart: chart as ChartType | null,
    shape: shape as string,
    sid: sid as string | null,
    series: parsedSeries,
  };
}

export type ChartSource = "explicit" | "pref" | "recommend";

/** 显式 chart > 服务端偏好记忆 > 形状推荐 (skeleton render precedence). */
export function resolveChart(input: {
  explicit: ChartType | null;
  pref: ChartType | null;
  shape: string;
}): { chart: ChartType; chart_source: ChartSource } {
  if (input.explicit) return { chart: input.explicit, chart_source: "explicit" };
  if (input.pref) return { chart: input.pref, chart_source: "pref" };
  return {
    chart: CHART_SHAPE_RECOMMEND[input.shape] ?? "line",
    chart_source: "recommend",
  };
}

export const CHART_PREFS_DDL =
  "CREATE TABLE IF NOT EXISTS chart_prefs (user_id TEXT PRIMARY KEY, chart_type TEXT NOT NULL, updated_at INTEGER NOT NULL)";

interface PrefDb {
  prepare(sql: string): {
    bind(...b: unknown[]): {
      first<T>(): Promise<T | null>;
      run(): Promise<unknown>;
    };
    run(): Promise<unknown>;
  };
}

/** Read the stored preference. A missing table (pre-migration brain)
 *  reads as no preference rather than failing the render; a stored
 *  value outside the twelve is ignored, never rendered. */
export async function getChartPref(
  db: PrefDb,
  userId: string,
): Promise<ChartType | null> {
  try {
    const row = await db
      .prepare("SELECT chart_type FROM chart_prefs WHERE user_id = ?")
      .bind(userId)
      .first<{ chart_type: unknown }>();
    return isChartType(row?.chart_type) ? row.chart_type : null;
  } catch {
    return null;
  }
}

/** Persist (or clear, with null) the caller's own preference. The table
 *  skeleton is ensured here on the write path only, so renders stay
 *  read-only. Returns the stored value. */
export async function setChartPref(
  db: PrefDb,
  userId: string,
  chart: unknown,
  now: number = Date.now(),
): Promise<{ pref: ChartType | null }> {
  if (chart !== null && !isChartType(chart)) throw new Error("bad_chart");
  await db.prepare(CHART_PREFS_DDL).run();
  if (chart === null) {
    await db
      .prepare("DELETE FROM chart_prefs WHERE user_id = ?")
      .bind(userId)
      .run();
    return { pref: null };
  }
  await db
    .prepare(
      "INSERT INTO chart_prefs (user_id, chart_type, updated_at) VALUES (?, ?, ?) " +
        "ON CONFLICT(user_id) DO UPDATE SET chart_type = excluded.chart_type, updated_at = excluded.updated_at",
    )
    .bind(userId, chart, now)
    .run();
  return { pref: chart };
}

// --- 用户自添加源登记 (线图两类定版 2026-12-19 第二类) ---
// kind: mother(母体基础,平台) / user(用户自添加). 用户钥匙只登记
// key_ref 引用名, 不存值、不进总线; 只查看分析不交易托管.
// chart_sources additive, user-layer isolated by (user_id, sid) PK.
export const CHART_SOURCES_DDL =
  "CREATE TABLE IF NOT EXISTS chart_sources (user_id TEXT NOT NULL, sid TEXT NOT NULL, kind TEXT NOT NULL, key_ref TEXT, endpoint_url TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (user_id, sid))";
// Additive column for pre-endpoint tables; duplicate-column error on
// already-migrated tables is expected and swallowed by callers.
export const CHART_SOURCES_ENDPOINT_ALTER =
  "ALTER TABLE chart_sources ADD COLUMN endpoint_url TEXT";
export const MAX_CHART_SOURCES_PER_USER = 50;
const SOURCE_ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const KEY_REF_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,127}$/;
// A key_ref is a reference name, never a credential value: refuse
// value-shaped strings (known token prefixes / long opaque blobs).
const KEY_VALUE_SHAPE =
  /^(sk-|ghp_|gho_|github_pat_|xox[bap]-|AKIA|AIza|-----BEGIN)|^[A-Za-z0-9+/=_-]{40,}$/;

export interface ChartSourceArgs { sid: string; kind: "mother" | "user"; keyRef: string | null; endpointUrl: string | null }

/** Parse chart.add_source args before any D1 write. Accepts positional
 *  (sid, kind, key_ref?) or one options object {sid, kind, key_ref?}
 *  with a strict field whitelist (skeleton add_source semantics). */
export function parseChartAddSourceArgs(args: unknown[]): ChartSourceArgs {
  let sid: unknown, kind: unknown, keyRef: unknown = null, endpointUrl: unknown = null;
  const first = args[0];
  if (first !== null && typeof first === "object") {
    if (Array.isArray(first)) throw new Error("bad_source_args");
    const o = first as Record<string, unknown>;
    for (const key of Object.keys(o)) {
      if (key !== "sid" && key !== "kind" && key !== "key_ref" && key !== "endpoint_url")
        throw new Error(`unknown_field:${key}`);
    }
    sid = o.sid; kind = o.kind; keyRef = o.key_ref ?? null; endpointUrl = o.endpoint_url ?? null;
  } else { sid = first; kind = args[1]; keyRef = args[2] ?? null; endpointUrl = args[3] ?? null; }
  if (typeof sid !== "string" || !SOURCE_ID_RE.test(sid)) throw new Error("bad_sid");
  if (kind !== "mother" && kind !== "user") throw new Error("bad_kind");
  if (kind === "user" && (keyRef === null || keyRef === ""))
    throw new Error("user_key_ref_required");
  if (keyRef !== null) {
    if (typeof keyRef !== "string" || !KEY_REF_RE.test(keyRef) || KEY_VALUE_SHAPE.test(keyRef))
      throw new Error("bad_key_ref");
  }
  // endpoint_url (自动抓取面): validated by the fetch core at fetch
  // time too; here only shape-gate pre-write (https, bounded) so a
  // garbage URL never lands. Full SSRF validation: validateSourceUrl.
  let endpoint: string | null = null;
  if (endpointUrl !== null && endpointUrl !== "") {
    if (typeof endpointUrl !== "string" || endpointUrl.length > 2048 ||
        !endpointUrl.startsWith("https://"))
      throw new Error("bad_endpoint_url");
    endpoint = endpointUrl;
  }
  return { sid, kind, keyRef: keyRef as string | null, endpointUrl: endpoint };
}

interface SourceDb {
  prepare(sql: string): {
    bind(...b: unknown[]): { first<T>(): Promise<T | null>; run(): Promise<unknown> };
    run(): Promise<unknown>;
  };
}

/** Register (or update) the caller's own chart source. mother kind is
 *  platform-only (admin session, 管理员超集同路); user kind is own-row
 *  only. Per-user cap refuses new sids beyond the limit pre-insert. */
export async function addChartSource(
  db: SourceDb, userId: string, isAdmin: boolean,
  input: ChartSourceArgs, now: number = Date.now(),
): Promise<{ sid: string; kind: string; key_ref: string | null; endpoint_url: string | null }> {
  if (input.kind === "mother" && !isAdmin) throw new Error("mother_platform_only");
  await db.prepare(CHART_SOURCES_DDL).run();
  try { await db.prepare(CHART_SOURCES_ENDPOINT_ALTER).run(); } catch { /* column exists */ }
  const existing = await db
    .prepare("SELECT sid FROM chart_sources WHERE user_id = ? AND sid = ?")
    .bind(userId, input.sid).first<{ sid: string }>();
  if (!existing) {
    const row = await db
      .prepare("SELECT COUNT(*) AS n FROM chart_sources WHERE user_id = ?")
      .bind(userId).first<{ n: number }>();
    if ((row?.n ?? 0) >= MAX_CHART_SOURCES_PER_USER) throw new Error("source_limit");
  }
  await db.prepare(
    "INSERT INTO chart_sources (user_id, sid, kind, key_ref, endpoint_url, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?) " +
    "ON CONFLICT(user_id, sid) DO UPDATE SET kind = excluded.kind, key_ref = excluded.key_ref, endpoint_url = excluded.endpoint_url, updated_at = excluded.updated_at",
  ).bind(userId, input.sid, input.kind, input.keyRef, input.endpointUrl, now, now).run();
  return { sid: input.sid, kind: input.kind, key_ref: input.keyRef, endpoint_url: input.endpointUrl };
}
export type ChartColor = "green" | "yellow" | "red";

/** 真实序列零填: D1 GROUP BY 只回有数据的日子, 缺日若直接连线会把
 *  断流画成连续。render 前按 UTC 日窗补齐 days 个点, 缺日 entries=0
 *  明示无数据; 窗外/坏点丢弃, 同日重复求和。Pure, now injectable. */
// Stored/caller chart points rebuilt to producer shape before any
// render or verdict: day is a real UTC calendar day not in the
// future (a polluted future row topped freshness and faked a green
// verdict, latest_age clamped to 0), entries is a bounded count
// (duplicate huge points summed to Infinity), same-day rows merge
// before active/coverage counting (duplicates inflated both past
// the window). Unverifiable points are dropped, never clamped
// into a fake count. sellable=0 unchanged.
const MAX_CHART_ENTRIES = 1_000_000_000_000;
function chartNow(nowMs: number): number {
  return typeof nowMs === "number" && Number.isFinite(nowMs) && nowMs > 0
    ? nowMs : Date.now();
}
function cleanChartPoints(points: unknown, nowMs: number): ChartPoint[] {
  if (!Array.isArray(points)) return [];
  const todayMs = Math.floor(chartNow(nowMs) / 86_400_000) * 86_400_000;
  const byDay = new Map<string, number>();
  const poisoned = new Set<string>();
  for (const p of points.slice(0, 10_000)) {
    if (!p || typeof p !== "object" || Array.isArray(p)) continue;
    const day = (p as ChartPoint).day;
    const entries = (p as ChartPoint).entries;
    if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
    const ms = Date.parse(`${day}T00:00:00Z`);
    if (!Number.isFinite(ms) || ms > todayMs ||
        new Date(ms).toISOString().slice(0, 10) !== day) continue;
    if (typeof entries !== "number" || !Number.isFinite(entries) ||
        entries < 0 || entries > MAX_CHART_ENTRIES) continue;
    if (poisoned.has(day)) continue;
    const merged = (byDay.get(day) ?? 0) + entries;
    if (merged > MAX_CHART_ENTRIES) { byDay.delete(day); poisoned.add(day); continue; }
    byDay.set(day, merged);
  }
  return [...byDay.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([day, entries]) => ({ day, entries }));
}

export function fillChartSeries(
  points: ChartPoint[],
  days: number,
  nowMs: number = Date.now(),
): ChartPoint[] {
  const n = Math.min(Math.max(Math.floor(days) || 1, 1), 90);
  const byDay = new Map(cleanChartPoints(points, nowMs).map((p) => [p.day, p.entries]));
  const todayMs = Math.floor(chartNow(nowMs) / 86_400_000) * 86_400_000;
  const out: ChartPoint[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const day = new Date(todayMs - i * 86_400_000).toISOString().slice(0, 10);
    out.push({ day, entries: byDay.get(day) ?? 0 });
  }
  return out;
}

/** 八维判定色真判定 (取代写死 green): 色由序列本身的硬信号算出——
 *  数据量 / 活跃覆盖 / 最新新鲜度 / 基线对照 (近半窗 vs 前半窗) /
 *  缺信号 (断流). 过=green, 待补=yellow, 不过=red; 判定必带
 *  reasons 与 signals, 无信号不冒充过. Pure, now injectable. */
export function judgeChartColor(
  points: ChartPoint[],
  days: number,
  nowMs: number = Date.now(),
): {
  color: ChartColor;
  verdict: "过" | "待补" | "不过";
  reasons: string[];
  signals: {
    total: number;
    active_days: number;
    coverage: number;
    latest_day: string | null;
    latest_age_days: number | null;
    recent_entries: number;
    baseline_entries: number;
  };
} {
  const now = chartNow(nowMs);
  const windowDays = Math.min(Math.max(Math.floor(days) || 1, 1), 90);
  const todayMs = Math.floor(now / 86_400_000) * 86_400_000;
  const windowStartMs = todayMs - (windowDays - 1) * 86_400_000;
  const clean = cleanChartPoints(points, now).filter(
    (p) => p.entries > 0 && Date.parse(`${p.day}T00:00:00Z`) >= windowStartMs,
  );
  const total = clean.reduce((s, p) => s + p.entries, 0);
  const active = clean.length;
  const latest = active ? clean[active - 1].day : null;
  const latestMs = latest ? Date.parse(`${latest}T00:00:00Z`) : Number.NaN;
  const latestAge = Number.isFinite(latestMs)
    ? Math.floor((todayMs - latestMs) / 86_400_000)
    : null;
  const halfMs = now - (windowDays / 2) * 86_400_000;
  let recent = 0;
  let baseline = 0;
  for (const p of clean) {
    const ms = Date.parse(`${p.day}T00:00:00Z`);
    if (Number.isFinite(ms) && ms >= halfMs) recent += p.entries;
    else baseline += p.entries;
  }
  const signals = {
    total,
    active_days: active,
    coverage: Math.round((active / windowDays) * 1000) / 1000,
    latest_day: latest,
    latest_age_days: latestAge,
    recent_entries: recent,
    baseline_entries: baseline,
  };
  if (total === 0 || active === 0) {
    return { color: "yellow", verdict: "待补", reasons: ["no_data"], signals };
  }
  // 断流: 前半窗有量、近半窗归零且最新点已旧——缺信号即证据.
  if (baseline > 0 && recent === 0 && (latestAge ?? 0) >= 7) {
    return { color: "red", verdict: "不过", reasons: ["data_flow_stopped"], signals };
  }
  const reasons: string[] = [];
  if (active < 3) reasons.push(`insufficient_active_days_${active}_of_3`);
  if ((latestAge ?? 99) > 2) reasons.push(`stale_latest_${latestAge}d`);
  if (baseline > 0 && recent * 2 < baseline) reasons.push("declining_vs_baseline");
  if (reasons.length > 0) {
    return { color: "yellow", verdict: "待补", reasons, signals };
  }
  return { color: "green", verdict: "过", reasons: ["active_fresh_vs_baseline"], signals };
}

interface SourceLookupDb {
  prepare(sql: string): {
    bind(...b: unknown[]): {
      all<T>(): Promise<{ results: T[] }>;
    };
  };
}

/** Resolve a registered chart source for render. Own row wins, then a
 *  mother (platform) row readable by any member, then admin superset
 *  any row. Another member's user source resolves to null exactly like
 *  a missing sid, so existence never leaks. Missing table = null. */
export async function getChartSourceForRender(
  db: SourceLookupDb, userId: string, isAdmin: boolean, sid: string,
): Promise<{ sid: string; kind: string; owner_scope: "own" | "mother" | "admin"; endpoint_url: string | null } | null> {
  let rows: { user_id: string; sid: string; kind: string; endpoint_url?: string | null }[];
  try {
    const r = await db
      .prepare("SELECT user_id, sid, kind, endpoint_url FROM chart_sources WHERE sid = ?")
      .bind(sid)
      .all<{ user_id: string; sid: string; kind: string; endpoint_url?: string | null }>();
    rows = r.results ?? [];
  } catch {
    return null;
  }
  const own = rows.find((r) => r.user_id === userId);
  if (own) return { sid: own.sid, kind: own.kind, owner_scope: "own", endpoint_url: own.endpoint_url ?? null };
  const mother = rows.find((r) => r.kind === "mother");
  if (mother) return { sid: mother.sid, kind: mother.kind, owner_scope: "mother", endpoint_url: mother.endpoint_url ?? null };
  if (isAdmin && rows.length > 0)
    return { sid: rows[0].sid, kind: rows[0].kind, owner_scope: "admin", endpoint_url: rows[0].endpoint_url ?? null };
  return null;
}

/** Normalize caller-supplied source series: producer-shape rebuild
 *  (real non-future day, bounded entries), sort by day, same-day sum. */
export function normalizeSourceSeries(
  series: ChartPoint[],
  nowMs: number = Date.now(),
): ChartPoint[] {
  return cleanChartPoints(series, nowMs);
}

// --- 六格图表自己设置严格校验 (驾驶舱设置显示 2026-12-24 设计) ---
// 六格恰 6 格, 每格 {chart, template, concentration}: chart 走十二图
// 白名单, template 走六模板白名单 (全透明/清透/磨砂玻璃/星云/极光/
// 实底), concentration 为 0-100 整数百分比. 字段白名单严格, 多一字
// 拒, 不钳制不猜测, 坏输入在落表/渲染前整单拒.
export const SIX_GRID_TEMPLATES = [
  "crystal",
  "clear",
  "glass",
  "nebula",
  "aurora",
  "solid",
] as const;
export type SixGridTemplate = (typeof SIX_GRID_TEMPLATES)[number];
export const SIX_GRID_CELL_COUNT = 6;

export function isSixGridTemplate(v: unknown): v is SixGridTemplate {
  return typeof v === "string" &&
    (SIX_GRID_TEMPLATES as readonly string[]).includes(v);
}

export interface SixGridCell {
  chart: ChartType;
  template: SixGridTemplate;
  concentration: number;
}
export interface SixGridPref { cells: SixGridCell[] }

/** Parse a six-grid self-set preference. Canonical shape only:
 *  {cells: [exactly 6 x {chart, template, concentration}]}.
 *  Returns a normalized copy; the caller's objects are never aliased. */
export function parseSixGridPref(input: unknown): SixGridPref {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw new Error("bad_six_grid");
  const o = input as Record<string, unknown>;
  for (const key of Object.keys(o)) {
    if (key !== "cells") throw new Error(`unknown_field:${key}`);
  }
  if (!Array.isArray(o.cells)) throw new Error("bad_six_grid");
  if (o.cells.length !== SIX_GRID_CELL_COUNT)
    throw new Error("six_grid_requires_six_cells");
  const cells = o.cells.map((cell) => {
    if (!cell || typeof cell !== "object" || Array.isArray(cell))
      throw new Error("bad_six_grid_cell");
    const c = cell as Record<string, unknown>;
    for (const key of Object.keys(c)) {
      if (key !== "chart" && key !== "template" && key !== "concentration")
        throw new Error(`unknown_field:${key}`);
    }
    if (!isChartType(c.chart)) throw new Error("bad_chart");
    if (!isSixGridTemplate(c.template))
      throw new Error("bad_six_grid_template");
    if (typeof c.concentration !== "number" ||
        !Number.isInteger(c.concentration) ||
        c.concentration < 0 || c.concentration > 100)
      throw new Error("bad_six_grid_concentration");
    return {
      chart: c.chart,
      template: c.template,
      concentration: c.concentration,
    };
  });
  return { cells };
}
