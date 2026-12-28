// Cockpit UI production backends — column-by-column real injection
// (skeleton-first ruling 2026-12-22; UI only calls column interfaces).
// Batch: health (batch 1) + brain-article/audit/chart (batch UI注入三)
// + semantic-column/auth/admin-superset (batch UI注入二续)
// + membership-switch/call-placeholder (batch UI注入四)
// + collection/notification/user-data-sovereignty (batch UI注入五)
// + backup/collab-chat (batch UI注入五续, 14/20)
// + guanshi/junshi/matrix-social (batch UI注入六, 17/20)
// + erp/data-sale (batch UI注入七, 19/20)
// + developer-ecosystem (batch UI注入八收官, 20/20).
// Every backend is read-only and scoped to the session user's workspaces
// via memberships; no entry content or event payload ever leaves here.
// Columns/methods not injected stay 503 fail-closed in the core.
import type { Env } from "../env";
import type { CockpitSession } from "./cockpit-gate-core";
import { UI_COLUMNS, type UiBackends } from "./cockpit-ui-api-core";
import { advancedFeatureForColumn } from "./feature-registry-core";
import { resolveIdentityByUserId } from "./identity";
import { buildCockpitBackendsBatch4 } from "./cockpit-ui-backends-batch4";
import { buildCockpitBackendsBatch5 } from "./cockpit-ui-backends-batch5";
import { buildCockpitBackendsBatch6 } from "./cockpit-ui-backends-batch6";
import { buildCockpitBackendsBatch7 } from "./cockpit-ui-backends-batch7";
import { buildCockpitBackendsBatch8 } from "./cockpit-ui-backends-batch8";
import { buildCockpitBackendsBatch9 } from "./cockpit-ui-backends-batch9";
import {
  buildCockpitBackendsBatch10,
  membershipCanUseMany,
  MEMBERSHIP_ADVANCED_FEATURES,
  MEMBERSHIP_BASIC_FEATURES,
} from "./cockpit-ui-backends-batch10";
import {
  addChartSource,
  fillChartSeries,
  getChartPref,
  getChartSourceForRender,
  normalizeSourceSeries,
  judgeChartColor,
  parseChartAddSourceArgs,
  parseChartRenderArgs,
  resolveChart,
  setChartPref,
} from "./chart-pref-core";
import { checkAdminSuperset } from "./admin-superset-core";
import { planCockpitFinalAcceptance } from "./cockpit-final-acceptance-core";
import { planCockpitFinishRecord } from "./cockpit-finish-record-core";
import { planDevelopmentProgressRecord } from "./development-progress-record-core";
import { planProgressRecordAlignment } from "./progress-record-alignment-core";
import { planProgressAlignmentAcceptance } from "./progress-alignment-acceptance-core";
import { planCockpitAcceptanceClose } from "./cockpit-acceptance-close-core";
import { planProgressRecordAcceptance } from "./progress-record-acceptance-core";
import { planMembershipClose } from "./membership-close-core";
import { planMothershipClose } from "./mothership-close-core";
import { planAllDevelopmentClose } from "./all-development-close-core";
import { planCockpitClosingStageAcceptance } from "./cockpit-closing-stage-acceptance-core";
import { planCockpitCloseTotalAcceptance } from "./cockpit-close-total-acceptance-core";
import { planAllDevelopmentAcceptance } from "./all-development-acceptance-core";
import { planCockpitCloseGrandAcceptance } from "./cockpit-close-grand-acceptance-core";
import { planCockpitMembershipFinalAcceptance } from "./cockpit-membership-final-acceptance-core";
import { planDeployTotalAcceptance } from "./deploy-total-acceptance-core";
import { planMothershipFinalAcceptance } from "./mothership-final-acceptance-core";
import { planMembershipCockpitCloseCheck } from "./membership-cockpit-close-check-core";
import { planMothershipAcceptanceCloseout } from "./mothership-acceptance-closeout-core";
import { planMothershipTotalAcceptance } from "./mothership-total-acceptance-core";
import { buildCockpitBackendsBatch11 } from "./cockpit-ui-backends-batch11";
import { fetchWeather } from "./weather-core";
import { hasLoneSurrogate, sliceWholeChars, stripLoneSurrogates } from "../text/chunk";
import { fetchChartSource } from "./chart-source-fetch-core";
import { getSoundPref, setSoundPref } from "./sound-pref-core";
import {
  clearLanguagePref, getLanguagePref, setLanguagePref,
} from "./language-pref-core";

type Ctx = { session: CockpitSession };

function ctxOf(args: unknown[]): Ctx {
  const last = args[args.length - 1] as Ctx | undefined;
  if (!last?.session?.userId) throw new Error("no_session");
  return last;
}

function clampLimit(v: unknown, def: number, max: number): number {
  const n = typeof v === "number" && Number.isFinite(v) ? Math.floor(v) : def;
  return Math.min(Math.max(n, 1), max);
}

// Stored admin_events rows (old writer / hand-edited DB) are rebuilt to
// the producer shape before leaving audit_log: bad identity rows are
// skipped (never stripped into a colliding id), future rows cannot top
// the timeline, payload parsing is capped, and whitelist values are
// re-validated — a stored price can never fake a charge (sellable=0).
function storedAuditId(v: unknown): string | null {
  return typeof v === "string" &&
    v.length > 0 &&
    v.length <= 128 &&
    v.trim() === v &&
    !hasLoneSurrogate(v)
    ? v
    : null;
}

