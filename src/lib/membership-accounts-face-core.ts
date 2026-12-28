// Member accounts column (会员信息账号栏目 2026-12-27):
// admin/internal-bus face listing every member account with
// tier, expiry and switch activation status. Rows are
// injected from membership single source; this core never
// re-derives entitlement. Non-admin gets nothing (external
// boundary; internal trusted seats use gw bus direct).
import { RESERVED_SWITCHES } from "./membership-tier-switch-core";
import { sliceWholeChars } from "../text/chunk";
// Source text carrying a lone surrogate (JSON "\ud800" escape or an
// upstream slice) is silently rewritten to U+FFFD by any UTF-8
// encoding downstream: a lone-surrogate account id collides with
// the replacement-char id, and name/feature text renders as text
// the member never had. Identity rows are skipped whole (never
// stripped into a colliding id); display text falls to null.
function hasLoneSurrogate(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = s.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return true;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return true;
  }
  return false;
}
// Own-enumerable snapshot, read once: an inherited or hidden
// role:"admin" must not impersonate an admin session nobody
// authenticated (this face lists every member account), row /
// switch / page fields inherited or behind accessors read as
// absent, and accessor properties are never invoked.
function ownData(obj: unknown, key: string): unknown {
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) return undefined;
  const d = Object.getOwnPropertyDescriptor(obj, key);
  return d && d.enumerable && "value" in d ? d.value : undefined;
}
function cleanCode(v: unknown, max: number): string | null {
  return typeof v === "string" && v.length >= 1 && v.length <= max
    && !hasLoneSurrogate(v) && !/[\u0000-\u001f\u007f]/.test(v) ? v : null;
}
const cleanText = (v: unknown, max: number): string | null =>
  typeof v === "string" && v.trim() && v.trim().length <= max
    && !hasLoneSurrogate(v.trim()) ? v.trim() : null;
