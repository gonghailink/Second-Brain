// Membership narrow-route handlers (mother-internal).
//
// Helmsman ruling 2026-12-22 19:04-19:08: packages live inside the mother,
// only a line reaches the cockpit; the membership system is never exposed.
// The firewall gate (membership-firewall.ts) admits exactly three routes;
// this core is what sits behind them:
//   GET  /cockpit/api/membership/status   own status only, session-scoped
//   POST /cockpit/api/membership/intent   checkout intent, grants NOTHING
//   POST /cockpit/api/membership/webhook  signed channel callback, the
//                                         only path that may grant
// Fail-closed throughout: no priced catalogue entry or no enabled channel
// means intent refuses (503), an unconfigured webhook refuses (503), and
// price stays null until pricing is decided. Entitlement issuance itself
// lives in the payment layer injected here; this core never grants.
import type { CockpitSession } from "./cockpit-gate-core";
import {
  isMembershipPath,
  MembershipRateLimiter,
  MEMBERSHIP_PREFIX,
  MEMBERSHIP_ROUTES,
  parseMembershipIntentBody,
  readBodyCappedBytes,
  validateIntentBody,
} from "./membership-firewall";
import { RESERVED_SWITCHES } from "./membership-tier-switch-core";
import { createMemberOrder, type MemberContractConfig, type MemberPeriod } from "./member-contract-core";
import { shadowMemberPayWire, type PayWireResult } from "./member-pay-wire-core";

function maxBodyBytes(kind: string): number {
  return MEMBERSHIP_ROUTES.find((r) => r.kind === kind)?.maxBodyBytes ?? 0;
}

// Source text can carry a lone surrogate inside the length
// bounds (a JSON "\ud800" escape is legal bytes, an upstream
// slice can split an astral character): every downstream
// UTF-8 encoding silently rewrites it to U+FFFD, so the
// cockpit would render tampered text the source never held.
// Status verdict identity fields are producer-closed sets and
// already exclude it; the free-text faces (tasks, catalogue
// labels/state, intent packageId) are the remaining hole.
// Reject the whole face, never strip-and-pretend.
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

export interface MembershipCatalogueEntry {
  packageId: string;
  features: readonly string[];
  /** null until pricing is decided; a null price can never check out. */
  price: number | null;
}

export interface MembershipRouteDeps {
  /** membership-switch can_use, session-scoped by the backend itself. */
  canUse: (feature: string, session: CockpitSession) => Promise<unknown>;
  /** Batch can_use: one entitlement read for the whole feature set.
   *  Status used to loop canUse per feature — five latest-entitlement
   *  D1 queries per status call at its 60/min brake. Production
   *  wiring always supplies this; absent only in unit tests. */
  canUseMany?: (
    features: readonly string[],
    session: CockpitSession,
  ) => Promise<Record<string, unknown>>;
  features: readonly string[];
  catalogue: readonly MembershipCatalogueEntry[];
  /** Catalogue unique source: tier-config derived plan face. Absent = closed. */
  loadCatalogue?: () => Promise<unknown>;
  /** Member contract core config (unique source: tier config +
   *  switch config). When supplied, intent is judged by
   *  createMemberOrder — sellable/charging/pricing refusals from
   *  the contract face, never bypassed by the route face.
   *  Production wiring always supplies this; absent only in
   *  unit tests of the route core in isolation. */
  loadContract?: () => Promise<MemberContractConfig | null>;
  /** Enabled payment channel names only (env hot-plug); never secrets. */
  enabledChannels: readonly string[];
  /** Payment layer: verify signature over the raw body. Absent = closed. */
  verifyWebhook?: (rawBody: Uint8Array, signature: string) => Promise<boolean>;
  /** Payment layer: apply a verified event (idempotent there). */
  applyWebhook?: (rawBody: string) => Promise<{ applied: boolean }>;
  newIntentId?: () => string;
  /** Clock for intent expiry; injectable for tests. */
  nowMs?: () => number;
  /** Intent lifetime; a stale intent must never be paid against.
   *  Invalid (non-positive/non-finite) fails closed at mint. */
  intentTtlMs?: number;
  /** Per-user intent brake; injectable for tests. Default: shared
   *  per-isolate limiter, 10 intents/minute/session user. The gate's
   *  per-IP brake alone lets one account behind many IPs (or one NAT
   *  starving many accounts) create checkout intents unbounded once
   *  pricing opens; the session user is the accountable key. */
  intentLimiter?: { check(key: string): boolean };
  /** Per-user status brake; injectable for tests. Default: shared
   *  per-isolate limiter, 60 status reads/minute/session user. Status
   *  fans out to one canUse backend read per feature, so the gate's
   *  per-IP brake alone lets one account rotating IPs hammer the
   *  entitlement backend (D1 reads) unbounded; the session user is
   *  the accountable key, same as intent. */
  statusLimiter?: { check(key: string): boolean };
  /** Re-read the account row and return the effective session (role from
   *  the row), or null when suspended/removed/missing. The cockpit
   *  session is a 7-day login snapshot: without this, a frozen account
   *  keeps reading membership status and creating checkout intents, and
   *  a demoted admin keeps the snapshot role can_use treats as
   *  admin-superset direct — the ticket face already re-reads the row
   *  at mint time, the membership face must not trust the snapshot
   *  either. Production wiring always supplies this; absent only in
   *  unit tests of the core in isolation. */
  resolveEffectiveSession?: (
    session: CockpitSession,
  ) => Promise<CockpitSession | null>;
  /** Own tasks only, session-scoped by the backend itself. Absent =
   *  honest empty list (skeleton), never fabricated tasks. */
  listTasks?: (
    session: CockpitSession,
  ) => Promise<readonly { id: string; title: string; status: string }[]>;
  /** Per-user tasks brake; default shared 60/min like status. */
  tasksLimiter?: { check(key: string): boolean };
}