const ADMIN_ACTIONS = ["audit", "close_feature", "set_quota", "review"];

function storedAuditPayload(raw: unknown): Record<string, unknown> {
  if (typeof raw !== "string" || raw.length > 16_384) return {};
  let v: unknown;
  try {
    v = JSON.parse(raw) as unknown;
  } catch {
    return {};
  }
  if (!v || typeof v !== "object" || Array.isArray(v)) return {};
  const o = v as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  if (typeof o.action === "string" && ADMIN_ACTIONS.includes(o.action)) {
    out.action = o.action;
  }
  if (
    typeof o.target === "string" &&
    o.target.length > 0 &&
    o.target.length <= 80 &&
    o.target.trim() === o.target &&
    !hasLoneSurrogate(o.target)
  ) {
    out.target = o.target;
  }
  if ("quota" in o) {
    out.quota =
      typeof o.quota === "number" && Number.isFinite(o.quota) && o.quota >= 0
        ? Math.floor(o.quota)
        : null;
  }
  if (typeof o.reason === "string") {
    out.reason = sliceWholeChars(stripLoneSurrogates(o.reason), 200);
  }
  if ("price" in o) out.price = null;
  return out;
}

// Base navigate/audit faces read the same stored rows batch11's
// auditLog already rebuilds, but shipped them raw: a polluted
// membership/entry_events row (old writer / hand-edited DB) put an
// unbounded or lone-surrogate workspace/role/event string on the
// cockpit face (UTF-8 encode rewrites lone halves to U+FFFD, so a
// lone-surrogate id collides with the replacement-char id), a
// future created_at topped the audit timeline forever, duplicate
// event ids shipped twice, and navigate had no row bound at all.
// Rebuild to producer shape (membership role is admin|member per
// team-admin, entry_events created_at is Date.now() ms); a row
// that cannot be verified is skipped, never stripped into a
// colliding identity. sellable=0 unchanged.
function storedBaseTime(v: unknown, now: number): number | null {
  return typeof v === "number" && Number.isFinite(v) && v > 0 &&
    v <= now + 60_000 ? v : null;
}
function storedBaseCount(v: unknown): number {
  return typeof v === "number" && Number.isFinite(v) && v > 0
    ? Math.min(Math.floor(v), 1_000_000_000) : 0;
}


// Verify-session face rebuild: the identity row and the session
// shape were echoed raw — a polluted users row (old writer /
// hand-edited DB) put an unbounded or lone-surrogate user_id on
// the face (UTF-8 encode rewrites lone halves to U+FFFD,
// colliding identities), duplicate company-workspace ids inflated
// the workspace count, and a smuggled session role/exp echoed
// verbatim. Rebuild to producer shape (session mint bounds:
// userId <=256, role admin/member, exp safe-integer epoch
// seconds within the session max); anything unverifiable fails
// closed as identity_unresolved, never stripped into a collision.
export function rebuildVerifySessionFace(
  identity: unknown,
  session: unknown,
): Record<string, unknown> | null {
  if (!identity || typeof identity !== "object" || Array.isArray(identity)) return null;
  if (!session || typeof session !== "object" || Array.isArray(session)) return null;
  const idn = identity as Record<string, unknown>;
  const ses = session as Record<string, unknown>;
  const cleanId = (v: unknown): string | null =>
    typeof v === "string" && v.length > 0 && v.length <= 256 &&
    v.trim() === v && !/[\s\u0000-\u001f\u007f]/.test(v) &&
    !hasLoneSurrogate(v) ? v : null;
  const userId = cleanId(idn.userId);
  const sessionUserId = cleanId(ses.userId);
  if (!userId || !sessionUserId) return null;
  // "owner" is the OAuth legacy sentinel resolveIdentityByUserId
  // maps to the bootstrap admin row; any other mismatch means the
  // stored row is not the session's identity.
  if (sessionUserId !== "owner" && userId !== sessionUserId) return null;
  const role = idn.role === "admin" || idn.role === "member" ? idn.role : null;
  const sessionRole =
    ses.role === "admin" || ses.role === "member" ? ses.role : null;
  if (!role || !sessionRole) return null;
  const exp = ses.exp;
  if (
    typeof exp !== "number" || !Number.isSafeInteger(exp) ||
    exp <= 0 || exp > 4_102_444_800
  ) return null;
  if (!Array.isArray(idn.companyWorkspaceIds)) return null;
  const seenWs = new Set<string>();
  for (const w of idn.companyWorkspaceIds.slice(0, 10_000)) {
    const ws = cleanId(w);
    if (ws) seenWs.add(ws);
  }
  return {
    ok: true,
    user_id: userId,
    role,
    session_role: sessionRole,
    workspaces: 1 + seenWs.size,
    session_exp: exp,
  };
}