export type MemberAccountRow = {
  account_id?: unknown; name?: unknown; tier?: unknown; tier_zh?: unknown;
  expires_at?: unknown; grace_until?: unknown; switches?: unknown;
  tier_switches?: unknown;
};
// Tier-filter scan over ALL members in chunks: a fixed scan
// cap would make members past the cap unreachable by tier
// filter while has_more stayed true forever (empty pages).
// Keep fetching chunks until offset+limit+1 matches are found
// (one extra proves has_more) or the source is exhausted.
export const MEMBER_STATUS_FILTERS = ["active", "inactive", "grace", "expired"] as const;
export type MemberStatusFilter = typeof MEMBER_STATUS_FILTERS[number];
// One status derivation for the column and the status-filter
// scan: active/inactive/grace/expired from expiry+grace+switches.
export function memberAccountStatus(
  expiresAt: string | null, graceUntil: string | null,
  switchOnCount: number, nowMs: number,
): MemberStatusFilter {
  // Unparseable dates are no date at all: NaN comparisons are
  // always false, which silently read as "not expired".
  const expMs = expiresAt ? Date.parse(expiresAt) : NaN;
  const graceMs = graceUntil ? Date.parse(graceUntil) : NaN;
  const expired = Number.isFinite(expMs) && expMs <= nowMs;
  if (expired && Number.isFinite(graceMs) && graceMs > nowMs) return "grace";
  if (expired) return "expired";
  return switchOnCount > 0 ? "active" : "inactive";
}
export const MEMBER_STATUS_ZH: Record<MemberStatusFilter, string> = {
  active: "已开通", inactive: "未开通", grace: "宽限中", expired: "已到期",
};
export async function scanMatches<T>(
  fetchChunk: (scanOffset: number, chunkSize: number) => Promise<T[]>,
  matchOf: (user: T) => Promise<boolean>,
  offset: number,
  limit: number,
  chunkSize: number = 500,
): Promise<{ users: T[]; has_more: boolean; scanned: number }> {
  const off = Number.isFinite(offset) ? Math.max(0, Math.floor(offset)) : 0;
  const lim = Number.isFinite(limit) ? Math.max(1, Math.floor(limit)) : 50;
  const chunk = Number.isFinite(chunkSize)
    ? Math.min(1000, Math.max(1, Math.floor(chunkSize))) : 500;
  const need = off + lim + 1;
  const matched: T[] = [];
  let scanOffset = 0;
  let scanned = 0;
  while (matched.length < need) {
    const rows = await fetchChunk(scanOffset, chunk);
    if (!Array.isArray(rows) || rows.length === 0) break;
    for (const user of rows.slice(0, chunk)) {
      scanned += 1;
      if (await matchOf(user)) {
        matched.push(user);
        if (matched.length >= need) break;
      }
    }
    if (rows.length < chunk) break;
    scanOffset += chunk;
  }
  return {
    users: matched.slice(off, off + lim),
    has_more: matched.length > off + lim,
    scanned,
  };
}
export async function scanTierMatches<T>(
  fetchChunk: (scanOffset: number, chunkSize: number) => Promise<T[]>,
  tierOf: (user: T) => Promise<string | null | undefined>,
  tierFilter: string,
  offset: number,
  limit: number,
  chunkSize: number = 500,
) {
  return scanMatches(fetchChunk, async (u) => await tierOf(u) === tierFilter,
    offset, limit, chunkSize);
}
export function planMemberAccountsFace(
  session: { userId: string; role: string },
  rows: MemberAccountRow[] = [],
  nowMs: number = Date.now(),
  page: { offset?: unknown; limit?: unknown; has_more?: unknown; query?: unknown; tier_filter?: unknown; status_filter?: unknown } = {},
) {
  const snap = {
    userId: cleanCode(ownData(session, "userId"), 128),
    role: cleanCode(ownData(session, "role"), 32),
  };
  if (snap.role !== "admin" || !snap.userId) {
    return { ok: false as const, reason: "admin_only", accounts: [], price: null, sellable: 0 };
  }
  // Row honesty: injected rows are not trusted beyond shape.
  // Duplicate account rows double-counted a member in total and
  // tier summary; a duplicate switch feature counted both on
  // and off; an unknown tier still displayed its injected
  // tier_zh (gold tier shown as 高级）; unparseable expiry/grace
  // strings rendered as real dates. First row/feature wins,
  // tier name derives from the four-tier whitelist only, bad
  // dates stay null.
  const TIER_ZH: Record<string, string> = {
    free: "免费", entry: "入门", medium: "中级", advanced: "高级",
  };
  const seenAccounts = new Set<string>();
  const now = Number.isFinite(nowMs) ? nowMs : Date.now();
  const ownRows = (Array.isArray(rows) ? rows : []).map((r) => ({
    account_id: ownData(r, "account_id"), name: ownData(r, "name"),
    tier: ownData(r, "tier"), expires_at: ownData(r, "expires_at"),
    grace_until: ownData(r, "grace_until"),
    switches: ownData(r, "switches"), tier_switches: ownData(r, "tier_switches"),
  }));
  const accounts = ownRows
    .filter((r) => {
      if (!r || typeof r.account_id !== "string") return false;
      const id = r.account_id.trim();
      if (!id || id.length > 128 || hasLoneSurrogate(id)
        || seenAccounts.has(id)) return false;
      seenAccounts.add(id);
      return true;
    })
    .map((r) => {
      const sw = Array.isArray(r.switches)
        ? r.switches.slice(0, 128).map((x: any) => ({
            feature: ownData(x, "feature"), on: ownData(x, "on"),
          })) : [];
      const seenFeatures = new Set<string>();
      const switches = sw
        .filter((s: any) => {
          if (!s || typeof s.feature !== "string" || !s.feature.trim()
            || s.feature.trim().length > 64 || hasLoneSurrogate(s.feature.trim())
            || typeof s.on !== "boolean" || seenFeatures.has(s.feature.trim())) return false;
          seenFeatures.add(s.feature.trim());
          return true;
        })
        .map((s: any) => {
          const feature = s.feature.trim();
          // Reserved switches (matrix/call OFF_RESERVED,
          // strategist_api NEVER_SOLD, matrix_social and
          // matrix_group_chat OFF_RESERVED) are hard
          // closed in every face: an injected on=true row must
          // never display opened or make the member active.
          const reserved = RESERVED_SWITCHES.has(feature);
          const on = !reserved && s.on;
          return { feature, on, reserved,
            state_zh: reserved ? "预留关闭" : on ? "已开通" : "未开通" };
        });
      const on = switches.filter((s) => s.on).length;
      const validDate = (v: unknown) =>
        typeof v === "string" && Number.isFinite(Date.parse(v)) ? v : null;
      const expires = validDate(r.expires_at);
      const grace = validDate(r.grace_until);
      const status = memberAccountStatus(expires, grace, on, now);
      const tier = typeof r.tier === "string" && Object.hasOwn(TIER_ZH, r.tier) ? r.tier : null;
      return {
        account_id: (r.account_id as string).trim(),
        name: cleanText(r.name, 256),
        tier,
        tier_zh: tier ? TIER_ZH[tier] : "档位未知",
        expires_at: expires,
        grace_until: grace,
        status,
        status_zh: MEMBER_STATUS_ZH[status],
        switch_on_count: on,
        switch_off_count: switches.length - on,
        switches,
        // Canvas-saved switches for this member's tier, injected
        // from member-center single source; absent stays null.
        tier_switches: Array.isArray(r.tier_switches)
          ? [...new Set(r.tier_switches.slice(0, 128)
              .filter((f: any) => typeof f === "string" && f.trim().length > 0
                && f.trim().length <= 64 && !hasLoneSurrogate(f.trim()))
              .map((f: string) => f.trim())
              .filter((f: string) => !RESERVED_SWITCHES.has(f)))]
          : null,
      };
    })
    .sort((a, b) => a.account_id.localeCompare(b.account_id));
  const tier_summary = ["free", "entry", "medium", "advanced"].map((tier) => ({
    tier, count: accounts.filter((a) => a.tier === tier).length,
  }));
  const pageSnap = {
    offset: ownData(page, "offset"), limit: ownData(page, "limit"),
    has_more: ownData(page, "has_more"), query: ownData(page, "query"),
    tier_filter: ownData(page, "tier_filter"),
    status_filter: ownData(page, "status_filter"),
  };
  const offset = typeof pageSnap.offset === "number" && Number.isFinite(pageSnap.offset)
    ? Math.max(0, Math.floor(pageSnap.offset)) : 0;
  const limit = typeof pageSnap.limit === "number" && Number.isFinite(pageSnap.limit)
    ? Math.max(1, Math.floor(pageSnap.limit)) : accounts.length;
  const hasMore = pageSnap.has_more === true;
  // Whole-char cap: a raw slice(0, 128) splits an astral pair
  // straddling the bound and echoes a lone surrogate as the
  // search text; a query already carrying one echoes null.
  const query = typeof pageSnap.query === "string" && pageSnap.query.trim()
    && !hasLoneSurrogate(pageSnap.query.trim())
    ? sliceWholeChars(pageSnap.query.trim(), 128) : null;
  const tierFilter = ["free", "entry", "medium", "advanced"].includes(pageSnap.tier_filter as string)
    ? pageSnap.tier_filter as string : null;
  const statusFilter = (MEMBER_STATUS_FILTERS as readonly string[]).includes(pageSnap.status_filter as string)
    ? pageSnap.status_filter as string : null;
  return {
    ok: true as const, scope: "admin_panel", accounts, tier_summary,
    total: accounts.length, offset, limit, has_more: hasMore, query, tier_filter: tierFilter, status_filter: statusFilter,
    next_offset: hasMore ? offset + accounts.length : null,
    active_count: accounts.filter((a) => a.status === "active").length,
    inactive_count: accounts.filter((a) => a.status === "inactive").length,
    grace_count: accounts.filter((a) => a.status === "grace").length,
    expired_count: accounts.filter((a) => a.status === "expired").length,
    price: null, sellable: 0, charging: false,
  };
}