// Task rows come from an injected source: never pass them
// through raw. Extra fields (owner ids, internals) are
// stripped, and a malformed or duplicate row fails the
// whole face closed (503) instead of rendering fake tasks.
function sanitizeTasks(raw: unknown): { id: string; title: string; status: string }[] | null {
  if (!Array.isArray(raw) || raw.length > 200) return null;
  const seen = new Set<string>();
  const out: { id: string; title: string; status: string }[] = [];
  for (const row of raw) {
    if (!row || typeof row !== "object") return null;
    const r = row as Record<string, unknown>;
    const id = typeof r.id === "string" ? r.id.trim() : "";
    const title = typeof r.title === "string" ? r.title.trim() : "";
    const status = typeof r.status === "string" ? r.status.trim() : "";
    if (!id || id.length > 128 || seen.has(id)) return null;
    if (!title || title.length > 200) return null;
    if (!status || status.length > 64) return null;
    if (hasLoneSurrogate(id) || hasLoneSurrogate(title) ||
      hasLoneSurrogate(status)) return null;
    seen.add(id);
    out.push({ id, title, status });
  }
  return out;
}

// Catalogue rows come from an injected source: never pass them
// through raw. A polluted/regressed source must not tell the
// cockpit sellable=1 / purchasable / reserved switches open
// while the outer face honestly says sellable=0. Whitelist
// fields, four tiers in order, reserved switches never listed;
// any malformed row fails the whole face closed (503).
const CATALOGUE_TIERS = ["free", "entry", "medium", "advanced"] as const;
// Switch names are snake_case identifiers everywhere else
// (intent entry, tier-switch config): one shared shape.
const FEATURE_NAME_RE = /^[a-z][a-z0-9_]{0,63}$/;
function pick(r: Record<string, unknown>, keys: readonly string[]) {
  const out: Record<string, unknown> = {};
  for (const k of keys) if (k in r) out[k] = r[k];
  return out;
}
function nonNegIntOrNull(v: unknown): boolean {
  return v === null || (typeof v === "number" && Number.isInteger(v) && v >= 0);
}
function sanitizeCatalogue(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const c = raw as Record<string, unknown>;
  if (c.sellable !== 0 || c.purchasable !== false || c.price !== null) return null;
  if (!Array.isArray(c.tiers) || c.tiers.length !== CATALOGUE_TIERS.length) return null;
  const invalidConfig = c.config_valid === false;
  const tiers: Record<string, unknown>[] = [];
  for (let i = 0; i < CATALOGUE_TIERS.length; i++) {
    const row = c.tiers[i];
    if (!row || typeof row !== "object" || Array.isArray(row)) return null;
    const t = row as Record<string, unknown>;
    if (t.tier !== CATALOGUE_TIERS[i]) return null;
    if (t.price !== null || t.purchasable !== false) return null;
    // Price face must be settleable, same calibre as the intent
    // gate and tier-config producer: free is 0 (or null on an
    // invalid config), a paid tier is null (unpriced) or a
    // positive integer within the pay-organ cap. A paid tier
    // at 0 or over 99,999,999 cents passed this face while
    // intent refused it pricing_not_set — catalogue and
    // checkout naming different truths.
    if ("price_cents" in t && t.price_cents !== null &&
      !(typeof t.price_cents === "number" &&
        Number.isInteger(t.price_cents) &&
        (i === 0
          ? t.price_cents === 0
          : t.price_cents > 0 && t.price_cents <= 99_999_999)))
      return null;
    // Quota face must be a shape the tier-config producer can
    // emit: safe integers only (1e21 is an integer float64 but
    // loses precision as a stored quota), storage positive,
    // and the data-source identity (free fixed 0, entry a
    // finite count >=1, medium/advanced null=unlimited or
    // >=1). On an invalid config every quota is null (checked
    // again below); a null storage/device/group quota beside
    // a valid/absent validity claim is a shape no producer
    // emits, and the cockpit would render it as real.
    for (const q of ["storage_quota_bytes", "iot_device_quota", "group_quota", "data_source_quota"]) {
      if (!(q in t)) continue;
      const v = t[q];
      if (invalidConfig) {
        if (v !== null) return null;
      } else if (q === "data_source_quota") {
        if (i === 0 ? v !== 0
          : i === 1 ? !(Number.isSafeInteger(v) && (v as number) >= 1)
          : !(v === null || (Number.isSafeInteger(v) && (v as number) >= 1)))
          return null;
      } else if (!Number.isSafeInteger(v) ||
        (q === "storage_quota_bytes" ? (v as number) <= 0 : (v as number) < 0))
        return null;
    }
    if (!Array.isArray(t.features) || t.features.length > 64) return null;
    const seen = new Set<string>();
    for (const f of t.features) {
      // Shape, not just trim/dup: an uppercase or hyphenated
      // reserved variant ("Matrix", "matrix-group-chat") evaded
      // the exact reserved check and listed a reserved switch
      // on the cockpit catalogue face, and an unbounded string
      // rode the face unchecked. Same identifier shape the
      // intent entry already enforces.
      if (typeof f !== "string" || !FEATURE_NAME_RE.test(f) || seen.has(f))
        return null;
      if (RESERVED_SWITCHES.has(f)) return null;
      seen.add(f);
    }
    // Scalar face fields are type-checked and rebuilt, never
    // copied raw: a polluted source row carrying an object (or
    // a toJSON) in label/state/band would serialize a nested
    // sellable=1/charging=true face under the honest outer
    // sellable=0. Malformed scalar = whole face closed (503).
    for (const k of ["label_zh", "audience_zh"])
      if (k in t && (typeof t[k] !== "string" || !(t[k] as string).trim() ||
        (t[k] as string).length > 64 ||
        hasLoneSurrogate(t[k] as string))) return null;
    if ("anchor_is_final_price" in t && t.anchor_is_final_price !== false)
      return null;
    let band: { low: number; high: number } | null | undefined;
    if ("candidate_anchor_band_usd_monthly" in t) {
      const b = t.candidate_anchor_band_usd_monthly;
      if (b === null) band = null;
      else if (b && typeof b === "object" && !Array.isArray(b)) {
        const { low, high } = b as Record<string, unknown>;
        if (typeof low !== "number" || typeof high !== "number" ||
          !Number.isFinite(low) || !Number.isFinite(high) ||
          low < 0 || high < low) return null;
        band = { low, high };
      } else return null;
    }
    const clean = pick(t, ["tier", "label_zh", "audience_zh", "storage_quota_bytes",
      "iot_device_quota", "group_quota", "data_source_quota",
      "anchor_is_final_price", "price_cents", "price", "purchasable"]);
    clean.features = [...(t.features as string[])];
    if (band !== undefined) clean.candidate_anchor_band_usd_monthly = band;
    if (t.data && typeof t.data === "object" && !Array.isArray(t.data)) {
      const d = t.data as Record<string, unknown>;
      // Nested source_quota follows the same identity as the
      // top-level data_source_quota and must agree with it:
      // the producer derives both from one config value, so a
      // split face (top 1, nested 2 / free nested 5) is two
      // truths in one row.
      if ("source_quota" in d) {
        const v = d.source_quota;
        if (invalidConfig ? v !== null
          : i === 0 ? v !== 0
          : i === 1 ? !(Number.isSafeInteger(v) && (v as number) >= 1)
          : !(v === null || (Number.isSafeInteger(v) && (v as number) >= 1)))
          return null;
        if ("data_source_quota" in t && t.data_source_quota !== v)
          return null;
      }
      // Data entitlement identity is producer-fixed per tier
      // (planPackageFourTier): type checks alone let a polluted
      // free row claim api:true / an all-data mode, and the
      // cockpit would display a data entitlement the contract
      // never grants that tier. Present fields must name the
      // tier's own mode/selective/api truth, absent stays absent.
      const dataIdentity = [
        { mode: "headline_shallow", selective_single_buy: false, api: false },
        { mode: "choose_one_source", selective_single_buy: false, api: false },
        { mode: "iot_data_selective_single_buy", selective_single_buy: true, api: false },
        { mode: "all_data_by_category_single_buy_api", selective_single_buy: true, api: true },
      ][i];
      if ("mode" in d && d.mode !== dataIdentity.mode) return null;
      for (const k of ["selective_single_buy", "api"] as const)
        if (k in d && d[k] !== dataIdentity[k]) return null;
      clean.data = pick(d, ["mode", "source_quota", "selective_single_buy", "api"]);
    } else if ("data" in t) return null;
    tiers.push(clean);
  }
  // Superset monotonicity, same rule the tier config enforces
  // at write: no numeric (quota or priced price) may shrink
  // up the tiers. An inverted face (advanced storage below
  // free, entry priced above medium) is a catalogue the
  // contract could never have produced. Null data-source
  // quota is unlimited (infinity); unpriced rows are skipped
  // for price order, never treated as 0.
  if (!invalidConfig) {
    for (const q of ["storage_quota_bytes", "iot_device_quota",
      "group_quota", "data_source_quota", "price_cents"]) {
      let last = -Infinity;
      for (const t of tiers) {
        if (!(q in t)) continue;
        const v = t[q];
        if (v === null) {
          if (q === "data_source_quota") last = Infinity;
          continue;
        }
        if (typeof v !== "number" || v < last) return null;
        last = v;
      }
    }
  }
  // Feature superset chain, same rule the tier-switch config
  // enforces at write (supersetOk): catalogue features are the
  // switch overlay, so a higher tier missing a lower tier's
  // feature lists a shrinking bundle the contract would never
  // grant that way — cockpit and contract naming different
  // bundles. Applies on an invalid config too: the overlay is
  // still the switch config, whose chain never breaks.
  for (let i = 1; i < tiers.length; i++) {
    const hi = new Set(tiers[i].features as string[]);
    if ((tiers[i - 1].features as string[]).some((f) => !hi.has(f)))
      return null;
  }
  if ("ok" in c && c.ok !== true) return null;
  if ("state" in c && (typeof c.state !== "string" || !c.state.trim() ||
    c.state.length > 64 || hasLoneSurrogate(c.state))) return null;
  for (const k of ["superset_rule", "config_valid", "all_paid_tiers_priced"])
    if (k in c && typeof c[k] !== "boolean") return null;
  // The priced claim must match the rows: all_paid_tiers_priced
  // true while a paid tier is unpriced (null/absent) tells the
  // cockpit pricing is done when intent would still refuse.
  if (c.all_paid_tiers_priced === true &&
    tiers.slice(1).some((t) =>
      typeof t.price_cents !== "number" || t.price_cents <= 0))
    return null;
  // The validity claim must match the rows too: the producer
  // (planPackageFourTierWithConfig) nulls every price, quota
  // and config_version on an invalid config, so config_valid
  // false beside priced/quota-bearing tiers would let the
  // cockpit display prices from a config already judged
  // invalid — intent judges the contract, never this face.
  if (c.config_valid === false) {
    if (c.all_paid_tiers_priced === true) return null;
    if ("config_version" in c && c.config_version !== null) return null;
    for (const t of tiers) {
      for (const k of ["price_cents", "storage_quota_bytes",
        "iot_device_quota", "group_quota", "data_source_quota"])
        if (k in t && t[k] !== null) return null;
      const d = t.data as Record<string, unknown> | undefined;
      if (d && "source_quota" in d && d.source_quota !== null) return null;
    }
  }
  for (const k of ["config_version", "switch_config_version"])
    if (k in c && !nonNegIntOrNull(c[k])) return null;
  const out = pick(c, ["ok", "state", "superset_rule", "config_version",
    "config_valid", "all_paid_tiers_priced", "switch_config_version",
    "price", "purchasable", "sellable"]);
  out.tiers = tiers;
  return out;
}