export function buildCockpitBackends(env: Env): UiBackends {
  const db = env.DB;
  const backends: UiBackends = {
    health: {
      // Weather face: Open-Meteo via weather-core (fixed host, coords
      // only, rounded ~1km, fail-closed available:false). Read-only.
      weather: async (...args: unknown[]) => {
        ctxOf(args);
        return fetchWeather(args[0], args[1], args[2]);
      },
      // Sound preference face: own-row sound_prefs only (管理员超集
      // 同路, 同样只读写自己行); default off, strict boolean write.
      get_sound_pref: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        return {
          ok: true,
          sound_enabled: await getSoundPref(db, session.userId),
          scope: "own_user",
        };
      },
      set_sound_pref: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const { sound_enabled } = await setSoundPref(
          db, session.userId, args[0],
        );
        return { ok: true, sound_enabled, scope: "own_user" };
      },
      // Language preference face: own-row language_prefs only
      // (用户级语言一人一行换设备不丢; no row = follow default,
      // twelve-code whitelist write, language has no member switch).
      get_language_pref: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        return {
          ok: true,
          ui_language: await getLanguagePref(db, session.userId),
          scope: "own_user",
        };
      },
      set_language_pref: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const { ui_language } = await setLanguagePref(
          db, session.userId, args[0],
        );
        return { ok: true, ui_language, scope: "own_user" };
      },
      clear_language_pref: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const { ui_language } = await clearLanguagePref(db, session.userId);
        return { ok: true, ui_language, scope: "own_user" };
      },
      check: async () => {
        const row = await db.prepare("SELECT 1 AS ok").first<{ ok: number }>();
        return {
          ok: row?.ok === 1,
          d1: row?.ok === 1 ? "reachable" : "unreachable",
          checked_at: new Date().toISOString(),
        };
      },
    },
    // Navigation face only: workspace tree + entry counts, never content.
    "brain-article": {
      navigate: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        // Duplicate membership rows doubled COUNT(e.id) through the
        // JOIN and future-dated entries inflated the count (batch5/6/
        // 7/11 sealed the same shape; the base faces remained).
        // COUNT DISTINCT + the created_at window in the LEFT JOIN ON
        // (workspace rows survive with 0) keep counts producer-true.
        const { results } = await db
          .prepare(
            `SELECT m.workspace_id AS workspace_id, m.role AS role,
                    COUNT(DISTINCT e.id) AS entries
               FROM memberships m
               LEFT JOIN entries e ON e.workspace_id = m.workspace_id
                    AND e.created_at > 0 AND e.created_at <= ?
              WHERE m.user_id = ?
              GROUP BY m.workspace_id, m.role
              ORDER BY m.workspace_id
              LIMIT 500`,
          )
          .bind(Date.now() + 60_000, session.userId)
          .all<Record<string, unknown>>();
        const seenWs = new Set<string>();
        const workspaces: { workspace_id: string; role: string; entries: number }[] = [];
        for (const r of results ?? []) {
          const workspaceId = storedAuditId(r?.workspace_id);
          if (!workspaceId || seenWs.has(workspaceId)) continue;
          seenWs.add(workspaceId);
          workspaces.push({
            workspace_id: workspaceId,
            role: r?.role === "admin" ? "admin" : "member",
            entries: storedBaseCount(r?.entries),
          });
        }
        return {
          workspaces,
          total_entries: workspaces.reduce((s, r) => s + r.entries, 0),
          scope: "session_workspaces",
        };
      },
    },
    // Audit face: event metadata for entries in the session's workspaces.
    // Payload is deliberately not selected.
    audit: {
      query: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const limit = clampLimit(args[0], 50, 200);
        const { results } = await db
          .prepare(
            // DISTINCT + SQL time window: duplicate membership rows
            // shipped one event twice and future rows ate the LIMIT
            // window before the JS rebuild could drop them, hiding
            // real history (batch11 audit face, same shape).
            `SELECT DISTINCT ev.id AS id, ev.entry_id AS entry_id,
                    ev.actor_id AS actor_id, ev.event AS event,
                    ev.created_at AS created_at
               FROM entry_events ev
               JOIN entries e ON e.id = ev.entry_id
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ?
                AND ev.created_at > 0 AND ev.created_at <= ?
              ORDER BY ev.created_at DESC
              LIMIT ?`,
          )
          .bind(session.userId, Date.now() + 60_000, limit)
          .all<Record<string, unknown>>();
        const now = Date.now();
        const seenEv = new Set<string>();
        const events: Record<string, unknown>[] = [];
        for (const r of results ?? []) {
          const id = storedAuditId(r?.id);
          const entryId = storedAuditId(r?.entry_id);
          const actorId = storedAuditId(r?.actor_id);
          const event = typeof r?.event === "string" &&
            r.event.length > 0 && r.event.length <= 80 &&
            r.event.trim() === r.event && !hasLoneSurrogate(r.event)
            ? r.event : null;
          const createdAt = storedBaseTime(r?.created_at, now);
          if (!id || !entryId || !actorId || !event || createdAt === null) continue;
          if (seenEv.has(id)) continue;
          seenEv.add(id);
          events.push({
            id, entry_id: entryId, actor_id: actorId, event,
            created_at: createdAt,
          });
        }
        return { events, limit, scope: "session_workspaces" };
      },
    },
    // Chart face: entries-per-day series from real D1 rows, view-only.
    // 八维色 + freshness are mandatory on every render (chart ruling).
    // render收chart+shape: 显式 chart > 服务端偏好 (chart_prefs) >
    // 形状推荐; bad chart/shape refuses before any D1 read.
    chart: {
      render: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const parsed = parseChartRenderArgs(args.slice(0, -1));
        const days = parsed.days;
        const pref = parsed.chart
          ? null
          : await getChartPref(db, session.userId);
        const { chart, chart_source } = resolveChart({
          explicit: parsed.chart,
          pref,
          shape: parsed.shape,
        });
        // 自添加源数据接 render: sid+series 成对 (parse 已验), 查登记
        // 表验归属 (本人/母体/管理员超集), 他人源与不存在同码不露
        // 存在性; series 照真实点归一绘制, 八维色同判定面.
        if (parsed.sid !== null && parsed.series !== null) {
          const src = await getChartSourceForRender(
            db, session.userId, session.role === "admin", parsed.sid,
          );
          if (!src) throw new Error("source_not_found");
          const points = normalizeSourceSeries(parsed.series);
          const judgedSrc = judgeChartColor(points, days);
          return {
            chart,
            chart_source,
            shape: parsed.shape,
            pref,
            view_only: true,
            color: judgedSrc.color,
            verdict: judgedSrc.verdict,
            color_reasons: judgedSrc.reasons,
            color_signals: judgedSrc.signals,
            freshness: new Date().toISOString(),
            data_freshness: judgedSrc.signals.latest_day,
            days,
            series: `source:${src.sid}`,
            source: { sid: src.sid, kind: src.kind, owner_scope: src.owner_scope },
            points,
            total: points.reduce((sum, pt) => sum + pt.entries, 0),
            scope: "own_user",
          };
        }
        const sinceMs = Date.now() - days * 86_400_000;
        const { results } = await db
          .prepare(
            // validity: any: daily counts include expired rows by design
            // COUNT DISTINCT + upper window: duplicate membership
            // rows doubled every day bucket and future entries
            // (>= sinceMs always) entered the series as fake-fresh
            // days, inflating total past the real row count.
            `SELECT date(e.created_at / 1000, 'unixepoch') AS day,
                    COUNT(DISTINCT e.id) AS entries
               FROM entries e
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ? AND e.created_at >= ?
                AND e.created_at <= ?
              GROUP BY day
              ORDER BY day`,
          )
          .bind(session.userId, sinceMs, Date.now() + 60_000)
          .all<{ day: string; entries: number }>();
        // 八维色真判定: 由序列硬信号算出, 不再写死 green.
        const judged = judgeChartColor(results, days);
        // 真实数据面: 缺日零填连续序列, 前端照 points 真画,
        // 断流不被连线掩盖; total 仍为真实行数合计.
        const points = fillChartSeries(results, days);
        return {
          chart,
          chart_source,
          shape: parsed.shape,
          pref,
          view_only: true,
          color: judged.color,
          verdict: judged.verdict,
          color_reasons: judged.reasons,
          color_signals: judged.signals,
          freshness: new Date().toISOString(),
          data_freshness: judged.signals.latest_day,
          days,
          series: "entries_per_day",
          points,
          total: points.reduce((sum, pt) => sum + pt.entries, 0),
          scope: "session_workspaces",
        };
      },
      // 偏好落表: 本人写本人 chart_prefs 行 (管理员超集同路, 同样只写
      // 自己行); null 清除恢复形状推荐. Bad chart refuses pre-write.
      // 自添加源登记落表: 本人写本人 chart_sources 行; mother 仅管理员
      // (平台), user 须 key_ref 引用名 (不存钥匙值不进总线); 垃圾
      // sid/kind/key_ref 写前拒, 不烧 D1 写.
      add_source: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const parsed = parseChartAddSourceArgs(args.slice(0, -1));
        const src = await addChartSource(
          db, session.userId, session.role === "admin", parsed,
        );
        return { ok: true, ...src, view_only: true, scope: "own_user" };
      },
      // 外部源自动抓取: 本人/母体/管理员超集登记源 + 已登记
      // endpoint_url 才抓 (https 公开端点, 防 SSRF/重定向/超大体,
      // 不带任何钥匙); 他人源与不存在同码, 无端点明拒不冒充.
      // endpoint_url 本身不出母体回包.
      fetch_source: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const first = args[0] as { sid?: unknown } | string | undefined;
        const sid = typeof first === "string" ? first : first?.sid;
        if (typeof sid !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(sid))
          throw new Error("bad_sid");
        const src = await getChartSourceForRender(
          db, session.userId, session.role === "admin", sid,
        );
        if (!src) throw new Error("source_not_found");
        if (!src.endpoint_url) throw new Error("source_endpoint_required");
        const { points, fetched_at } = await fetchChartSource(src.endpoint_url);
        const judged = judgeChartColor(points, 14);
        return {
          ok: true, fetched: true, price: null, view_only: true,
          series: `source:${src.sid}`,
          source: { sid: src.sid, kind: src.kind, owner_scope: src.owner_scope },
          points,
          total: points.reduce((sum, pt) => sum + pt.entries, 0),
          color: judged.color, verdict: judged.verdict,
          color_reasons: judged.reasons, color_signals: judged.signals,
          freshness: fetched_at, data_freshness: judged.signals.latest_day,
          scope: "own_user",
        };
      },
      set_pref: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const { pref } = await setChartPref(db, session.userId, args[0] ?? null);
        return { ok: true, pref, scope: "own_user" };
      },
    },
    // Semantic face: keyword search over the session's own workspaces.
    // Embedding is DEGRADED (2026-12-20), so this is honestly labelled
    // keyword fallback, model_hops=0 — never dressed as vector search.
    // Returns id/title/source only, never body content.
    "semantic-column": {
      search: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const rawQ = typeof args[0] === "string" ? args[0].trim() : "";
        const q = hasLoneSurrogate(rawQ) ? "" : sliceWholeChars(rawQ, 128);
        if (!q) throw new Error("empty_query");
        const limit = clampLimit(args[1], 20, 50);
        const like = `%${q.replace(/[%_\\]/g, "\\$&")}%`;
        const { results } = await db
          .prepare(
            // validity: current: valid_until filter
            // DISTINCT + SQL time window: duplicate membership rows
            // shipped one hit twice and future hits topped ORDER BY
            // DESC, eating the LIMIT window before the JS rebuild
            // dropped them and hiding real hits.
            `SELECT DISTINCT e.id AS id, e.content AS content,
                    e.source AS source, e.created_at AS created_at
               FROM entries e
               JOIN memberships m ON m.workspace_id = e.workspace_id
              WHERE m.user_id = ?
                AND (e.valid_until IS NULL OR e.valid_until > ?)
                AND e.created_at > 0 AND e.created_at <= ?
                AND e.content LIKE ? ESCAPE '\\'
              ORDER BY e.created_at DESC
              LIMIT ?`,
          )
          .bind(session.userId, Date.now(), Date.now() + 60_000, like, limit)
          .all<Record<string, unknown>>();
        // Stored hits rebuilt to producer shape (entries id, source
        // label, created_at = Date.now() ms): title was already
        // cleaned, but id/source/created_at shipped raw — a polluted
        // row (old writer / hand-edited DB) put an unbounded or
        // lone-surrogate id/source on the face (UTF-8 encode rewrites
        // lone halves to U+FFFD, colliding identities), a future
        // created_at topped the ORDER BY DESC list forever, duplicate
        // membership rows shipped the same hit twice, and a
        // non-string content crashed the whole face on .split.
        // Unverifiable identity/time rows are skipped, never stripped
        // into a colliding id; a bad source label falls to null.
        const now = Date.now();
        const seenHit = new Set<string>();
        const hits: Record<string, unknown>[] = [];
        for (const r of results ?? []) {
          const id = storedAuditId(r?.id);
          const createdAt = storedBaseTime(r?.created_at, now);
          if (!id || createdAt === null || seenHit.has(id)) continue;
          if (typeof r?.content !== "string") continue;
          seenHit.add(id);
          // Title scan bounded to the head: splitting a polluted
          // giant content whole just to read its first line.
          const line = sliceWholeChars(r.content, 8192)
            .split("\n")
            .map((l) => l.replace(/^#+\s*/, "").trim())
            .find((l) => l);
          hits.push({
            id,
            // Stored title: drop stored half-characters and cap on
            // whole characters — a raw slice split an astral pair
            // at the 120 cut into a lone surrogate (U+FFFD on
            // encode), and stored lone surrogates rode out raw.
            title: line
              ? sliceWholeChars(stripLoneSurrogates(line), 120)
              : "(untitled)",
            source:
              typeof r.source === "string" &&
              r.source.length > 0 &&
              r.source.length <= 256 &&
              r.source.trim() === r.source &&
              !hasLoneSurrogate(r.source)
                ? r.source
                : null,
            created_at: createdAt,
          });
        }
        return {
          query: q,
          degraded: "embedding_degraded_keyword_fallback",
          model_hops: 0,
          hits,
          count: hits.length,
          scope: "session_workspaces",
        };
      },
    },
    // Auth face: verify the cockpit session against the real identity
    // row (suspended/removed users resolve to null and fail closed).
    auth: {
      verify_session: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const identity = await resolveIdentityByUserId(env, session.userId);
        const face = identity
          ? rebuildVerifySessionFace(identity, session)
          : null;
        if (!face) throw new Error("identity_unresolved");
        return face;
      },
    },
    // Admin superset face (ruling 2026-12-19: admin has every public
    // feature plus management, no membership gate, same path). Session
    // roles map admin->admin, member->team; superset_check (assigned
    // after assembly below) verifies injected columns/methods for real.
    "admin-superset": {
      // Gap2 alignment (2026-12-23): member advanced columns/features
      // go through the batch10 entitlement verdict (switch_off /
      // expired -> needs_entitlement); admin stays direct-through
      // with no membership gate; basic columns/features stay free.
      can_use: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        // Feature names are registry identifiers (batch4 membership
        // twin sealed this shape; the admin-superset face shipped
        // the raw arg): a malformed name (non-string/empty/overlong/
        // lone surrogate) is never echoed back — downstream UTF-8
        // encoding silently rewrites a lone surrogate to U+FFFD,
        // and an unbounded name is an echo-amplification channel.
        // Only the two producer roles are echoed; anything else a
        // caller smuggled into the session shape reads as null.
        const role =
          session.role === "admin" || session.role === "member"
            ? session.role
            : null;
        const rawFeature = args[0];
        if (
          typeof rawFeature !== "string" ||
          rawFeature.length === 0 ||
          rawFeature.length > 128 ||
          hasLoneSurrogate(rawFeature)
        ) {
          return {
            feature: null, can_use: false, role,
            reason: "unknown_feature",
          };
        }
        const feature = rawFeature;
        if (feature === "matrix_social" || feature === "matrix_group_chat") {
          return {
            feature, can_use: false, role,
            membership_gate: true, tier: "advanced",
            reason: "off_reserved",
          };
        }
        const advancedFeature =
          advancedFeatureForColumn(feature) ??
          ((MEMBERSHIP_ADVANCED_FEATURES as readonly string[]).includes(feature)
            ? feature
            : null);
        if (advancedFeature) {
          if (session.role === "admin") {
            return {
              feature,
              can_use: true,
              role,
              membership_gate: false,
              reason: "admin_superset_no_membership_gate",
            };
          }
          const verdict = (
            await membershipCanUseMany(env, session, [advancedFeature])
          )[advancedFeature];
          const allowed = verdict?.allowed === true;
          return {
            feature,
            can_use: allowed,
            role,
            membership_gate: true,
            tier: "advanced",
            ...(allowed
              ? { reason: "advanced_entitlement" }
              : {
                  reason: "needs_entitlement",
                  // Verdict reasons are a producer closed set;
                  // anything else reads as the fail-closed default.
                  entitlement_reason:
                    verdict?.reason === "entitlement_expired" ||
                    verdict?.reason === "off_reserved"
                      ? verdict.reason
                      : "switch_off",
                }),
          };
        }
        if (
          !UI_COLUMNS.includes(feature) &&
          !(MEMBERSHIP_BASIC_FEATURES as readonly string[]).includes(feature)
        ) {
          return { feature, can_use: false, role, reason: "unknown_feature" };
        }
        return {
          feature,
          can_use: true,
          role,
          membership_gate: false,
        };
      },
      // Gap4 (2026-12-23): admin_action four management actions wired
      // into the production unified entry (cockpit api whitelist +
      // this backend). Admin-only; every accepted action is awaited
      // into admin_events (insert-only) before responding, same
      // contract as batch10 set_entitlement. close_feature/set_quota
      // record the management decision here; switch enforcement stays
      // with membership entitlement faces, price stays null.
      admin_action: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        if (session.role !== "admin") {
          return { ok: false, reason: "admin_only", price: null };
        }
        const action = typeof args[0] === "string" ? args[0].trim() : "";
        const rawTarget = typeof args[1] === "string" ? args[1].trim() : "";
        // Identity target is never truncated (prefix collision) and
        // a lone-surrogate target reads as absent -> invalid_target.
        const target =
          rawTarget.length > 80 || hasLoneSurrogate(rawTarget) ? "" : rawTarget;
        const opts =
          args[2] && typeof args[2] === "object" && !Array.isArray(args[2])
            ? (args[2] as Record<string, unknown>)
            : {};
        if (!ADMIN_ACTIONS.includes(action)) {
          const echo =
            action.length <= 64 && !hasLoneSurrogate(action) ? action : "";
          return { ok: false, reason: "unknown_action", action: echo, price: null };
        }
        if (!target) {
          return { ok: false, reason: "invalid_target", action, price: null };
        }
        if (action === "close_feature" && !UI_COLUMNS.includes(target)) {
          return { ok: false, reason: "unknown_feature", action, target, price: null };
        }
        const quota =
          typeof opts.quota === "number" && Number.isFinite(opts.quota)
            ? Math.max(0, Math.floor(opts.quota))
            : null;
        if (action === "set_quota" && quota === null) {
          return { ok: false, reason: "invalid_quota", action, target, price: null };
        }
        const rawReason = typeof opts.reason === "string" ? opts.reason.trim() : "";
        const reason = hasLoneSurrogate(rawReason)
          ? ""
          : sliceWholeChars(rawReason, 200);
        const eventId = crypto.randomUUID();
        await db
          .prepare(
            `INSERT INTO admin_events
               (id, actor_id, target_user_id, workspace_id, event, payload, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
          )
          .bind(
            eventId,
            session.userId,
            "",
            "",
            "admin_superset_action",
            JSON.stringify({ action, target, quota, reason, price: null }),
            Date.now(),
          )
          .run();
        return {
          ok: true,
          action,
          target,
          quota,
          event_id: eventId,
          audit: "admin_events",
          price: null,
        };
      },
      audit_log: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const limit = clampLimit(args[0], 50, 200);
        const rows = (
          session.role === "admin"
            ? await db
                .prepare(
                  `SELECT id, actor_id, event, payload, created_at
                     FROM admin_events
                    WHERE event = 'admin_superset_action'
                    ORDER BY created_at DESC
                    LIMIT ?`,
                )
                .bind(limit)
                .all<Record<string, unknown>>()
            : await db
                .prepare(
                  `SELECT id, actor_id, event, payload, created_at
                     FROM admin_events
                    WHERE event = 'admin_superset_action' AND actor_id = ?
                    ORDER BY created_at DESC
                    LIMIT ?`,
                )
                .bind(session.userId, limit)
                .all<Record<string, unknown>>()
        ).results;
        const now = Date.now();
        const seen = new Set<string>();
        const events: Record<string, unknown>[] = [];
        for (const r of rows) {
          const id = storedAuditId(r.id);
          const actor = storedAuditId(r.actor_id);
          const created = r.created_at;
          if (
            !id ||
            !actor ||
            seen.has(id) ||
            r.event !== "admin_superset_action" ||
            typeof created !== "number" ||
            !Number.isFinite(created) ||
            created <= 0 ||
            created > now + 60_000
          ) {
            continue;
          }
          seen.add(id);
          events.push({
            id,
            actor_id: actor,
            event: "admin_superset_action",
            payload: storedAuditPayload(r.payload),
            created_at: created,
          });
        }
        return {
          events,
          limit,
          scope: session.role === "admin" ? "admin_panel" : "session_user",
          price: null,
        };
      },
    },
    ...buildCockpitBackendsBatch4(env),
    ...buildCockpitBackendsBatch5(env),
    ...buildCockpitBackendsBatch6(env),
    ...buildCockpitBackendsBatch7(env),
    ...buildCockpitBackendsBatch8(env),
    ...buildCockpitBackendsBatch9(env),
    // Batch10 replaces membership-switch with management panel backend
    // (entitlements/data permissions/audit) while preserving can_use.
    ...buildCockpitBackendsBatch10(env),
  };
  // Batch11 method-gap fill: merge per column so existing injected
  // methods stay and only the missing whitelist methods are added.
  // The spread order previously ran the other way, so batch11's
  // gap-fill duplicates silently replaced production faces:
  // erp create/assign/advance/approve/reject lost the batch8
  // state machine, visibility and self-approve denial (and wrote
  // payloads without creator/assignee that overview/task_center
  // then skipped, so orders vanished), and collab-chat
  // create_channel/join/post lost batch6 channel-existence and
  // membership checks. Existing faces win; gap-fill only fills.
  for (const [column, methods] of Object.entries(buildCockpitBackendsBatch11(env))) {
    backends[column] = { ...methods, ...backends[column] };
  }
  // superset_check真查 (2026-12-23): reconciles the whitelist against
  // the actually assembled backends above (batch spreads included) and
  // an optional external public catalog arg — never UI_COLUMNS against
  // itself. Method gaps are listed with complete=false, not hidden.
  if (backends["admin-superset"]) {
    backends["admin-superset"].superset_check = async (...args: unknown[]) => {
      const { session } = ctxOf(args);
      const catalog = args.length > 1 ? args[0] : undefined;
      return {
        ...checkAdminSuperset(backends, catalog),
        // Same closed set as can_use: a smuggled session role is
        // never echoed raw onto the cockpit face.
        role:
          session.role === "admin" || session.role === "member"
            ? session.role
            : null,
        price: null,
      };
    };
    // Cockpit FINAL acceptance 驾驶舱最终验收 (2026-12-23): one
    // verdict over the assembled backends above (superset
    // reconciliation included, so a missing injection flips
    // aligned=false). Read-only, price=null, deployed=false.
    backends["admin-superset"].cockpit_final_acceptance = async (...args: unknown[]) => {
      ctxOf(args);
      return planCockpitFinalAcceptance(backends);
    };
    // Cockpit finish record 驾驶舱收尾记录 (2026-12-23): dated
    // ledger cross-checked against final acceptance above.
    // Read-only, price=null, deployed=false.
    backends["admin-superset"].cockpit_finish_record = async (...args: unknown[]) => {
      ctxOf(args);
      return planCockpitFinishRecord(backends);
    };
    // Development progress record 开发进展总记录 (2026-12-23):
    // five stages in order, deployment/income pending reserved.
    // Read-only, price=null, deployed=false.
    backends["admin-superset"].development_progress_record = async (...args: unknown[]) => {
      ctxOf(args);
      return planDevelopmentProgressRecord(backends);
    };
    // Progress record alignment 进展记录对齐核查 (2026-12-23):
    // record vs final acceptance/deploy order/rollback + freshness.
    // Read-only, price=null, deployed=false.
    backends["admin-superset"].progress_record_alignment = async (...args: unknown[]) => {
      ctxOf(args);
      return planProgressRecordAlignment(backends);
    };
    // Progress alignment acceptance 进展对齐验收 (2026-12-23):
    // one verdict over alignment + deploy checklist blockers +
    // probe contract + final pending. Read-only, price=null,
    // deployed=false, can_deploy=false.
    backends["admin-superset"].progress_alignment_acceptance = async (...args: unknown[]) => {
      ctxOf(args);
      return planProgressAlignmentAcceptance(backends);
    };
    // Cockpit acceptance close 驾驶舱验收收尾 (2026-12-23): one
    // closing verdict over final/finish-record/progress/deploy
    // faces. Read-only, price=null, deployed=false.
    backends["admin-superset"].cockpit_acceptance_close = async (...args: unknown[]) => {
      ctxOf(args);
      return planCockpitAcceptanceClose(backends);
    };
    // Mothership close 母舰收尾总核 (2026-12-23): top verdict
    // over cockpit/package/revenue-sample/copy closing faces.
    // Read-only, price=null, sellable=0, deployed=false.
    backends["admin-superset"].mothership_close = async (...args: unknown[]) => {
      ctxOf(args);
      return planMothershipClose(backends);
    };
    // All-development close 全部开发收尾核查 (2026-12-23): dev
    // faces pass + deploy honest not-ready; deploy only after
    // all-dev-done + helmsman nod. Read-only, price=null.
    backends["admin-superset"].all_development_close = async (...args: unknown[]) => {
      ctxOf(args);
      return planAllDevelopmentClose(backends);
    };
    // All-development acceptance 全部开发验收 (2026-12-23): one
    // verdict over close/mothership-final/progress/revenue-total;
    // deploy only after all-dev-done + nod. Read-only, price=null.
    backends["admin-superset"].all_development_acceptance = async (...args: unknown[]) => {
      ctxOf(args);
      return planAllDevelopmentAcceptance(backends);
    };
    // Cockpit+membership FINAL acceptance 驾驶舱会员收尾总验收
    // (2026-12-23): one verdict over cockpit final + package
    // 定版 + copy final + deploy blockers honest. Read-only,
    // price=null, deployed=false, can_deploy=false.
    backends["admin-superset"].cockpit_membership_final_acceptance = async (...args: unknown[]) => {
      ctxOf(args);
      return planCockpitMembershipFinalAcceptance(backends);
    };
    // Mothership final acceptance 母舰总验收 (2026-12-23): top
    // verdict over close/income-sample/package-copy/progress.
    // Read-only, price=null, sellable=0, deployed=false.
    backends["admin-superset"].mothership_final_acceptance = async (...args: unknown[]) => {
      ctxOf(args);
      return planMothershipFinalAcceptance(backends);
    };
    // Cockpit closing-stage acceptance 收尾阶段验收 (2026-12-23):
    // mothership close + cockpit-membership final + deploy total
    // one stage verdict, deploy only after all dev done.
    // Read-only, price=null, deployed=false, can_deploy=false.
    backends["admin-superset"].cockpit_closing_stage_acceptance = async (...args: unknown[]) => {
      ctxOf(args);
      return planCockpitClosingStageAcceptance(backends);
    };
    // Membership+cockpit close check 会员系统与驾驶舱UI收尾核查
    // (2026-12-23): membership operational ops + cockpit UI ops
    // whitelist-wired and injected, closing faces agree.
    // Read-only, price=null, sellable=0, deployed=false.
    backends["admin-superset"].membership_cockpit_close_check = async (...args: unknown[]) => {
      ctxOf(args);
      return planMembershipCockpitCloseCheck(backends);
    };
    // Cockpit close-total acceptance 收尾总验收 (2026-12-23):
    // closing-stage + mothership-final + package-close one total
    // verdict. Read-only, price=null, deployed=false.
    backends["admin-superset"].cockpit_close_total_acceptance = async (...args: unknown[]) => {
      ctxOf(args);
      return planCockpitCloseTotalAcceptance(backends);
    };
    // Mothership acceptance closeout 母舰验收收尾 (2026-12-23):
    // final + deploy-total + package-total one closing verdict,
    // deploy honestly blocked. Read-only, price=null.
    backends["admin-superset"].mothership_acceptance_closeout = async (...args: unknown[]) => {
      ctxOf(args);
      return planMothershipAcceptanceCloseout(backends);
    };
    // Mothership total acceptance 母舰验收总核 (2026-12-23):
    // closeout + all-dev + membership-cockpit + membership-close
    // true-run one total verdict. Read-only, price=null.
    backends["admin-superset"].mothership_total_acceptance = async (...args: unknown[]) => {
      ctxOf(args);
      return planMothershipTotalAcceptance(backends);
    };
    // Cockpit close grand acceptance 收尾大总核 (2026-12-23):
    // close-total + membership-close + membership-cockpit check
    // one grand verdict. Read-only, price=null, deployed=false.
    backends["admin-superset"].cockpit_close_grand_acceptance = async (...args: unknown[]) => {
      ctxOf(args);
      return planCockpitCloseGrandAcceptance(backends);
    };
  }
  // Progress record acceptance 进展记录验收 (2026-12-23): one
  // verdict over six-stage membership ledger + five-stage total
  // record + alignment + package pending, assembled backends.
  // Read-only, price=null, deployed=false.
  if (backends["membership-switch"]) {
    backends["membership-switch"].progress_record_acceptance = async (...args: unknown[]) => {
      ctxOf(args);
      return planProgressRecordAcceptance(backends);
    };
    backends["membership-switch"].membership_close = async (...args: unknown[]) => {
      ctxOf(args);
      return planMembershipClose(backends);
    };
    // Deploy TOTAL acceptance 部署总验收 (2026-12-23): cockpit
    // final + package final + progress alignment + deploy
    // acceptance one verdict. Read-only, price=null, no deploy.
    backends["admin-superset"]!.deploy_total_acceptance = async (...args: unknown[]) => {
      ctxOf(args);
      return planDeployTotalAcceptance(backends);
    };
  }
  return backends;
}
