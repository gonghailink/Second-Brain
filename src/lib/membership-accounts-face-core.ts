// Member accounts column (会员信息账号栏目 2026-12-27):
// admin/internal-bus face listing every member account with
// tier, expiry and switch activation status. Rows are
// injected from membership single source; this core never
// re-derives entitlement. Non-admin gets nothing (external
// boundary; internal trusted seats use gw bus direct).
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
export async function scanTierMatches<T>(
  fetchChunk: (scanOffset: number, chunkSize: number) => Promise<T[]>,
  tierOf: (user: T) => Promise<string | null | undefined>,
  tierFilter: string,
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
      if (await tierOf(user) === tierFilter) {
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
export function planMemberAccountsFace(
  session: { userId: string; role: string },
  rows: MemberAccountRow[] = [],
  nowMs: number = Date.now(),
  page: { offset?: unknown; limit?: unknown; has_more?: unknown; query?: unknown; tier_filter?: unknown } = {},
) {
  if (!session || session.role !== "admin") {
    return { ok: false as const, reason: "admin_only", accounts: [], price: null, sellable: 0 };
  }
  const accounts = (Array.isArray(rows) ? rows : [])
    .filter((r) => r && typeof r.account_id === "string" && r.account_id.length > 0)
    .map((r) => {
      const sw = Array.isArray(r.switches) ? r.switches : [];
      const switches = sw
        .filter((s: any) => s && typeof s.feature === "string" && typeof s.on === "boolean")
        .map((s: any) => ({ feature: s.feature, on: s.on, state_zh: s.on ? "已开通" : "未开通" }));
      const on = switches.filter((s) => s.on).length;
      const expires = typeof r.expires_at === "string" ? r.expires_at : null;
      const grace = typeof r.grace_until === "string" ? r.grace_until : null;
      const expired = expires ? Date.parse(expires) <= nowMs : false;
      const inGrace = expired && grace ? Date.parse(grace) > nowMs : false;
      return {
        account_id: r.account_id as string,
        name: typeof r.name === "string" && r.name ? r.name : null,
        tier: typeof r.tier === "string" ? r.tier : null,
        tier_zh: typeof r.tier_zh === "string" ? r.tier_zh : "档位未知",
        expires_at: expires,
        grace_until: grace,
        status_zh: inGrace ? "宽限中" : expired ? "已到期" : on > 0 ? "已开通" : "未开通",
        switch_on_count: on,
        switch_off_count: switches.length - on,
        switches,
        // Canvas-saved switches for this member's tier, injected
        // from member-center single source; absent stays null.
        tier_switches: Array.isArray(r.tier_switches)
          ? r.tier_switches.filter((f: any) => typeof f === "string" && f.length > 0)
          : null,
      };
    })
    .sort((a, b) => a.account_id.localeCompare(b.account_id));
  const tier_summary = ["free", "entry", "medium", "advanced"].map((tier) => ({
    tier, count: accounts.filter((a) => a.tier === tier).length,
  }));
  const offset = typeof page.offset === "number" && Number.isFinite(page.offset)
    ? Math.max(0, Math.floor(page.offset)) : 0;
  const limit = typeof page.limit === "number" && Number.isFinite(page.limit)
    ? Math.max(1, Math.floor(page.limit)) : accounts.length;
  const hasMore = page.has_more === true;
  const query = typeof page.query === "string" && page.query.trim()
    ? page.query.trim().slice(0, 128) : null;
  const tierFilter = ["free", "entry", "medium", "advanced"].includes(page.tier_filter as string)
    ? page.tier_filter as string : null;
  return {
    ok: true as const, scope: "admin_panel", accounts, tier_summary,
    total: accounts.length, offset, limit, has_more: hasMore, query, tier_filter: tierFilter,
    next_offset: hasMore ? offset + accounts.length : null,
    active_count: accounts.filter((a) => a.status_zh === "已开通").length,
    grace_count: accounts.filter((a) => a.status_zh === "宽限中").length,
    price: null, sellable: 0, charging: false,
  };
}