// Status verdicts come from an injected can_use source: never
// pass them through raw. A polluted/regressed source must not
// tell the cockpit a reserved switch (matrix/call/
// strategist_api/matrix_social/matrix_group_chat) is allowed,
// invent extra features, drop wanted ones, or leak internal
// fields. Exactly the wanted keys, boolean allowed, feature
// echo matching, price null; any malformed verdict fails the
// whole face closed (503) instead of rendering fake switches.
function sanitizeStatusFeatures(
  wanted: readonly string[],
  raw: unknown,
): Record<string, Record<string, unknown>> | null {
  if (wanted.length > 128) return null;
  for (const f of wanted) {
    if (typeof f !== "string" || !f || f !== f.trim() || f.length > 64)
      return null;
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const map = raw as Record<string, unknown>;
  if (Object.keys(map).length !== wanted.length) return null;
  const out: Record<string, Record<string, unknown>> = {};
  for (const feature of wanted) {
    if (!(feature in map)) return null;
    const v = map[feature];
    if (!v || typeof v !== "object" || Array.isArray(v)) return null;
    const r = v as Record<string, unknown>;
    if (typeof r.allowed !== "boolean") return null;
    if (RESERVED_SWITCHES.has(feature) && r.allowed) return null;
    if ("feature" in r && r.feature !== feature) return null;
    if ("price" in r && r.price !== null) return null;
    for (const k of ["reason", "tier", "membership_tier", "paid_term_state"])
      if (k in r && (typeof r[k] !== "string" || !(r[k] as string).trim() ||
        (r[k] as string).length > 128)) return null;
    // Identity fields are producer-closed sets, not free text:
    // membership_tier is one of the four tiers and
    // paid_term_state only rides an allowed tier-switch verdict
    // in free/active/expiring/grace (resolveTierSwitchGrant).
    // Type checks alone let allowed=true beside
    // paid_term_state="ended" — the tasks face reads the same
    // sanitizer, so an ended term would unlock task titles —
    // or an invented tier the catalogue never sold.
    if ("membership_tier" in r &&
      !(CATALOGUE_TIERS as readonly string[]).includes(r.membership_tier as string))
      return null;
    if ("paid_term_state" in r &&
      !["free", "active", "expiring", "grace"].includes(r.paid_term_state as string))
      return null;
    // Reason/tier are producer-closed too (canUseVerdict /
    // reservedOffGate), and each names its allowed truth:
    // type checks alone let allowed=true beside
    // reason="switch_off"/"off_reserved" or tier="advanced"
    // (the locked shapes), or an invented reason/tier no
    // producer emits — cockpit and contract naming different
    // verdicts, tasks face reading the same allowed.
    const reasonAllowed: Record<string, boolean> = {
      admin_superset_no_membership_gate: true,
      tier_switch_auto_open: true,
      off_reserved: false,
      unknown_feature: false,
      switch_off: false,
      entitlement_expired: false,
    };
    if ("reason" in r &&
      (!(r.reason as string in reasonAllowed) ||
        reasonAllowed[r.reason as string] !== r.allowed))
      return null;
    const tierAllowed: Record<string, boolean> = {
      basic_free: true,
      advanced_entitlement: true,
      tier_switch: true,
      advanced: false,
    };
    if ("tier" in r &&
      (!(r.tier as string in tierAllowed) ||
        tierAllowed[r.tier as string] !== r.allowed))
      return null;
    // Fields are producer combos, not free mix-and-match
    // (canUseVerdict): membership_tier/paid_term_state ride
    // only the tier-switch verdict, as a pair; quota rides
    // only an entitlement grant; the admin/reserved/unknown
    // reasons carry no tier identity at all. Per-field checks
    // alone let a locked verdict display an advanced active
    // membership, a basic verdict claim tier-switch opening,
    // or a locked face carry a grant quota — cockpit and
    // contract naming different verdicts again.
    const hasMembership = "membership_tier" in r;
    const hasPaidState = "paid_term_state" in r;
    if (hasMembership !== hasPaidState) return null;
    if (hasMembership && r.tier !== "tier_switch") return null;
    if (r.tier === "tier_switch" && !hasMembership) return null;
    if (r.reason === "tier_switch_auto_open" &&
      r.tier !== "tier_switch") return null;
    if ("quota" in r && r.tier !== "advanced_entitlement")
      return null;
    if ((r.reason === "admin_superset_no_membership_gate" ||
      r.reason === "off_reserved" ||
      r.reason === "unknown_feature") && "tier" in r)
      return null;
    // Expiry is a producer combo too: canUseVerdict emits
    // expires_at only on an entitlement grant (epoch ms or
    // null) and a tier-switch verdict (paid-term ISO string
    // or null). Shape checks alone let a basic/admin/locked/
    // reserved verdict carry a future expiry the cockpit
    // could render as a paid term, and let the two producer
    // shapes swap faces. Absent stays absent.
    if ("expires_at" in r) {
      if (r.tier === "advanced_entitlement") {
        if (typeof r.expires_at === "string") return null;
      } else if (r.tier === "tier_switch") {
        if (typeof r.expires_at === "number") return null;
      } else return null;
    }
    // Two producer shapes name the same expiry: an entitlement
    // grant carries epoch ms, a tier-switch verdict carries the
    // paid term's ISO string. Accepting only the number made
    // every paid member's status (and task_center) face fail
    // closed 503. Normalize both to epoch ms on this face;
    // anything else (bad/impossible ISO, boolean, object) is
    // a malformed verdict, never a guessed expiry.
    let expiresAt: number | null | undefined;
    if ("expires_at" in r) {
      const v = r.expires_at;
      if (v === null) expiresAt = null;
      // Numeric form gets the same bound as the ISO form
      // (<=2100): a fractional or 1e21 epoch is a shape no
      // producer emits and loses precision as a stored expiry.
      else if (typeof v === "number" && Number.isSafeInteger(v) &&
        v >= 0 && v <= 4_102_444_800_000)
        expiresAt = v;
      else if (typeof v === "string") {
        const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.exec(v);
        if (!m) return null;
        const [y, mo, da, h, mi, se] = m.slice(1, 7).map(Number);
        const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
        if (y < 2000 || y > 2100 || mo < 1 || mo > 12 || da < 1 ||
          da > days || h > 23 || mi > 59 || se > 59) return null;
        if (m[8] !== "Z") {
          const oh = Number(m[8].slice(1, 3)), om = Number(m[8].slice(4, 6));
          if (oh > 14 || om > 59 || (oh === 14 && om !== 0)) return null;
        }
        const t = Date.parse(v);
        if (Number.isNaN(t)) return null;
        expiresAt = t;
      } else return null;
    }
    // Allowed must agree with the expiry it carries: an
    // entitlement grant only allows while expires_at is null
    // or future, and an active/expiring paid term is unexpired
    // by definition (account-record paidState). Shape checks
    // alone let allowed=true beside a long-past expiry — the
    // tasks face reads this same sanitizer, so an expired
    // grant would unlock task titles. Grace (宽限内仍可用)
    // and free (no paid term; a stale expiry may ride) are
    // the two producer states that legitimately allow past
    // the named expiry.
    if (r.allowed && typeof expiresAt === "number" &&
      expiresAt <= Date.now() &&
      r.paid_term_state !== "grace" && r.paid_term_state !== "free")
      return null;
    if ("quota" in r && r.quota !== null &&
      !(Number.isSafeInteger(r.quota) && (r.quota as number) >= 0))
      return null;
    out[feature] = pick(r, ["allowed", "feature", "reason", "tier",
      "membership_tier", "paid_term_state", "quota", "price"]);
    if (expiresAt !== undefined) out[feature].expires_at = expiresAt;
    if (!("feature" in out[feature])) out[feature].feature = feature;
    if (!("price" in out[feature])) out[feature].price = null;
  }
  return out;
}

// Intent catalogue entries come from injected config: never trust
// them raw. A polluted/regressed entry must not put a reserved
// switch (matrix/call/strategist_api/matrix_social/
// matrix_group_chat — never sellable) on a priced checkout intent,
// smuggle duplicate/blank/non-string features into the cockpit
// face, or hide an ambiguous duplicate packageId behind
// first-wins. Exactly one well-formed entry, whitelisted fields
// only; anything else fails closed. Unknown package stays 404,
// a malformed catalogue is 503 — the two are not the same lie.
const INTENT_FEATURE_RE = FEATURE_NAME_RE;
function sanitizeIntentEntry(
  catalogue: unknown,
  packageId: string,
): MembershipCatalogueEntry | "unknown" | null {
  if (!Array.isArray(catalogue) || catalogue.length > 256) return null;
  let found: MembershipCatalogueEntry | null = null;
  for (const row of catalogue) {
    if (!row || typeof row !== "object" || Array.isArray(row)) return null;
    const e = row as Record<string, unknown>;
    if (typeof e.packageId !== "string" || !e.packageId ||
      e.packageId !== e.packageId.trim() || e.packageId.length > 128 ||
      hasLoneSurrogate(e.packageId))
      return null;
    if (e.packageId !== packageId) continue;
    if (found) return null; // duplicate packageId: ambiguous price
    for (const k of Object.keys(e))
      if (k !== "packageId" && k !== "features" && k !== "price") return null;
    if (!Array.isArray(e.features) || e.features.length > 64) return null;
    const seen = new Set<string>();
    for (const f of e.features) {
      if (typeof f !== "string" || !INTENT_FEATURE_RE.test(f) ||
        seen.has(f) || RESERVED_SWITCHES.has(f)) return null;
      seen.add(f);
    }
    if (e.price !== null && typeof e.price !== "number") return null;
    found = {
      packageId: e.packageId,
      features: [...(e.features as string[])],
      price: e.price as number | null,
    };
  }
  return found ?? "unknown";
}

const defaultIntentLimiter = new MembershipRateLimiter(10);
const defaultStatusLimiter = new MembershipRateLimiter(60);
const defaultTasksLimiter = new MembershipRateLimiter(60);

/** Payment channels the mother actually knows how to settle. The env
 *  hot-plug list is operator-typed: a typo or a stale name must not be
 *  reflected to the cockpit as an open channel, and once pricing opens
 *  an intent must never be created against a channel with no verifier /
 *  apply path behind it. Unknown names are dropped (fail-closed), known
 *  names deduped in env order; adding a channel means registering it
 *  here together with its verifier, not just typing it into env. */
export const KNOWN_PAYMENT_CHANNELS: ReadonlySet<string> = new Set([
  "stripe",
  "usdt",
  "alipay",
  "paypal",
]);

export function sanitizeEnabledChannels(
  channels: unknown,
): string[] {
  // The env hot-plug list is operator-typed and injected: a
  // non-array, an oversized list, or non-string rows must fail
  // closed (no channel), never crash the status/intent face
  // with a raw.trim TypeError surfacing as an opaque 500.
  if (!Array.isArray(channels) || channels.length > 64) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of channels) {
    if (typeof raw !== "string") continue;
    const name = raw.trim().toLowerCase();
    if (!KNOWN_PAYMENT_CHANNELS.has(name) || seen.has(name)) continue;
    seen.add(name);
    out.push(name);
  }
  return out;
}

function json(status: number, body: unknown): Response {
  // Hard face at the single exit: every membership response —
  // success, refusal, webhook — carries sellable=0/charging=false
  // until James rules first charge. A regressed handler body
  // claiming sellable=1/charging=true is overridden here, never
  // echoed to cockpit or payment channel as truth.
  const faced =
    body && typeof body === "object" && !Array.isArray(body)
      ? { ...(body as Record<string, unknown>), sellable: 0, charging: false }
      : body;
  return new Response(JSON.stringify(faced), {
    status,
    headers: {
      "content-type": "application/json",
      "cache-control": "private, no-store",
    },
  });
}

export function isMembershipRoute(pathname: string): boolean {
  return isMembershipPath(pathname);
}

/** Webhook: no cockpit session exists for a payment channel, so this runs
 *  before the session gate. Unsigned traffic never enters; a signed call
 *  against an unconfigured channel fails closed, never fake-applies. */
export async function handleMembershipWebhook(
  request: Request,
  deps: MembershipRouteDeps,
): Promise<Response> {
  const signature =
    request.headers.get("stripe-signature") ?? request.headers.get("x-signature");
  if (!signature || !signature.trim()) {
    return json(401, { ok: false, error: "unsigned_webhook" });
  }
  if (!deps.verifyWebhook || !deps.applyWebhook) {
    return json(503, { ok: false, error: "payment_channel_closed" });
  }
  // Measure the actual stream: a missing/lying content-length must not
  // let an unbounded body into signature verification.
  // Verify over the exact signed bytes, never a decoded string: lossy
  // UTF-8 decoding collapses distinct byte sequences (U+FFFD) and would
  // check the HMAC over bytes the channel never signed.
  const rawBytes = await readBodyCappedBytes(request, maxBodyBytes("webhook"));
  if (rawBytes === null) return json(413, { ok: false, error: "body_too_large" });
  // Only an exact boolean true opens the only granting path: a
  // polluted/regressed verifier returning a truthy non-boolean
  // ("yes", 1, an object) is a failed verification, never a pass.
  let verified: unknown = false;
  try {
    verified = await deps.verifyWebhook(rawBytes, signature);
  } catch {
    verified = false;
  }
  if (verified !== true) return json(401, { ok: false, error: "bad_signature" });
  let rawBody: string;
  try {
    rawBody = new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(rawBytes);
  } catch {
    return json(400, { ok: false, error: "bad_encoding" });
  }
  // Apply failure is fail-closed and retryable: a private 503 (channel
  // retries, idempotency there absorbs the replay), never an unhandled
  // throw surfacing as an opaque 500 without the private/no-store face.
  let result: unknown;
  try {
    result = await deps.applyWebhook(rawBody);
  } catch {
    return json(503, { ok: false, error: "payment_apply_failed" });
  }
  // A malformed apply result (null, a string, non-boolean applied)
  // is the same retryable failure, never an unhandled throw or a
  // non-boolean applied echoed back to the channel as truth.
  if (
    !result || typeof result !== "object" || Array.isArray(result) ||
    typeof (result as { applied?: unknown }).applied !== "boolean"
  ) {
    return json(503, { ok: false, error: "payment_apply_failed" });
  }
  return json(200, { ok: true, applied: (result as { applied: boolean }).applied });
}

/** Status + intent: session already gate-approved by cockpit-auth. */
export async function handleMembershipSessionRoute(
  request: Request,
  url: URL,
  session: CockpitSession,
  deps: MembershipRouteDeps,
): Promise<Response | null> {
  const path = url.pathname.toLowerCase();
  const isStatus = path === `${MEMBERSHIP_PREFIX}/status` && request.method === "GET";
  const isIntent = path === `${MEMBERSHIP_PREFIX}/intent` && request.method === "POST";
  const isTasks = path === `${MEMBERSHIP_PREFIX}/tasks` && request.method === "GET";
  const isCatalogue = path === `${MEMBERSHIP_PREFIX}/catalogue` && request.method === "GET";
  if (!isStatus && !isIntent && !isTasks && !isCatalogue) return null;

  // Per-user brake BEFORE the account-row re-read below: that re-read is
  // itself a backend (D1) read, so a brake checked after it protects
  // can_use but leaves the users-row read hammerable by one valid
  // session rotating IPs past the gate's per-IP brake. The key is the
  // session-bound userId (identity fixed at login); role/frozen truth
  // still comes from the row re-read, never the snapshot.
  const limiter = isIntent
    ? (deps.intentLimiter ?? defaultIntentLimiter)
    : isTasks
      ? (deps.tasksLimiter ?? defaultTasksLimiter)
      : (deps.statusLimiter ?? defaultStatusLimiter);
  // Only an exact boolean true passes the brake: a polluted/
  // regressed limiter returning a truthy non-boolean ("yes", 1,
  // an object) must not wave traffic past the per-user brake into
  // the account-row re-read, and a throwing brake fails closed
  // private 503, never an unhandled 500. Honest false is the 429.
  let brake: unknown;
  try {
    brake = limiter.check(session.userId);
  } catch {
    return json(503, { ok: false, error: "membership_backend_unavailable" });
  }
  if (brake === false) {
    return json(429, { ok: false, error: "rate_limited" });
  }
  if (brake !== true) {
    return json(503, { ok: false, error: "membership_backend_unavailable" });
  }

  // Effective session from the account row, never the login snapshot:
  // frozen/removed accounts get nothing, demoted admins lose the
  // snapshot role before can_use sees it. Resolver fault fails closed.
  // The re-read may only refresh the role of the SAME account: a
  // polluted/regressed resolver returning another userId, a role
  // outside admin|member, or a later expiry must not become an
  // identity swap or a session extension — fail closed before any
  // entitlement read, and strip extra fields before can_use.
  let effective = session;
  if (deps.resolveEffectiveSession) {
    let resolved: CockpitSession | null;
    try {
      resolved = await deps.resolveEffectiveSession(session);
    } catch {
      return json(503, { ok: false, error: "membership_backend_unavailable" });
    }
    if (!resolved) return json(403, { ok: false, error: "account_frozen" });
    const r = resolved as unknown as Record<string, unknown>;
    if (
      typeof resolved !== "object" || Array.isArray(resolved) ||
      r.userId !== session.userId ||
      (r.role !== "admin" && r.role !== "member") ||
      r.exp !== session.exp
    ) {
      return json(503, { ok: false, error: "membership_backend_unavailable" });
    }
    effective = { userId: session.userId, role: r.role, exp: session.exp };
  }

  if (isCatalogue) {
    if (!deps.loadCatalogue) {
      return json(503, { ok: false, error: "catalogue_closed", sellable: 0, price: null });
    }
    let catalogue: unknown;
    try {
      catalogue = await deps.loadCatalogue();
    } catch {
      return json(503, { ok: false, error: "catalogue_unavailable", sellable: 0, price: null });
    }
    const clean = sanitizeCatalogue(catalogue);
    if (clean === null) {
      return json(503, { ok: false, error: "catalogue_unavailable", sellable: 0, price: null });
    }
    return json(200, { ok: true, catalogue: clean, sellable: 0, price: null });
  }

  if (isStatus) {
    let features: Record<string, unknown> = {};
    try {
      // Dedupe before fan-out: a duplicated feature name in config must
      // not multiply backend reads per status call. The batch read
      // resolves every advanced feature in one entitlement query;
      // the per-feature loop is the unit-test fallback only.
      const wanted = [...new Set(deps.features)];
      if (deps.canUseMany) {
        features = await deps.canUseMany(wanted, effective);
      } else {
        for (const feature of wanted) {
          features[feature] = await deps.canUse(feature, effective);
        }
      }
    } catch {
      // Backend fault must not surface as an unhandled 500 or a partial
      // feature map the panel could misread as lit/locked truth.
      return json(503, { ok: false, error: "membership_backend_unavailable" });
    }
    const cleanFeatures = sanitizeStatusFeatures(
      [...new Set(deps.features)], features);
    if (cleanFeatures === null) {
      return json(503, { ok: false, error: "membership_backend_unavailable" });
    }
    return json(200, {
      ok: true,
      user_id: effective.userId,
      role: effective.role,
      features: cleanFeatures,
      channels: sanitizeEnabledChannels(deps.enabledChannels),
      price: null,
      // Same hard face as catalogue/intent: status must never be
      // readable as sellable/charging while first charge is gated.
      sellable: 0,
      charging: false,
    });
  }

  if (isTasks) {
    // Membership switch decides: task_center off locks the face
    // fail-closed (empty + locked), never leaks titles.
    let verdict: unknown;
    try {
      verdict = await deps.canUse("task_center", effective);
    } catch {
      return json(503, { ok: false, error: "membership_backend_unavailable" });
    }
    // Same honest gate as the status face: a verdict for another
    // feature, a priced verdict, a non-boolean allowed, or a bare
    // boolean is a malformed backend answer (503, titles never
    // listed), never an unlock. Honest allowed=false stays locked.
    const cleanVerdict = sanitizeStatusFeatures(
      ["task_center"], { task_center: verdict });
    if (cleanVerdict === null)
      return json(503, { ok: false, error: "membership_backend_unavailable" });
    if (!cleanVerdict.task_center.allowed)
      return json(200, { ok: true, locked: true, tasks: [], sellable: 0, charging: false });
    let tasks: readonly { id: string; title: string; status: string }[] = [];
    if (deps.listTasks) {
      let raw: unknown;
      try {
        raw = await deps.listTasks(effective);
      } catch {
        return json(503, { ok: false, error: "membership_backend_unavailable" });
      }
      const clean = sanitizeTasks(raw);
      if (clean === null)
        return json(503, { ok: false, error: "membership_backend_unavailable" });
      tasks = clean;
    }
    return json(200, { ok: true, locked: false, tasks, sellable: 0, charging: false });
  }

  if (isIntent) {
    const rawBytes = await readBodyCappedBytes(request, maxBodyBytes("intent"));
    if (rawBytes === null) return json(413, { ok: false, error: "body_too_large" });
    let body: { package_id?: unknown; period?: unknown };
    try {
      // Fatal UTF-8: the default decoder collapses every invalid
      // byte sequence to U+FFFD, so distinct wire bytes would
      // parse as the same package_id and could mint against a
      // replacement-char catalogue entry the client never named.
      const parsed = parseMembershipIntentBody(
        new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(rawBytes),
      );
      if (parsed === undefined) return json(400, { ok: false, error: "bad_json" });
      body = parsed as typeof body;
    } catch {
      return json(400, { ok: false, error: "bad_json" });
    }
    // Second layer behind the gate: strict whitelist, unknown fields
    // refused rather than ignored, so a future payment-layer field can
    // never be smuggled in through the cockpit line.
    const invalid = validateIntentBody(body);
    if (invalid) return json(400, { ok: false, error: invalid });
    const packageId = body.package_id as string;
    // Period validated by the firewall whitelist; default month
    // keeps old cockpit clients working unchanged.
    const period = (body.period ?? "month") as MemberPeriod;
    // Idempotency key segments must be unambiguous: a raw userId
    // containing ":" (cleanId allows it) makes the colon-joined
    // key parse back to the wrong user/package downstream and
    // can collide across accounts at the payment organ. Encode
    // the user segment (plain ids unchanged, ":" -> %3A, "%" ->
    // %25, injective); an encoded key beyond the organ limit
    // fails closed instead of minting an unreconcilable intent.
    const idempotencyKey =
      `intent:${encodeURIComponent(effective.userId)}:${packageId}:${period}`;
    if (idempotencyKey.length > 200) {
      return json(503, {
        ok: false, error: "membership_backend_unavailable", granted: false,
        sellable: 0, charging: false,
      });
    }
    // Contract face judges the order: route catalogue price alone
    // must never mint an intent the member contract would refuse
    // (sellable=0 / charging=false / reserved or hard-off switch
    // in tier). Contract fault fails closed, grants nothing.
    let contractOrder: ReturnType<typeof createMemberOrder> | null = null;
    let payWire: PayWireResult | null = null;
    if (deps.loadContract) {
      let contract: MemberContractConfig | null;
      try {
        contract = await deps.loadContract();
      } catch {
        contract = null;
      }
      if (!contract) {
        return json(503, { ok: false, error: "contract_closed", granted: false });
      }
      contractOrder = createMemberOrder(contract, {
        userId: effective.userId,
        tier: packageId,
        period,
        idempotencyKey,
      });
      if (!contractOrder.ok) {
        const status = contractOrder.reason === "unknown_tier" ? 404 : 503;
        return json(status, {
          ok: false, error: contractOrder.reason, granted: false,
        });
      }
      // Payment organ shadow wire on the true intent chain: the
      // contract order must reconcile with the stripeflare organ
      // request (amount/currency/idempotency) before any intent
      // is minted. Shadow only — sellable stays 0 on the wire,
      // charging stays false, nothing is charged here.
      payWire = shadowMemberPayWire(contract, {
        userId: effective.userId,
        tier: packageId,
        period,
        idempotencyKey,
      });
      if (!payWire.ok) {
        return json(503, {
          ok: false, error: payWire.reason, granted: false,
          sellable: 0, charging: false,
        });
      }
    }
    let entry = sanitizeIntentEntry(deps.catalogue, packageId);
    if (entry === "unknown" && contractOrder?.ok) {
      // Production catalogue face is empty; contract catalog is
      // the unique source, package_id is the tier id.
      entry = {
        packageId,
        features: [...contractOrder.switches],
        price: contractOrder.amountCents,
      };
    }
    if (entry === "unknown")
      return json(404, { ok: false, error: "unknown_package" });
    if (entry === null)
      return json(503, { ok: false, error: "catalogue_unavailable", price: null });
    // Two price sources must agree before minting: the cockpit
    // catalogue face and the member contract (unique source).
    // A drifted catalogue price would show the user one amount
    // while the contract/pay-organ shadow reconciles another —
    // refuse fail-closed, grant nothing, sellable stays 0.
    if (contractOrder?.ok && entry.price !== null &&
      entry.price !== contractOrder.amountCents) {
      return json(503, {
        ok: false, error: "price_mismatch", granted: false,
        sellable: 0, charging: false,
      });
    }
    // Same for the entitlement face: catalogue features that
    // differ from the contract tier switches would show the
    // user one bundle while payment grants another.
    if (contractOrder?.ok &&
      (entry.features.length !== contractOrder.switches.length ||
        !contractOrder.switches.every((sw) => entry.features.includes(sw)))) {
      return json(503, {
        ok: false, error: "features_mismatch", granted: false,
        sellable: 0, charging: false,
      });
    }
    // Pricing undecided or no channel hot-plugged in: refuse, grant nothing.
    // A non-null price is not automatically a sane price: a catalogue
    // misconfiguration (0 / negative / NaN / Infinity) must fail closed
    // the same way, never mint a free or nonsense checkout intent.
    // Price is cents: fractional cents cannot settle at the pay
    // organ, and an absurd catalogue value (typo extra zeros)
    // must fail closed at the same organ cap the shadow wire
    // enforces (99,999,999 cents) instead of minting an intent
    // no channel can reconcile.
    if (
      entry.price === null ||
      !Number.isInteger(entry.price) ||
      entry.price <= 0 ||
      entry.price > 99_999_999
    ) {
      return json(503, { ok: false, error: "pricing_not_set", price: null });
    }
    const channels = sanitizeEnabledChannels(deps.enabledChannels);
    if (channels.length === 0) {
      return json(503, { ok: false, error: "payment_channel_closed" });
    }
    // The intent id is the checkout identity the cockpit and the
    // payment layer reconcile on: a mint returning blank, a
    // non-string, whitespace/control-laden or oversized id, or
    // throwing, must fail closed — never a 201 carrying an
    // unreconcilable identity, never an unhandled 500.
    let intentId: unknown;
    try {
      intentId = (deps.newIntentId ?? (() => crypto.randomUUID()))();
    } catch {
      intentId = null;
    }
    const cleanIntentId =
      typeof intentId === "string" ? intentId.trim() : "";
    if (!/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/.test(cleanIntentId)) {
      return json(503, {
        ok: false, error: "membership_backend_unavailable", granted: false,
      });
    }
    // Reconciliation face: cockpit and the payment organ dedupe on
    // the same idempotency key the contract/shadow wire used, and
    // the intent carries an expiry so a stale checkout page can
    // never be paid against after prices/switches move. A broken
    // clock or TTL fails closed — never a 201 without expiry.
    const ttlMs = deps.intentTtlMs ?? 30 * 60 * 1000;
    let nowMs: unknown;
    try {
      nowMs = (deps.nowMs ?? Date.now)();
    } catch {
      nowMs = null;
    }
    // TTL is bounded too: an unbounded/misconfigured lifetime
    // (e.g. 1e20) overflows Date and throws on toISOString, and
    // a multi-year intent defeats the stale-checkout guard.
    // Checkout intents live at most 24h; beyond that fail closed.
    // The clock itself is bounded the same way: a far-future
    // nowMs (1e16) overflows Date and throws RangeError on
    // toISOString — an unhandled 500 with no sellable face —
    // and a stale epoch clock mints an intent already expired
    // decades ago. Sane wall-clock window or fail closed.
    if (
      typeof nowMs !== "number" || !Number.isFinite(nowMs) ||
      nowMs < 946_684_800_000 || nowMs > 4_102_444_800_000 ||
      !Number.isFinite(ttlMs) || ttlMs <= 0 || ttlMs > 24 * 60 * 60 * 1000 ||
      !Number.isFinite(nowMs + ttlMs)
    ) {
      return json(503, {
        ok: false, error: "membership_backend_unavailable", granted: false,
      });
    }
    return json(201, {
      ok: true,
      intent_id: cleanIntentId,
      idempotency_key: idempotencyKey,
      expires_at: new Date(nowMs + ttlMs).toISOString(),
      package_id: entry.packageId,
      period,
      // Amount face on every mint, contract or catalogue-only:
      // entry.price is the validated integer-cents amount (and
      // equals the contract amount whenever a contract judged
      // it — drift refused above), so the cockpit confirmation
      // and the payment organ reconcile on one named amount,
      // never a blank the panel fills from a stale catalogue.
      amount_cents: entry.price,
      features: entry.features,
      channel: channels[0],
      granted: false,
      // Hard face on every minted intent, contract or not: the
      // cockpit must never read a 201 as sellable/charging.
      sellable: 0,
      charging: false,
      ...(contractOrder && contractOrder.ok
        ? {
            currency: contractOrder.currency,
            organ: contractOrder.organ,
            card: contractOrder.card,
            ...(payWire && payWire.ok
              ? {
                  pay_organ: payWire.request.organ,
                  pay_shadow: true,
                  pay_reconciled: true,
                }
              : {}),
          }
        : {}),
    });
  }

  return null;
}
