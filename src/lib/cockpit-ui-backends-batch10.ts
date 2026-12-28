// Cockpit membership management panel backend (batch10).
// Membership manages entitlements + data-permission settings; it does not
// replace identity/security gates. Settings are insert-only admin_events
// rows, price stays null, admin is direct-through with no membership gate,
// and forbidden scopes are rejected even for admin.
import type { Env } from "../env";
import type { CockpitSession } from "./cockpit-gate-core";
import type { UiBackends } from "./cockpit-ui-api-core";
import { planRepoProvision } from "./user-repo-provision-core";
import { planDeletionLifecycle } from "./deletion-lifecycle-core";
import { meterCapacityPool } from "./capacity-pool-core";
import { planRegionPricing } from "./region-pricing-core";
import { planPriceFeel } from "./price-feel-core";
import { planTierAccess } from "./tier-access-core";
import { planStorageStickiness } from "./storage-stickiness-core";
import { planPriceAnchor } from "./price-anchor-core";
import { planVirtualShopAds, planMerchantGrant, merchantFeatureOfSku } from "./virtual-shop-ads-core";
import { decideShopAdsAction, validateShopAdsSplit } from "./shop-ads-switch-gate-core";
import { decideReferrerBind, decideReferralCommission, validateReferralShare } from "./referral-commission-core";
import { planMatrixGroupChat } from "./matrix-group-chat-core";
import { planTierPricingTable } from "./tier-pricing-table-core";
import { planTierConfigFace } from "./membership-tier-config-face-core";
import { resolveTierConfig } from "./membership-tier-config-store";
import { resolveTierSwitchConfig } from "./membership-tier-switch-store";
import { resolveFlexiblePricing } from "./membership-flexible-pricing-store";
import { planDataPackGrant, dataPackGrantVerdict, packKeyOfSku, dataPackFeature } from "./membership-data-pack-grant-core";
import type { TierConfig } from "./membership-tier-config-core";
import { planTencentTierFusion, TENCENT_TIER_SWITCHES } from "./tencent-tier-fusion-core";
import { planSellFunctionDataSecret } from "./sell-function-data-secret-core";
import { planGroupQuota } from "./group-quota-core";
import { decideIotDeviceConnect } from "./iot-device-connect-gate-core";
import { decideDataSourceSelect } from "./data-source-quota-gate-core";
import { decideStorageWrite } from "./storage-quota-gate-core";
import { planPackageAlignment } from "./package-alignment-core";
import { planPriceAdjustment } from "./price-adjustment-core";
import { planRootingStickiness } from "./rooting-stickiness-core";
import { planBigFactoryPriceReference } from "./big-factory-price-reference-core";
import { planDataSourceTier } from "./data-source-tier-core";
import { planVanityPrestige } from "./vanity-prestige-core";
import { planPackagePage } from "./package-page-core";
import { planAdvancedTrial, advancedTrialDays } from "./membership-trial-core";
import { parseStoredPayload, validStoredCreatedAt } from "./membership-stored-payload-core";
import { planTrialConversion, TIER_FEATURES } from "./membership-trial-conversion-core";
import { getBillingCountry, resolveBillingCountry, setBillingCountry } from "./membership-billing-country-core";
import { planAccountRecordFace } from "./membership-account-record-face-core";
import { planDataCenterFace } from "./membership-data-center-face-core";
import { planAdminAuditFace } from "./membership-admin-audit-face-core";
import { planMaintenanceInspectionFace } from "./membership-maintenance-inspection-face-core";
import { planCreationCenterFace } from "./membership-creation-center-face-core";
import { planWorksShelfFace } from "./membership-works-shelf-face-core";
import { planCockpitStarfield } from "./cockpit-starfield-core";
import { planCockpitDeepSpace } from "./cockpit-deep-space-core";
import { planCockpitBodyBackdrop } from "./cockpit-body-backdrop-core";
import { planCockpitHoloButton } from "./cockpit-holo-button-core";
import { planCockpitBodyFrame } from "./cockpit-body-frame-core";
import { planCockpitBodyStarmap } from "./cockpit-body-starmap-core";
import { planCockpitHoloInteract } from "./cockpit-holo-interact-core";
import { planCockpitGlowBrain } from "./cockpit-glow-brain-core";
import { planCockpitNeuralSignal } from "./cockpit-neural-signal-core";
import { planCockpitBloomGlow } from "./cockpit-bloom-glow-core";
import { planCockpitFpsGuard } from "./cockpit-fps-guard-core";
import { planCockpitEnLabels } from "./cockpit-en-labels-core";
import { planCockpitMountGuard } from "./cockpit-mount-guard-core";
import { planCockpitEndpointGuard } from "./cockpit-endpoint-guard-core";
import { planCockpitConsoleZero } from "./cockpit-console-zero-core";
import { planCockpitRecurrenceGuard } from "./cockpit-recurrence-guard-core";
import { planCockpitReactorRing } from "./cockpit-reactor-ring-core";
import { planCockpitWaveformBars } from "./cockpit-waveform-bars-core";
import { planCockpitStageColor } from "./cockpit-stage-color-core";
import { planCockpitScanline } from "./cockpit-scanline-core";
import { planCockpitHoloFrameBg } from "./cockpit-holo-frame-bg-core";
import { planCockpitFullscreenNav } from "./cockpit-fullscreen-nav-core";
import { planCockpitReferenceAlign } from "./cockpit-reference-align-core";
import { planCockpitFirstScreenHierarchy } from "./cockpit-first-screen-hierarchy-core";
import { planCockpitDegradedRender } from "./cockpit-degraded-render-core";
import { planCockpitBootSequence } from "./cockpit-boot-sequence-core";
import { planCockpitBodyLightup } from "./cockpit-body-lightup-core";
import { planCockpitBodySound } from "./cockpit-body-sound-core";
import { planCockpitBodyStardust } from "./cockpit-body-stardust-core";
import { planCockpitBodyMotion } from "./cockpit-body-motion-core";
import { planCockpitGlassPanel } from "./cockpit-glass-panel-core";
import { planCockpitHeadParallax } from "./cockpit-head-parallax-core";
import { planCockpitBodyTypography } from "./cockpit-body-typography-core";
import { planCockpitBodyEvolution } from "./cockpit-body-evolution-core";
import { planCockpitBrand } from "./cockpit-brand-core";
import { planCockpitLuxuryTypography } from "./cockpit-luxury-typography-core";
import { planKnowledgeStarmapFace } from "./cockpit-knowledge-starmap-core";
import { planKnowledgeSearch } from "./cockpit-knowledge-search-core";
import { planCockpitMotionLight } from "./cockpit-motion-light-core";
import { planCockpitLuxuryFrame } from "./cockpit-luxury-frame-core";
import { planCockpitHologramBrain } from "./cockpit-hologram-brain-core";
import { planCockpitLeftColumnStatus } from "./cockpit-left-column-status-core";
import { planRightMarketFace } from "./cockpit-right-market-core";
import { planCockpitControlRoomLayout } from "./cockpit-control-room-layout-core";
import { planCockpitOpeningCeremony } from "./cockpit-opening-ceremony-core";
import { planCockpitBodyOpening } from "./cockpit-body-opening-core";
import { planCockpitCursorStardust } from "./cockpit-cursor-stardust-core";
import { planCockpitEmptyNebula } from "./cockpit-empty-nebula-core";
import { planFleetMedalFace } from "./cockpit-fleet-medal-rank-core";
import { planCockpitEvolutionInterface } from "./cockpit-evolution-interface-core";
import { planCockpitVoiceIntentFace } from "./cockpit-voice-intent-core";
import { planCockpitGestureIntentFace } from "./cockpit-gesture-intent-core";
import { planCockpitResponsiveAcceptance } from "./cockpit-responsive-acceptance-core";
import { planCockpitAiAgentIntentFace } from "./cockpit-ai-agent-intent-core";
import { planCockpitEyeIntentFace } from "./cockpit-eye-intent-core";
import { planCockpitUiLanguageFace } from "./cockpit-ui-language-core";
import {
  DOCUMENT_CREATION_ADVANCED_FEATURE, planDocumentCreation,
} from "./membership-document-creation-core";
import {
  DESIGN_CREATION_ADVANCED_FEATURE, planDesignCreation,
} from "./membership-design-creation-core";
import {
  IMAGE_CREATION_ADVANCED_FEATURE, planImageCreation,
} from "./membership-image-creation-core";
import {
  DEV_ADVANCED_KINDS, DEV_ASSISTANT_ADVANCED_FEATURE,
  DEV_BASIC_KINDS, DEV_KIND_ZH, planDevAssistant,
} from "./membership-dev-assistant-core";
import { planMemberCenterFace } from "./membership-member-center-face-core";
import { planMemberAccountsFace, scanMatches, memberAccountStatus, MEMBER_STATUS_FILTERS } from "./membership-accounts-face-core";
import { hasLoneSurrogate, sliceWholeChars } from "../text/chunk";
import { decideGraceAction } from "./membership-grace-readonly-core";
import { planRefundReclaim, refundCoveredByOtherOrder } from "./membership-refund-reclaim-core";
import type { AccountRecordEvent } from "./membership-account-record-core";
import { planUpgradeProration } from "./membership-upgrade-proration-core";
import { buildFiveFaceOverview } from "./five-face-overview-core";
import { buildTaskCenter, TASK_CENTER_FEATURE, type TaskOrder } from "./task-center-core";
import { planSkillCenterFace } from "./membership-skill-center-face-core";
import { planExternalSkillSecurityFace, reviewExternalSkill } from "./external-skill-security-core";
import { decideSkillFusion, loadSkillFusionLedger, planSkillFusionFace } from "./external-skill-fusion-core";
import { planDocTemplateLibraryFace, planDocTemplateApply } from "./membership-doc-template-library-core";
import {
  decideMarketingCopyCreate, planMarketingCopyFace,
  MARKETING_COPY_FEATURE,
} from "./membership-marketing-copy-face-core";
import {
  decideLightupSeen, planLightupFace,
} from "./membership-lightup-moment-core";
import {
  getSoundDesign, planSoundDesignFace, setSoundDesign,
} from "./cockpit-sound-design-core";
import {
  BUSINESS_ASSISTANT_FEATURE, decideBusinessAssistantDispatch,
  planBusinessAssistantFace,
} from "./membership-business-assistant-face-core";
import {
  HEALTH_CENTER_FEATURE, decideHealthCenterRecord,
  planHealthCenterFace,
} from "./membership-health-center-face-core";
import {
  FINANCE_CENTER_FEATURE, decideFinanceCenterRecord,
  planFinanceCenterFace,
} from "./membership-finance-center-face-core";
import {
  THEME_SKINS_FEATURE, decideThemeSkinSelect, planThemeSkinFace,
} from "./cockpit-theme-skin-core";
import { appendAccountRecordEvent, recordMembershipCancel, recordPaidTierGrant, recordRefundDowngrade, recordScheduledDowngrade, recordMembershipRestore } from "./membership-account-record-store";import {
  decideCustomerServiceSubmit, planCustomerServiceFace,
  CUSTOMER_SERVICE_FEATURE,
} from "./membership-customer-service-face-core";
import {
  decideLearningProgress, planLearningCenterFace,
  LEARNING_CENTER_FEATURE,
} from "./membership-learning-center-face-core";
import {
  decideContentReviewDecision, decideContentReviewSubmit,
  planContentReviewFace, CONTENT_REVIEW_FEATURE,
} from "./membership-content-review-face-core";
import { decideSanction, decideAppeal, decideAppealReview, deriveModerationState } from "./membership-moderation-core";
import { decideMembershipCancel } from "./membership-cancel-core";
import { decideMembershipRestore } from "./membership-cancel-restore-core";
import { planPackageDetails } from "./package-details-core";
import { planAnnualTerm } from "./annual-term-core";
import { planPackageRevenueAudit } from "./package-revenue-audit-core";
import { planIncomeAllocationAcceptance } from "./income-allocation-acceptance-core";
import { planRevenueAllocationTotal } from "./revenue-allocation-total-core";
import { planRevenueTotalAcceptance } from "./revenue-total-acceptance-core";
import { planRevenueTrueClose } from "./revenue-true-close-core";
import { planRevenueSameLedger } from "./revenue-same-ledger-core";
import { planRevenueRenewalLedger } from "./revenue-renewal-ledger-core";
import { planRevenueLedgerAcceptance } from "./revenue-ledger-acceptance-core";
import { planRevenueFinalAcceptance } from "./revenue-final-acceptance-core";
import { planPackageCopyAcceptance } from "./package-copy-acceptance-core";
import { planPackageTotalAcceptance } from "./package-total-acceptance-core";
import { planPackageClose } from "./package-close-core";
import { planRevenueFuel } from "./revenue-fuel-core";
import { planBillingPeriodLadder } from "./billing-period-ladder-core";
import { planRenewalPriceLock } from "./renewal-price-lock-core";
import { planPrepaidCashflow } from "./prepaid-cashflow-core";
import { planCashflowSurvival } from "./cashflow-survival-core";
import { planSurvivalCashflowAudit } from "./survival-cashflow-audit-core";
import { planExpiryRenewal } from "./expiry-renewal-core";
import { planTermAcceptance } from "./term-acceptance-core";
import { planPackageFinalAcceptance } from "./package-final-acceptance-core";
import { planPackageRecord } from "./package-record-core";
import { planDevelopmentProgress } from "./development-progress-core";
import { planOldUserLockCopy } from "./old-user-lock-copy-core";
import { planFirstComeCareCopyAudit } from "./first-come-care-copy-audit-core";
import { planPanelDeployChecklist } from "./panel-deploy-checklist-core";
import { planDeployOrderCheck } from "./deploy-order-core";
import { planGenerousDecentCopyAudit } from "./generous-decent-copy-audit-core";
import { planCopyFinalAudit } from "./copy-final-audit-core";
import { planDeployRollbackCheck } from "./deploy-rollback-core";
import { planDeployProbeCheck } from "./deploy-probe-core";
import { planStaticAssetProbeCheck } from "./static-asset-probe-core";
import { planDeployAcceptanceCheck } from "./deploy-acceptance-core";

type Ctx = { session: CockpitSession };
function ctxOf(args: unknown[]): Ctx {
  const last = args[args.length - 1] as Ctx | undefined;
  if (!last?.session?.userId) throw new Error("no_session");
  return last;
}
function str(v: unknown, max = 80): string {
  // Source text carrying a lone surrogate (JSON "\ud800" escape) is
  // not the text its author sent — the first UTF-8 encode downstream
  // rewrites it to U+FFFD — so it reads as empty and each face walks
  // its own invalid/empty reason; the cap cuts whole characters so
  // an astral character straddling it is dropped whole, never split
  // into a lone high surrogate bound for the ledger (batch11 shape).
  if (typeof v !== "string") return "";
  const t = v.trim();
  return hasLoneSurrogate(t) ? "" : sliceWholeChars(t, max);
}
// Identity args are never truncated: str() caps by slicing, so an
// overlong shop/device/source/write-key id used to be cut to its
// 80-char prefix before the dedup read and ledger write — two
// distinct long ids sharing a prefix collided as one duplicate,
// and the truncated identity (never the one named) landed in the
// ledger; a 129-char order id likewise truncated onto an existing
// 128-char order for cancel/referral/payment-event. Overlong or
// lone-surrogate identity reads as absent and the caller refuses
// (batch11 shape); names and free text keep the slicing str().
function idStr(v: unknown, max: number): string {
  if (typeof v !== "string") return "";
  const t = v.trim();
  return t.length <= max && !hasLoneSurrogate(t) ? t : "";
}
function clamp(v: unknown, def: number, max: number): number {
  const n = typeof v === "number" && Number.isFinite(v) ? Math.floor(v) : def;
  return Math.min(Math.max(n, 1), max);
}

// Single source of truth: feature-registry-core (gap3). Re-exported
// here so existing importers keep working; do not re-list features.
export {
  MEMBERSHIP_BASIC_FEATURES,
  MEMBERSHIP_ADVANCED_FEATURES,
} from "./feature-registry-core";
import {
  MEMBERSHIP_BASIC_FEATURES,
  MEMBERSHIP_ADVANCED_FEATURES,
} from "./feature-registry-core";
// Storage tiers (掌舵人 2026-12-23: free 4M is reasonable; basic
// paid gives 1G — users rarely use 1G and CF capacity we buy is
// reusable across users, so 1G is a LOGICAL pooled quota, never
// physically reserved per user; capacity visible so upgrade
// pressure is felt): free = 4MiB one repo; paid
// (storage_expanded) = logical 1GiB pooled, physical segments
// (32MiB single-repo cap, officially verified 2026-12-23) grow
// on demand to at most 32 repos. Constants are mechanism
// defaults, not pricing — price stays null until payment opens.
export const STORAGE_FREE_QUOTA_BYTES = 4 * 1024 * 1024;
export const STORAGE_EXPANDED_QUOTA_BYTES = 1024 * 1024 * 1024;
// Data-paid stacking (掌舵人 2026-12-23: 混加其它数据付费的
// 可以再升容量): basic paid + data paid (data_sale) stacks one
// more tier — advanced logical 10GiB pooled (掌舵人 2026-12-23:
// 高等10G显示大方用户又用不完, same reuse mechanics), data
// alone never expands. Mechanism default, price stays null.
export const STORAGE_DATA_PAID_QUOTA_BYTES = 10 * 1024 * 1024 * 1024;
export const STORAGE_ADVANCED_QUOTA_BYTES = STORAGE_DATA_PAID_QUOTA_BYTES;
export const STORAGE_REPO_CAP_BYTES = 32 * 1024 * 1024;

// Storage consumer faces read the admin-persisted tier config
// (数值配置消费面接线): free/expanded/data quotas derive from
// free/medium/advanced storage_quota_bytes so an admin retune
// takes effect with no release; absent row = defaults (the
// STORAGE_* constants above mirror them), corrupt row = null
// and callers fail closed with no invented quota. price=null.
async function storageTierQuotas(db: Env["DB"]) {
  const { config, source } = await resolveTierConfig(db);
  if (!config || source === "invalid") return null;
  return {
    free: config.tiers.free.storage_quota_bytes,
    expanded: config.tiers.medium.storage_quota_bytes,
    data: config.tiers.advanced.storage_quota_bytes,
    source,
    version: config.version,
  };
}
// Bundle rows (套餐行): mechanism only, sellable=0 until bundle
// selling is opened (CMD027 no mis-sale) — rows render in the
// package area as 暂未开放, price=null, purchasable=false, owned
// only when every member feature is owned (admin direct-through).
export const MEMBERSHIP_BUNDLES = [
  { sku: "bundle_data_charts", members: ["data_sale", "advanced_charts"] },
] as const;
export const MEMBERSHIP_DATA_SCOPES = [
  "own_workspace_read",
  "own_data_export",
  "aggregate_opt_in",
  "advanced_charts",
  "data_sale_catalogue",
] as const;
export const MEMBERSHIP_FORBIDDEN_SCOPES = [
  "gw_bus",
  "brain_body",
  "credentials",
  "user_raw_data",
  "other_user_raw",
  "admin_grant",
  "payment",
  "deploy",
  "delete",
] as const;

export const PENDING_ORDER_TTL_MS = 30 * 60e3; // pending 占位单30分钟未支付自动过期关闭 (docs 骨架同口径)

const BUNDLES = new Set<string>(MEMBERSHIP_BUNDLES.map((b) => b.sku));
const BASIC = new Set<string>(MEMBERSHIP_BASIC_FEATURES);
const ADVANCED = new Set<string>(MEMBERSHIP_ADVANCED_FEATURES);
const SCOPES = new Set<string>(MEMBERSHIP_DATA_SCOPES);
const FORBIDDEN = new Set<string>(MEMBERSHIP_FORBIDDEN_SCOPES);

type EventRow = {
  id: string;
  actor_id: string;
  target_user_id: string;
  workspace_id: string;
  event: string;
  payload: string;
  created_at: number;
};

function parsePayload(raw: string): Record<string, unknown> {
  // Bounded producer-shape parse (same face as latestTrial):
  // an oversized polluted payload must not be parsed whole on
  // every entitlement/shop/device/source/storage read, and a
  // non-object payload reads {} instead of being cast through.
  return parseStoredPayload(raw) ?? {};
}

type EntitlementLatest = { row: EventRow; payload: Record<string, unknown> } | null;

// A案（开关面优先，待指挥官裁定落字后施工）：OFF_RESERVED 全关含
// 管理员，与 entitlement.js:46 matrix_social reservedOff:true 及
// 其判定序一致。宿主未显式传 switchState="on" 时永远关；开关
// 真开另走法律审核+首收裁，本闸不负责开开关。price=null 不变。
export const RESERVED_OFF_FEATURES: ReadonlySet<string> = new Set([
  "matrix_social",
  "matrix_group_chat",
]);

export function reservedOffGate(
  feature: string,
  switchState?: string,
): Record<string, unknown> | null {
  if (RESERVED_OFF_FEATURES.has(feature) && switchState !== "on") {
    return { allowed: false, feature, reason: "off_reserved", price: null };
  }
  return null;
}

// Tier auto-open (会员图纸 付款成功→会员等级→自动开开关，
// 付哪档开哪档，到期退款宽限后收回): the effective tier's
// canvas-saved switches open by tier alone, no per-feature
// grant event needed. Resolved once per batch from the ledger
// face (tier_effective_now + paid_term state) and the switch
// config single source; any read failure resolves null and
// per-feature grants still judge — never invented switches.
export type TierSwitchGrant = {
  tier: string;
  switches: ReadonlySet<string>;
  state: string;
  expires_at: string | null;
} | null;

async function resolveTierSwitchGrant(
  db: Env["DB"],
  session: CockpitSession,
): Promise<TierSwitchGrant> {
  if (session.role === "admin") return null;
  try {
    const record: any = await planAccountRecordFace(
      db as never, session, undefined, new Date().toISOString());
    if (!record?.ok) return null;
    const summary = record.summary ?? {};
    const tier = summary.paid_term?.effective_tier ??
      summary.tier_effective_now ?? summary.tier ?? null;
    const state = summary.paid_term?.state ?? null;
    if (typeof tier !== "string" || !tier) return null;
    // Active/expiring/grace keep switches (宽限后才收回);
    // free opens its own configured switches; expired and
    // unknown fail closed.
    if (!["free", "active", "expiring", "grace"].includes(state)) {
      return null;
    }
    const config = await resolveTierSwitchConfig(db as never);
    const list = config.tiers[tier as keyof typeof config.tiers];
    if (!Array.isArray(list)) return null;
    return {
      tier,
      switches: new Set(list.filter((f) => typeof f === "string")),
      state,
      expires_at: typeof summary.paid_term?.expires_at === "string"
        ? summary.paid_term.expires_at : null,
    };
  } catch {
    return null;
  }
}

function canUseVerdict(
  session: CockpitSession,
  feature: string,
  latest: EntitlementLatest,
  switchState?: string,
  tierGrant: TierSwitchGrant = null,
): Record<string, unknown> {
  const reserved = reservedOffGate(feature, switchState);
  if (reserved) return reserved;
  if (session.role === "admin") {
    return {
      allowed: true,
      feature,
      reason: "admin_superset_no_membership_gate",
      price: null,
    };
  }
  if (BASIC.has(feature)) {
    return { allowed: true, feature, tier: "basic_free", price: null };
  }
  if (!ADVANCED.has(feature)) {
    return { allowed: false, feature, reason: "unknown_feature", price: null };
  }
  // Explicit latest revoke shuts the feature even when the
  // tier would auto-open it; an expired grant does not block
  // the tier switch.
  if (latest?.payload.action === "revoke") {
    return {
      allowed: false, feature, tier: "advanced",
      reason: "switch_off", price: null,
    };
  }
  // Producer expires_at is finite epoch ms or null (no expiry).
  // A polluted string/Infinity/negative value used to read as
  // null-or-forever and grant permanently; only null/absent
  // means no expiry, anything else malformed voids the grant.
  const rawExpiry = latest?.payload.expires_at;
  const expiresAt =
    typeof rawExpiry === "number" && Number.isFinite(rawExpiry) &&
    rawExpiry > 0
      ? rawExpiry
      : null;
  const expiryMalformed =
    rawExpiry !== null && rawExpiry !== undefined && expiresAt === null;
  if (
    latest?.payload.action === "grant" && !expiryMalformed &&
    (expiresAt === null || expiresAt > Date.now())
  ) {
    const rawQuota = latest.payload.quota;
    return {
      allowed: true,
      feature,
      tier: "advanced_entitlement",
      expires_at: expiresAt,
      quota: typeof rawQuota === "number" && Number.isFinite(rawQuota) &&
        rawQuota >= 0
        ? Math.floor(rawQuota)
        : null,
      price: null,
    };
  }
  if (tierGrant?.switches.has(feature)) {
    return {
      allowed: true,
      feature,
      tier: "tier_switch",
      membership_tier: tierGrant.tier,
      paid_term_state: tierGrant.state,
      expires_at: tierGrant.expires_at,
      reason: "tier_switch_auto_open",
      price: null,
    };
  }
  return {
    allowed: false,
    feature,
    tier: "advanced",
    reason:
      latest?.payload.action === "grant" ? "entitlement_expired" : "switch_off",
    price: null,
  };
}

/**
 * Batch can_use for the status/ticket faces (firewall registry:
 * expensive-read brake). Looping can_use paid one latest-entitlement
 * D1 query per advanced feature — five per status call at its
 * 60/min brake, two per ticket mint. One query now takes the latest
 * row per requested advanced feature (same per-feature newest-first
 * rule as latestEntitlement: rowid breaks created_at ties, CASE
 * guards json_extract against a non-JSON payload); admin, basic and
 * unknown verdicts pay no query at all.
 */
export async function membershipCanUseMany(
  env: Env,
  session: CockpitSession,
  features: readonly string[],
): Promise<Record<string, Record<string, unknown>>> {
  const wanted = [...new Set(features.map((f) => str(f)))];
  const advanced =
    session.role === "admin"
      ? []
      : wanted.filter((f) => ADVANCED.has(f));
  const latestByFeature = new Map<string, EntitlementLatest>();
  if (advanced.length) {
    const placeholders = advanced.map(() => "?").join(", ");
    const { results } = await env.DB.prepare(
      `SELECT id, actor_id, target_user_id, workspace_id, event, payload, created_at
         FROM (
           SELECT *, ROW_NUMBER() OVER (
             PARTITION BY CASE WHEN json_valid(payload)
                               THEN json_extract(payload, '$.feature') END
             ORDER BY created_at DESC, rowid DESC
           ) AS rn
             FROM admin_events
            WHERE target_user_id = ? AND event = 'membership_entitlement_set'
              AND CASE WHEN json_valid(payload)
                       THEN json_extract(payload, '$.feature') END IN (${placeholders})
              AND created_at > 0 AND created_at <= ?
         )
        WHERE rn = 1`,
    )
      .bind(session.userId, ...advanced, Date.now() + 60_000)
      .all<EventRow>();
    for (const row of results ?? []) {
      // Future/bad-time rows never decide today's switch: the
      // SQL window excludes them, and this re-check keeps an
      // unwindowed reader from letting a future grant/revoke
      // top the true latest row.
      if (!validStoredCreatedAt(row.created_at)) continue;
      const payload = parsePayload(row.payload);
      const feature = typeof payload.feature === "string" ? payload.feature : "";
      // First row per feature wins: the SQL already keeps rn = 1, and
      // this keeps the verdict newest-first even if a reader ever
      // returns the unwindowed set.
      if (feature && !latestByFeature.has(feature)) {
        latestByFeature.set(feature, { row, payload });
      }
    }
  }
  const tierGrant = advanced.length
    ? await resolveTierSwitchGrant(env.DB, session)
    : null;
  return Object.fromEntries(
    wanted.map((feature) => [
      feature,
      canUseVerdict(
        session, feature, latestByFeature.get(feature) ?? null,
        undefined, tierGrant),
    ]),
  );
}

// Canvas-saved tier switches for member faces: corrupt stored
// row resolves to null (honest absent), never stale invented
// switches and never blocks the whole accounts column.
async function tierSwitchConfigOrNull(db: Env["DB"]) {
  try {
    return await resolveTierSwitchConfig(db);
  } catch {
    return null;
  }
}

export function buildCockpitBackendsBatch10(env: Env): UiBackends {
  const db = env.DB;

  async function writeEvent(
    actorId: string,
    targetUserId: string,
    workspaceId: string,
    event: string,
    payload: Record<string, unknown>,
  ): Promise<string> {
    const id = crypto.randomUUID();
    await db
      .prepare(
        `INSERT INTO admin_events
           (id, actor_id, target_user_id, workspace_id, event, payload, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(id, actorId, targetUserId, workspaceId, event, JSON.stringify(payload), Date.now())
      .run();
    return id;
  }

  // Latest-state config/binding reads share the entitlement
  // time window: a future-dated split/share/bound row must not
  // set today's split, commission rate or referrer. SQL
  // excludes it so the true older row still wins; the JS
  // re-check reads a polluted row as absent.
  async function latestAdminConfigPayload(
    event: "shop_ads_split_set" | "referral_share_set",
  ) {
    const cfg = await db.prepare(
      `SELECT payload, created_at FROM admin_events
        WHERE event = '${event}'
          AND created_at > 0 AND created_at <= ?
        ORDER BY created_at DESC, rowid DESC LIMIT 1`,
    ).bind(Date.now() + 60_000)
      .first<{ payload: string; created_at: number }>();
    return cfg && validStoredCreatedAt(cfg.created_at)
      ? parsePayload(cfg.payload) : undefined;
  }

  async function earliestReferrerId(userId: string) {
    const rows = await db.prepare(
      `SELECT payload, created_at FROM admin_events
        WHERE target_user_id = ? AND event = 'referrer_bound'
          AND created_at > 0 AND created_at <= ?
        ORDER BY created_at ASC, rowid ASC LIMIT 1`,
    ).bind(userId, Date.now() + 60_000)
      .all<{ payload: string; created_at: number }>();
    const row = rows.results?.[0];
    return row && validStoredCreatedAt(row.created_at)
      ? parsePayload(row.payload)["referrer_id"] : undefined;
  }

  async function latestEntitlement(userId: string, feature: string) {
    // Filter by feature in SQL and take only the latest row: a fixed
    // newest-50 window across ALL features silently switches a valid
    // grant off once 50 newer entitlement events (other features, admin
    // changes, payment-apply writes) push it out of the window, and
    // reads 50 rows per can_use to do it. rowid breaks created_at ties
    // (same-millisecond grant/revoke, isolate clock skew) in insertion
    // order. CASE guards json_extract against a non-JSON payload, which
    // must never throw here (same rule as entry_events readers).
    const r = await db
      .prepare(
        `SELECT id, actor_id, target_user_id, workspace_id, event, payload, created_at
           FROM admin_events
          WHERE target_user_id = ? AND event = 'membership_entitlement_set'
            AND CASE WHEN json_valid(payload)
                     THEN json_extract(payload, '$.feature') END = ?
            AND created_at > 0 AND created_at <= ?
          ORDER BY created_at DESC, rowid DESC
          LIMIT 1`,
      )
      .bind(userId, feature, Date.now() + 60_000)
      .first<EventRow>();
    return r && validStoredCreatedAt(r.created_at)
      ? { row: r, payload: parsePayload(r.payload) } : null;
  }

  // Single verdict road for every internal face (会员本体九):
  // tier auto-open switches must judge the same on center
  // faces and sku-owned gates as on can_use — body8 wired
  // only can_use/batch, so a paid tier (or canvas-saved
  // switch) still read switch_off inside the centers.
  // Admin/basic/unknown pay no entitlement or tier query.
  async function verdictFor(session: CockpitSession, feature: string) {
    const gated = session.role !== "admin" && ADVANCED.has(feature);
    const latest = gated
      ? await latestEntitlement(session.userId, feature) : null;
    const tierGrant = gated
      ? await resolveTierSwitchGrant(db, session) : null;
    return canUseVerdict(session, feature, latest, undefined, tierGrant);
  }

  type PendingOrder = {
    id: string; user_id: string; feature_key: string; sku: string;
    status: string; created_at: number;
  };

  // Stored order row rebuild (producer shape): a polluted row
  // (old writer, hand-edited DB) must not act or echo raw — a
  // future-dated pending row used to block ordering that sku
  // forever (fresh window is created_at > now-TTL, the sweep
  // only closes created_at <= cutoff, so it never expired),
  // and my_orders echoed unbounded/lone-surrogate id/sku and
  // arbitrary status strings (UTF-8 encoding silently
  // rewrites lone surrogates to U+FFFD, colliding ids).
  // Producer rows: bounded id/sku/feature, closed status set,
  // epoch-ms created_at not in the future. Anything else is
  // skipped whole, never clamped into place.
  const ORDER_STATUSES = new Set([
    "pending", "cancelled", "expired", "fulfilled", "refunded",
  ]);
  function storedOrderText(v: unknown): string | null {
    return typeof v === "string" && v.length > 0 && v.length <= 128
      && !hasLoneSurrogate(v) ? v : null;
  }
  function rebuildStoredOrder(
    o: unknown, nowMs: number,
  ): PendingOrder | null {
    if (!o || typeof o !== "object" || Array.isArray(o)) return null;
    const r = o as Record<string, unknown>;
    const id = storedOrderText(r.id);
    const sku = storedOrderText(r.sku);
    const feature = storedOrderText(r.feature_key);
    const userId = storedOrderText(r.user_id);
    if (!id || !userId || (!sku && !feature)) return null;
    if (typeof r.status !== "string" || !ORDER_STATUSES.has(r.status)) {
      return null;
    }
    if (!validStoredCreatedAt(r.created_at, nowMs)) return null;
    return {
      id, user_id: userId,
      feature_key: feature ?? sku!, sku: sku ?? feature!,
      status: r.status, created_at: r.created_at,
    };
  }

  // Dedup read (docs skeleton pending dedupe into mother): the
  // caller's own still-fresh pending orders, one bounded query.
  // Stale pending (past the 30-minute TTL, sweep not yet run) does
  // not block a new order and does not mark the package row.
  async function freshPendingBySku(
    userId: string,
  ): Promise<Map<string, PendingOrder>> {
    const nowMs = Date.now();
    const { results } = await db
      .prepare(
        `SELECT id, user_id, feature_key, sku, status, created_at
           FROM membership_orders
          WHERE user_id = ? AND status = 'pending'
            AND created_at > ? AND created_at <= ?
          ORDER BY created_at DESC LIMIT 200`,
      )
      .bind(userId, nowMs - PENDING_ORDER_TTL_MS, nowMs + 60_000)
      .all<PendingOrder>();
    // Latest window + producer-shape rebuild: the old ASC
    // LIMIT 20 oldest window hid newer pending rows behind
    // 20 polluted/flood rows (dedup missed, duplicate order
    // placed), and a future-dated row blocked forever.
    const bySku = new Map<string, PendingOrder>();
    for (const raw of results ?? []) {
      const o = rebuildStoredOrder(raw, nowMs);
      if (!o || o.status !== "pending") continue;
      if (!bySku.has(o.sku)) bySku.set(o.sku, o);
    }
    return bySku;
  }

  // Advanced trial ledger: one row per account ever
  // (membership_trial_grant) is the repeat-prevention truth;
  // grant rows themselves expire via entitlement gate.
  async function latestTrial(userId: string) {
    const { results } = await db
      .prepare(
        `SELECT id, payload, created_at FROM admin_events
          WHERE target_user_id = ? AND event = 'membership_trial_grant'
            AND created_at > 0 AND created_at <= ?
          ORDER BY created_at DESC, rowid DESC LIMIT 1`,
      )
      .bind(userId, Date.now() + 60_000)
      .all<EventRow>();
    const row = results?.[0];
    // Bounded producer-shape parse: a polluted oversized or
    // non-object payload reads {} (row still counts as used
    // for repeat prevention), never an unbounded parse.
    return row && validStoredCreatedAt(row.created_at)
      ? { row, payload: parseStoredPayload(row.payload) ?? {} }
      : null;
  }



  // Moderation ledger read (封号申诉执法): deriveModerationState
  // re-checks producer time in JS, but without a SQL window 500
  // future/text-time polluted rows topped ORDER BY created_at
  // DESC, ate the whole LIMIT and hid the true sanction/appeal
  // history — status read none, sanction ladder restarted from
  // zero, appeal found nothing to appeal. Window in SQL, closed
  // event set instead of LIKE 'moderation_%' (a polluted
  // moderation_future_ban row no longer eats the window either).
  async function moderationRows(target: string) {
    const rows = (await db.prepare(
      `SELECT event, payload, created_at FROM admin_events
        WHERE target_user_id = ?
          AND event IN ('moderation_sanction', 'moderation_appeal',
            'moderation_appeal_review')
          AND created_at > 0 AND created_at <= ?
        ORDER BY created_at DESC, rowid DESC LIMIT 500`,
    ).bind(target, Date.now() + 60_000).all<EventRow>()).results ?? [];
    return rows.filter((r) => validStoredCreatedAt(r.created_at));
  }

  // Grace readonly gate (宽限只读执法): paid term in grace
  // (expiry+7d configurable in ledger core) refuses member
  // writes named grace_readonly, no ledger row; read/export/
  // renew (place_order) stay open. Admin superset direct.
  async function graceWriteRefusal(session: CockpitSession) {
    if (session.role === "admin") return null;
    let rows: AccountRecordEvent[] = [];
    try {
      const r = await db.prepare(
        `SELECT seq, account_id, kind, at, tier, detail_zh, order_ref, expires_at
           FROM membership_account_record_events
          WHERE account_id = ? ORDER BY seq ASC LIMIT 5000`,
      ).bind(session.userId).all<AccountRecordEvent>();
      rows = r.results ?? [];
    } catch {
      // Ledger unreadable is a broken ledger, not "not in
      // grace": returning null here waved member writes
      // through whenever the ledger query failed, undoing
      // the core's fail-closed broken-chain gate. Refuse
      // named, same shape as a grace refusal.
      return { ok: false, allowed: false, action: "write",
        state: null, readonly: true,
        reason: "account_ledger_invalid", price: null,
        purchasable: false };
    }
    const d = decideGraceAction(rows, session.userId,
      new Date().toISOString(), "write");
    return d.allowed ? null : { ok: false, ...d, purchasable: false };
  }

  async function shopAdsAction(action: "open_shop" | "place_ad", args: unknown[]) {
    const { session } = ctxOf(args);
    const graceRefusal = await graceWriteRefusal(session);
    if (graceRefusal) return graceRefusal;
    const id = idStr(args[0], 80);
    if (!id) return { ok: false, reason: action === "open_shop" ? "invalid_shop_id" : "invalid_ad_id", price: null };
    const split = await latestAdminConfigPayload("shop_ads_split_set");
    const v = await membershipCanUseMany(env, session, ["virtual_shop", "virtual_ads"]);
    const decision = decideShopAdsAction({
      action, role: session.role, split,
      entitlements: {
        virtual_shop: v["virtual_shop"]?.allowed === true,
        virtual_ads: v["virtual_ads"]?.allowed === true,
      },
    });
    if (!decision.allowed) {
      return { ok: false, reason: decision.reason, feature: decision.feature ?? null, extra_fee: true, platform_share_pct: decision.platform_share_pct, price: null, purchasable: false };
    }
    const event = action === "open_shop" ? "virtual_shop_opened" : "virtual_ad_placed";
    const key = action === "open_shop" ? "shop_id" : "ad_id";
    const rows = await db.prepare(
      `SELECT payload FROM admin_events WHERE actor_id = ? AND event = ?`,
    ).bind(session.userId, event).all<{ payload: string }>();
    for (const r of rows.results ?? []) {
      if (parsePayload(r.payload)[key] === id) {
        return { ok: true, duplicate: true, [key]: id, feature: decision.feature, extra_fee: true, platform_share_pct: decision.platform_share_pct, merchant_share_pct: decision.merchant_share_pct, price: null, purchasable: false };
      }
    }
    const eventId = await writeEvent(session.userId, session.userId, "", event, {
      [key]: id, feature: decision.feature, extra_fee: true,
      platform_share_pct: decision.platform_share_pct, price: null,
    });
    return { ok: true, [key]: id, event_id: eventId, feature: decision.feature, extra_fee: true, platform_share_pct: decision.platform_share_pct, merchant_share_pct: decision.merchant_share_pct, price: null, purchasable: false };
  }


  return {
    "membership-switch": {
      // Self-named registry face (whitelist gap caught by the
      // cockpit final acceptance reconciliation 2026-12-23:
      // 119/120 injected). Read-only switch registry summary,
      // session-scoped, no DB read, price=null.
      "membership-switch": async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        return {
          ok: true,
          registry: "membership_switches",
          role: session.role,
          admin_direct: session.role === "admin",
          basic_features: [...MEMBERSHIP_BASIC_FEATURES],
          advanced_features: [...MEMBERSHIP_ADVANCED_FEATURES],
          price: null,
          purchasable: false,
        };
      },

      can_use: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const feature = str(args[0]);
        // Data-pack grant face: feature data_pack:<key> reads the
        // same entitlement truth; expiry reclaims (expired grant
        // never allows), refund revoke closes it at once.
        if (feature.startsWith("data_pack:")) {
          const pack = feature.slice("data_pack:".length);
          if (!packKeyOfSku("pack:" + pack)) {
            return { allowed: false, feature, reason: "unknown_feature", price: null };
          }
          if (session.role === "admin") {
            return { allowed: true, feature, pack, reason: "admin_superset_no_membership_gate", price: null };
          }
          const latest = await latestEntitlement(session.userId, feature);
          const v = dataPackGrantVerdict(latest?.payload ?? null, Date.now());
          return {
            allowed: v.state === "active", feature, pack,
            state: v.state, expires_at: v.expires_at,
            reason: v.state === "active" ? "data_pack_grant_active"
              : v.state === "expired" ? "entitlement_expired" : "switch_off",
            price: null,
          };
        }
        const latest =
          session.role !== "admin" && ADVANCED.has(feature)
            ? await latestEntitlement(session.userId, feature)
            : null;
        const tierGrant =
          session.role !== "admin" && ADVANCED.has(feature)
            ? await resolveTierSwitchGrant(db, session)
            : null;
        return canUseVerdict(session, feature, latest, undefined, tierGrant);
      },

      // IoT device-connect gate (掌舵人 2026-12-23: 入门2台/
      // 中级5台/高级多台数值可设置): quota read from the
      // admin-persisted tier config (改台数不发版), connected
      // count from the ledger; same device_id reconnect is
      // idempotent, never double-counted. Corrupt config
      // fails closed. price=null, not deployed.
      connect_device: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const graceRefusal = await graceWriteRefusal(session);
        if (graceRefusal) return graceRefusal;
        const deviceId = idStr(args[0], 80);
        if (!deviceId) return { ok: false, reason: "invalid_device_id", price: null };
        const { config } = await resolveTierConfig(env.DB);
        if (!config) return { ok: false, reason: "tier_config_invalid", price: null };
        const v = await membershipCanUseMany(env, session, [
          "iot_connect", "data_interface", "storage_expanded",
        ]);
        const entitlements = {
          iot_connect: v["iot_connect"]?.allowed === true,
          data_interface: v["data_interface"]?.allowed === true,
          storage_expanded: v["storage_expanded"]?.allowed === true,
        };
        const rows = await db
          .prepare(
            `SELECT payload FROM admin_events
              WHERE actor_id = ? AND event = 'iot_device_connected'`,
          )
          .bind(session.userId)
          .all<{ payload: string }>();
        const connected = new Set<string>();
        for (const r of rows.results ?? []) {
          const id = parsePayload(r.payload)["device_id"];
          if (typeof id === "string" && id && id.length <= 80 &&
              !hasLoneSurrogate(id)) connected.add(id);
        }
        const decision = decideIotDeviceConnect({
          role: session.role, entitlements,
          devices_used: connected.size, config,
        });
        if (connected.has(deviceId)) {
          return {
            ok: true, duplicate: true, device_id: deviceId,
            tier: decision.tier, device_quota: decision.quota,
            devices_used: decision.devices_used, price: null,
          };
        }
        if (!decision.allowed) {
          return {
            ok: false, reason: decision.reason, feature: "iot_connect",
            tier: decision.tier, device_quota: decision.quota,
            devices_used: decision.devices_used, price: null,
          };
        }
        const eventId = await writeEvent(
          session.userId, session.userId, "", "iot_device_connected",
          { device_id: deviceId, tier: decision.tier, device_quota: decision.quota, price: null },
        );
        return {
          ok: true, device_id: deviceId, event_id: eventId,
          tier: decision.tier, device_quota: decision.quota,
          devices_used: decision.devices_used + 1,
          remaining_after: decision.remaining_after, price: null,
        };
      },

      // Data-source quota gate (掌舵人 2026-12-23: 入门选1源/
      // 中级自带源/高级全数据源数值可设置): quota read from
      // the admin-persisted tier config (改数不发版), selected
      // count from the ledger; same source_id+kind reselect is
      // idempotent, never double-counted. Corrupt config
      // fails closed. price=null, not deployed.
      select_data_source: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const graceRefusal = await graceWriteRefusal(session);
        if (graceRefusal) return graceRefusal;
        const sourceId = idStr(args[0], 80);
        const sourceKind = str(args[1], 20);
        if (!sourceId) return { ok: false, reason: "invalid_source_id", price: null };
        const { config } = await resolveTierConfig(env.DB);
        if (!config) return { ok: false, reason: "tier_config_invalid", price: null };
        const v = await membershipCanUseMany(env, session, [
          "iot_connect", "data_interface", "storage_expanded",
        ]);
        const entitlements = {
          iot_connect: v["iot_connect"]?.allowed === true,
          data_interface: v["data_interface"]?.allowed === true,
          storage_expanded: v["storage_expanded"]?.allowed === true,
        };
        const rows = await db
          .prepare(
            `SELECT payload FROM admin_events
              WHERE actor_id = ? AND event = 'data_source_selected'`,
          )
          .bind(session.userId)
          .all<{ payload: string }>();
        const selected = new Set<string>();
        for (const r of rows.results ?? []) {
          const pl = parsePayload(r.payload);
          if (typeof pl["source_id"] === "string" && pl["source_id"] &&
              pl["source_id"].length <= 80 &&
              !hasLoneSurrogate(pl["source_id"]) &&
              (pl["source_kind"] === "own" || pl["source_kind"] === "platform")) {
            selected.add(`${pl["source_kind"]}:${pl["source_id"]}`);
          }
        }
        const decision = decideDataSourceSelect({
          role: session.role, entitlements, source_kind: sourceKind,
          sources_used: selected.size, config,
        });
        if (selected.has(`${sourceKind}:${sourceId}`)) {
          return {
            ok: true, duplicate: true, source_id: sourceId, source_kind: sourceKind,
            tier: decision.tier, source_quota: decision.quota,
            sources_used: decision.sources_used, price: null,
          };
        }
        if (!decision.allowed) {
          return {
            ok: false, reason: decision.reason, feature: "data_interface",
            tier: decision.tier, source_quota: decision.quota,
            sources_used: decision.sources_used, price: null,
          };
        }
        const eventId = await writeEvent(
          session.userId, session.userId, "", "data_source_selected",
          { source_id: sourceId, source_kind: sourceKind, tier: decision.tier, source_quota: decision.quota, price: null },
        );
        return {
          ok: true, source_id: sourceId, source_kind: sourceKind, event_id: eventId,
          tier: decision.tier, source_quota: decision.quota,
          sources_used: decision.sources_used + 1,
          remaining_after: decision.remaining_after, price: null,
        };
      },

      // Storage-quota write gate (四档4M/300M/1G/10G数值可设置,
      // 超额慢速/拒写具名): quota from admin-persisted tier
      // config, bytes used summed from the write ledger; same
      // write_key retry is idempotent, never double-counted.
      // Corrupt config fails closed. price=null, not deployed.
      storage_write: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const graceRefusal = await graceWriteRefusal(session);
        if (graceRefusal) return graceRefusal;
        const writeBytes = args[0];
        const writeKey = idStr(args[1], 80);
        if (!writeKey) return { ok: false, reason: "invalid_write_key", price: null };
        const { config } = await resolveTierConfig(env.DB);
        if (!config) return { ok: false, reason: "tier_config_invalid", price: null };
        const v = await membershipCanUseMany(env, session, [
          "iot_connect", "data_interface", "storage_expanded",
        ]);
        const entitlements = {
          iot_connect: v["iot_connect"]?.allowed === true,
          data_interface: v["data_interface"]?.allowed === true,
          storage_expanded: v["storage_expanded"]?.allowed === true,
        };
        const rows = await db
          .prepare(
            `SELECT payload FROM admin_events
              WHERE actor_id = ? AND event = 'storage_bytes_written'`,
          )
          .bind(session.userId)
          .all<{ payload: string }>();
        let bytesUsed = 0;
        for (const r of rows.results ?? []) {
          const pl = parsePayload(r.payload);
          if (pl["write_key"] === writeKey) {
            return { ok: true, duplicate: true, write_key: writeKey, price: null };
          }
          const b = pl["bytes"];
          if (typeof b === "number" && Number.isSafeInteger(b) && b > 0) bytesUsed += b;
        }
        const decision = decideStorageWrite({
          role: session.role, entitlements,
          bytes_used: bytesUsed, write_bytes: writeBytes, config,
        });
        if (!decision.allowed) {
          return {
            ok: false, reason: decision.reason, tier: decision.tier,
            quota_bytes: decision.quota_bytes, bytes_used: decision.bytes_used,
            remaining_bytes: decision.remaining_bytes, price: null,
          };
        }
        const eventId = await writeEvent(
          session.userId, session.userId, "", "storage_bytes_written",
          { write_key: writeKey, bytes: writeBytes, tier: decision.tier,
            quota_bytes: decision.quota_bytes, throttled: decision.throttled, price: null },
        );
        return {
          ok: true, write_key: writeKey, event_id: eventId,
          tier: decision.tier, quota_bytes: decision.quota_bytes,
          bytes_used: decision.bytes_used_after,
          remaining_bytes: decision.remaining_after,
          throttled: decision.throttled, reason: decision.reason, price: null,
        };
      },

      panel: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const limit = clamp(args[0], 50, 200);
        const users =
          session.role === "admin"
            ? (
                await db
                  .prepare(
                    // Duplicate membership rows must not inflate
                    // the workspace count, and negative/text/
                    // future created_at polluted users must not
                    // sort first and eat the LIMIT window hiding
                    // true members (text sorts above integers).
                    `SELECT u.id AS user_id, u.role AS role, u.suspended AS suspended,
                            COUNT(DISTINCT m.workspace_id) AS workspaces
                       FROM users u
                       LEFT JOIN memberships m ON m.user_id = u.id
                      WHERE u.created_at > 0 AND u.created_at <= ?
                        AND length(u.id) BETWEEN 1 AND 128
                      GROUP BY u.id, u.role, u.suspended
                      ORDER BY u.created_at ASC
                      LIMIT ?`,
                  )
                  .bind(Date.now() + 60_000, limit)
                  .all<{
                    user_id: string;
                    role: string;
                    suspended: number;
                    workspaces: number;
                  }>()
              ).results
            : (
                await db
                  .prepare(
                    `SELECT u.id AS user_id, u.role AS role, u.suspended AS suspended,
                            COUNT(DISTINCT m.workspace_id) AS workspaces
                       FROM users u
                       LEFT JOIN memberships m ON m.user_id = u.id
                      WHERE u.id = ?
                      GROUP BY u.id, u.role, u.suspended`,
                  )
                  .bind(session.userId)
                  .all<{
                    user_id: string;
                    role: string;
                    suspended: number;
                    workspaces: number;
                  }>()
              ).results;
        return {
          panel: "membership_management",
          role: session.role,
          admin_direct: session.role === "admin",
          membership_gate_for_admin: false,
          basic_features: [...MEMBERSHIP_BASIC_FEATURES],
          advanced_features: [...MEMBERSHIP_ADVANCED_FEATURES],
          data_scopes: [...MEMBERSHIP_DATA_SCOPES],
          forbidden_scopes: [...MEMBERSHIP_FORBIDDEN_SCOPES],
          price: null,
          tier: null,
          package: null,
          users,
          scope: session.role === "admin" ? "admin_panel" : "session_user",
        };
      },

      // Cockpit package area (套餐区): the frontend package cards read
      // this face. Single rows plus bundle rows (sellable=0, render
      // as 暂未开放, never purchasable — CMD027 no mis-sale);
      // price=null means purchasable=false and the card shows 价格待定,
      // owned comes from the same entitlement truth as can_use (one
      // batch read), admin is direct-through owned. No order is
      // created here; ordering stays behind the intent face.
      package_area: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const verdicts = await membershipCanUseMany(
          env,
          session,
          MEMBERSHIP_ADVANCED_FEATURES,
        );
        const pendingBySku = await freshPendingBySku(session.userId);
        const packages = MEMBERSHIP_ADVANCED_FEATURES.map((feature) => {
          const owned = verdicts[feature]?.allowed === true;
          const pending = owned ? undefined : pendingBySku.get(feature);
          return {
            sku: feature,
            kind: "single",
            tier: "advanced",
            members: [feature],
            price: null,
            purchasable: false,
            owned,
            has_pending: !!pending,
            pending_order_id: pending?.id ?? null,
            pending_expires_at: pending
              ? pending.created_at + PENDING_ORDER_TTL_MS
              : null,
            state: owned ? "owned" : pending ? "pending" : "price_pending",
            order_blocked: true,
            order_block_code: owned
              ? "already_owned"
              : pending
                ? "ORDER_PENDING_EXISTS"
                : "price_pending",
            order_block_message: owned
              ? "已开通，无需重复下单"
              : pending
                ? "已有待支付订单，不重复下单"
                : "价格待定，暂不可下单",
          };
        });
        for (const bundle of MEMBERSHIP_BUNDLES) {
          const owned = bundle.members.every(
            (m) => verdicts[m]?.allowed === true,
          );
          packages.push({
            sku: bundle.sku,
            kind: "bundle",
            tier: "advanced",
            members: [...bundle.members],
            sellable: 0,
            price: null,
            purchasable: false,
            owned,
            has_pending: false,
            pending_order_id: null,
            pending_expires_at: null,
            state: owned ? "owned" : "bundle_not_open",
            order_blocked: true,
            order_block_code: owned ? "already_owned" : "ORDER_NOT_SELLABLE",
            order_block_message: owned
              ? "已开通，无需重复下单"
              : "套餐暂未开放购买",
          } as never);
        }
        return { ok: true, packages, price: null };
      },

      // Cockpit order face (docs skeleton place_order into mother):
      // same gate as the package-card frontend intercept, so bypassing
      // the frontend still cannot land an order. price=null means
      // every advanced single rejects ORDER_PRICE_PENDING, bundle and
      // basic skus reject ORDER_NOT_SELLABLE (sellable=0, CMD027),
      // unknown/junk skus reject ORDER_UNKNOWN_SKU before any D1
      // read, already-owned members reject ORDER_ALREADY_OWNED
      // (admin direct-through falls to price_pending, docs parity).
      // Feature skus never land a row (price pending); tier skus
      // with admin-set price land a pending row, payment stays
      // behind sellable + 掌舵人点头 (reserved).
      place_order: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const sku = str(args[0]);
        const reject = (
          reason: string,
          code: string,
          message: string,
        ) => ({
          ok: false,
          reason,
          code,
          message,
          sku: sku || null,
          purchasable: false,
          order_id: null,
          price: null,
        });
        // Package-page tier order entry (套餐页下单入口): cards
        // carry order_sku tier:<tier>; the gate reads the same
        // admin tier config the card shows (改数值不发版).
        // Price unset (monthly_cents null) rejects
        // ORDER_PRICE_PENDING, no order row; price set walks
        // the gate (already at/above tier, fresh-pending dedup)
        // then lands a pending order row; sellable=0 keeps the
        // real payment channel closed until 掌舵人 opens it.
        // Corrupt config fails closed, never invents a price.
        // Data-pack single-buy gate (数据包单独购买): page
        // rows carry order_sku pack:<key> from the pricing
        // config; unknown pack rejects before any order,
        // unset price ORDER_PRICE_PENDING, free tier has no
        // data interface (entry one source, medium/advanced
        // selective), priced+eligible still ORDER_NOT_SELLABLE
        // — sellable=0 until 掌舵人 opens payment. No row.
        if (sku.startsWith("pack:")) {
          const pack = sku.slice(5);
          const packReject = (reason: string, code: string, message: string, cents: number | null) => ({
            ...reject(reason, code, message),
            pack, configured_monthly_cents: cents, sellable: 0,
          });
          const { config: pricing } = await resolveFlexiblePricing(env.DB);
          if (!pricing) {
            return packReject("pricing_config_invalid", "ORDER_CONFIG_INVALID", "定价配置无效，暂不可下单", null);
          }
          if (!Object.prototype.hasOwnProperty.call(pricing.data_pack_monthly_cents, pack)) {
            return packReject("unknown_sku", "ORDER_UNKNOWN_SKU", "数据包不存在", null);
          }
          const cents = pricing.data_pack_monthly_cents[pack];
          if (cents == null) {
            return packReject("price_null_not_purchasable", "ORDER_PRICE_PENDING", "价格待定，暂不可下单", null);
          }
          if (session.role !== "admin") {
            const v = await membershipCanUseMany(env, session, ["iot_connect"]);
            if (v["iot_connect"]?.allowed !== true) {
              return packReject("tier_not_eligible", "ORDER_NOT_ELIGIBLE", "免费档无数据接口，升级后可单独购买数据包", cents);
            }
          }
          const existingPack = (await freshPendingBySku(session.userId)).get(sku);
          if (existingPack) {
            return {
              ok: true, duplicate: true, duplicate_reason: "pending_exists",
              code: "ORDER_PENDING_EXISTS", message: "已有待支付订单，不重复下单",
              sku, pack, configured_monthly_cents: cents, sellable: 0,
              purchasable: false, order_id: existingPack.id, status: "pending",
              pending_expires_at: existingPack.created_at + PENDING_ORDER_TTL_MS,
              price: null,
            };
          }
          return packReject("sellable_off", "ORDER_NOT_SELLABLE", "该数据包暂未开放购买", cents);
        }
        // Merchant shop/ads order gate (店铺/广告位付费开关):
        // ordinary buy stays basic/free; opening a shop or
        // advertising is an extra-charge addon whose monthly
        // price is admin-set in flexible pricing (addon leg).
        // Unset price honest ORDER_PRICE_PENDING, already-open
        // switch ORDER_ALREADY_OWNED, fresh-pending dedup, and
        // priced still ORDER_NOT_SELLABLE — sellable=0 until
        // 掌舵人 opens payment. No order row lands here.
        if (merchantFeatureOfSku(sku)) {
          const mReject = (reason: string, code: string, message: string, cents: number | null) => ({
            ...reject(reason, code, message),
            feature: sku, configured_monthly_cents: cents, sellable: 0,
          });
          const { config: pricing } = await resolveFlexiblePricing(env.DB);
          if (!pricing) {
            return mReject("pricing_config_invalid", "ORDER_CONFIG_INVALID", "定价配置无效，暂不可下单", null);
          }
          const cents = (pricing.addon_monthly_cents ?? {})[sku] ?? null;
          if (cents == null) {
            return mReject("price_null_not_purchasable", "ORDER_PRICE_PENDING", "价格待定，暂不可下单", null);
          }
          if (session.role !== "admin") {
            if ((await verdictFor(session, sku)).allowed === true) {
              return mReject("already_owned", "ORDER_ALREADY_OWNED", "已开通，无需重复下单", cents);
            }
          }
          const existingM = (await freshPendingBySku(session.userId)).get(sku);
          if (existingM) {
            return {
              ok: true, duplicate: true, duplicate_reason: "pending_exists",
              code: "ORDER_PENDING_EXISTS", message: "已有待支付订单，不重复下单",
              sku, feature: sku, configured_monthly_cents: cents, sellable: 0,
              purchasable: false, order_id: existingM.id, status: "pending",
              pending_expires_at: existingM.created_at + PENDING_ORDER_TTL_MS,
              price: null,
            };
          }
          return mReject("sellable_off", "ORDER_NOT_SELLABLE", "该商家开关暂未开放购买", cents);
        }
        if (sku.startsWith("tier:")) {
          const tier = sku.slice(5);
          const TIERS = ["free", "entry", "medium", "advanced"];
          if (!TIERS.includes(tier)) {
            return reject("unknown_sku", "ORDER_UNKNOWN_SKU", "套餐不存在");
          }
          const tierReject = (reason: string, code: string, message: string, cents: number | null) => ({
            ...reject(reason, code, message),
            tier, configured_monthly_cents: cents, sellable: 0,
          });
          if (tier === "free") {
            return tierReject("sellable_off", "ORDER_NOT_SELLABLE", "免费档无需下单", 0);
          }
          const { config } = await resolveTierConfig(env.DB);
          if (!config) {
            return tierReject("tier_config_invalid", "ORDER_CONFIG_INVALID", "数值配置无效，暂不可下单", null);
          }
          const cents = config.tiers[tier as "entry" | "medium" | "advanced"].monthly_cents;
          if (cents == null) {
            return tierReject("price_null_not_purchasable", "ORDER_PRICE_PENDING", "价格待定，暂不可下单", null);
          }
          // 年付执法: term arg (default monthly) reads flexible
          // pricing term_months_paid numeric config — annual
          // pay-10-use-12 default, quarterly/semiannual null =
          // discount pending, no row. Order period carries the
          // term into the ledger (month/quarter/half/year).
          const termRaw = args.length < 3 ? "monthly" : str(args[1]);
          const TERM_PERIOD: Record<string, { period: string; granted: number }> = {
            monthly: { period: "month", granted: 1 },
            quarterly: { period: "quarter", granted: 3 },
            semiannual: { period: "half", granted: 6 },
            annual: { period: "year", granted: 12 },
          };
          // Own-key only: a prototype term ("toString"/
          // "constructor"/"__proto__") read the inherited
          // function, slipped the invalid gate, and landed a
          // pending order with months_granted undefined,
          // months_paid a function and term_due_cents NaN.
          const termInfo = Object.hasOwn(TERM_PERIOD, termRaw)
            ? TERM_PERIOD[termRaw] : undefined;
          if (!termInfo) {
            return { ...tierReject("term_invalid", "ORDER_TERM_INVALID", "期限不存在", cents), term: termRaw || null };
          }
          const { config: pricing } = await resolveFlexiblePricing(env.DB);
          if (!pricing) {
            return tierReject("pricing_config_invalid", "ORDER_CONFIG_INVALID", "定价配置无效，暂不可下单", cents);
          }
          const monthsPaid = pricing.term_months_paid[termRaw as "monthly" | "quarterly" | "semiannual" | "annual"];
          if (typeof monthsPaid !== "number" ||
              !Number.isFinite(monthsPaid) || monthsPaid <= 0) {
            return { ...tierReject("term_discount_pending", "ORDER_TERM_PENDING", "该期限折扣待定，暂不可下单", cents), term: termRaw, months_granted: termInfo.granted };
          }
          const termDueCents = Math.round(cents * monthsPaid);
          let upgradeDue: { kind: string; current_tier: string;
            remaining_days: number; due_cents: number } | null = null;
          if (session.role !== "admin") {
            const v = await membershipCanUseMany(env, session, [
              "iot_connect", "data_interface", "storage_expanded",
            ]);
            let current = v["iot_connect"]?.allowed === true && v["data_interface"]?.allowed === true
              ? "advanced"
              : v["iot_connect"]?.allowed === true && v["storage_expanded"]?.allowed === true
                ? "medium"
                : v["iot_connect"]?.allowed === true ? "entry" : "free";
            // Trial conversion (试用转付费): switches held only
            // via the 7d trial read as advanced above, which
            // refused the converting order as already_owned.
            // A live trial converts from its prior tier; paid-
            // held advanced still refuses as already owned.
            const trialRow = current === "advanced" ? await latestTrial(session.userId) : null;
            const trialLive = trialRow !== null &&
              typeof trialRow.payload.expires_at === "number" &&
              Number.isFinite(trialRow.payload.expires_at) &&
              trialRow.payload.expires_at > Date.now();
            if (trialLive) {
              const prior = trialRow.payload.prior_tier;
              current = prior === "entry" || prior === "medium" ? prior : "free";
            }
            if (TIERS.indexOf(current) >= TIERS.indexOf(tier)) {
              return tierReject("already_owned", "ORDER_ALREADY_OWNED", "已开通，无需重复下单", cents);
            }
            // 升级补差执法: mid-term upgrade pays only the
            // remaining-days diff (immediate_prorated), expiry
            // from the account ledger single source. Paid
            // current with a broken ledger fails closed rather
            // than overcharging full price.
            const face: any = await planAccountRecordFace(env.DB, session);
            if (current !== "free" && !face?.ok) {
              return tierReject("account_ledger_unavailable", "ORDER_CONFIG_INVALID", "账号账本不可用，暂不可下单", cents);
            }
            const pro = planUpgradeProration({
              current_tier: current, target_tier: tier,
              current_monthly_cents: current === "free" ? 0
                : config.tiers[current as "entry" | "medium" | "advanced"].monthly_cents ?? -1,
              target_monthly_cents: cents,
              expires_at: face?.ok ? face.summary.expires_at : null,
              now: new Date().toISOString(),
            });
            if (!pro.ok) {
              return tierReject(pro.reason, "ORDER_CONFIG_INVALID", "补差计算无效，暂不可下单", cents);
            }
            upgradeDue = { kind: pro.kind, current_tier: current,
              remaining_days: pro.remaining_days, due_cents: pro.due_cents };
          }
          const existingTier = (await freshPendingBySku(session.userId)).get(sku);
          if (existingTier) {
            return {
              ok: true, duplicate: true, duplicate_reason: "pending_exists",
              code: "ORDER_PENDING_EXISTS", message: "已有待支付订单，不重复下单",
              sku, tier, configured_monthly_cents: cents, sellable: 0,
              purchasable: false, order_id: existingTier.id, status: "pending",
              pending_expires_at: existingTier.created_at + PENDING_ORDER_TTL_MS,
              price: null,
            };
          }
          // 落单写入: price set lands a pending order row (待付单)
          // before the sellable gate — dedup/expire/my_orders read
          // this table, which nobody wrote before. sellable=0 keeps
          // payment closed (purchasable=false, price=null,
          // price_cents CHECK NULL); the row expires in 30min via
          // the existing sweep. INSERT..WHERE NOT EXISTS makes the
          // dedup atomic against double-click races.
          const now = Date.now();
          const orderId = crypto.randomUUID();
          const ins = await db
            .prepare(
              `INSERT INTO membership_orders
                 (id, user_id, feature_key, period, channel, status,
                  price_cents, sku, provider, idempotency_key,
                  created_at, expires_at)
               SELECT ?, ?, ?, ?, ?, 'pending', NULL, ?, '', ?, ?, ?
                WHERE NOT EXISTS (
                  SELECT 1 FROM membership_orders
                   WHERE user_id = ? AND sku = ? AND status = 'pending'
                     AND created_at > ?)`,
            )
            .bind(orderId, session.userId, sku, termInfo.period, "", sku,
              `place:${orderId}`, now, now + PENDING_ORDER_TTL_MS,
              session.userId, sku, now - PENDING_ORDER_TTL_MS)
            .run();
          if ((ins as { meta?: { changes?: number } }).meta?.changes === 0) {
            const raced = (await freshPendingBySku(session.userId)).get(sku);
            if (raced) {
              return {
                ok: true, duplicate: true, duplicate_reason: "pending_exists",
                code: "ORDER_PENDING_EXISTS", message: "已有待支付订单，不重复下单",
                sku, tier, configured_monthly_cents: cents, sellable: 0,
                purchasable: false, order_id: raced.id, status: "pending",
                pending_expires_at: raced.created_at + PENDING_ORDER_TTL_MS,
                price: null,
              };
            }
            return tierReject("sellable_off", "ORDER_NOT_SELLABLE", "该套餐暂未开放购买", cents);
          }
          const eventId = await writeEvent(session.userId, session.userId, "", "membership_order_created", {
            order_id: orderId, sku, tier, configured_monthly_cents: cents,
            term: termRaw, months_paid: monthsPaid,
            months_granted: termInfo.granted, term_due_cents: termDueCents,
            upgrade_proration: upgradeDue, sellable: 0, price: null,
          });
          return {
            ok: true, duplicate: false,
            code: "ORDER_PENDING_CREATED",
            message: "待支付订单已创建，支付暂未开放",
            sku, tier, configured_monthly_cents: cents, sellable: 0,
            purchasable: false, order_id: orderId, status: "pending",
            pending_expires_at: now + PENDING_ORDER_TTL_MS,
            term: termRaw, months_paid: monthsPaid,
            months_granted: termInfo.granted, term_due_cents: termDueCents,
            upgrade_proration: upgradeDue, event_id: eventId, price: null,
          };
        }
        if (!sku || (!ADVANCED.has(sku) && !BASIC.has(sku) && !BUNDLES.has(sku))) {
          return reject("unknown_sku", "ORDER_UNKNOWN_SKU", "套餐不存在");
        }
        if (!ADVANCED.has(sku)) {
          return reject("sellable_off", "ORDER_NOT_SELLABLE", "该套餐暂未开放购买");
        }
        if (session.role !== "admin") {
          if ((await verdictFor(session, sku)).allowed === true) {
            return reject("already_owned", "ORDER_ALREADY_OWNED", "已开通，无需重复下单");
          }
        }
        // Dedup gate (docs skeleton): a still-fresh pending order for
        // the same user+sku returns the existing order instead of a
        // second one (double-click / multi-device / new idempotency
        // key). Stale, other-user and other-sku pending never block.
        const existing = (await freshPendingBySku(session.userId)).get(sku);
        if (existing) {
          return {
            ok: true,
            duplicate: true,
            duplicate_reason: "pending_exists",
            code: "ORDER_PENDING_EXISTS",
            message: "已有待支付订单，不重复下单",
            sku,
            purchasable: false,
            order_id: existing.id,
            status: "pending",
            pending_expires_at: existing.created_at + PENDING_ORDER_TTL_MS,
            price: null,
          };
        }
        return reject(
          "price_null_not_purchasable",
          "ORDER_PRICE_PENDING",
          "价格待定，暂不可下单",
        );
      },

      // Order cancel face (docs skeleton cancel_order into mother):
      // own pending order only (admin any); other-user and missing
      // orders share ORDER_NOT_FOUND so existence never leaks;
      // already-cancelled is idempotent ok; paid/fulfilled/expired/
      // refunded reject ORDER_NOT_CANCELLABLE (refund path is the
      // payment event, never here). Conditional UPDATE on
      // status='pending' so a racing fulfil/expire wins cleanly.
      // price=null: no money moves, audit row only.
      cancel_order: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        if (session.role !== "member" && session.role !== "admin") {
          return { ok: false, reason: "external_forbidden", code: "ORDER_EXTERNAL_FORBIDDEN", message: "订单只在驾驶舱内开放", price: null };
        }
        const orderId = idStr(args[0], 128);
        const order = orderId
          ? await db
              .prepare(`SELECT id, user_id, feature_key, sku, status FROM membership_orders WHERE id = ?`)
              .bind(orderId)
              .first<{ id: string; user_id: string; feature_key: string; sku: string; status: string }>()
          : null;
        if (!order || (session.role !== "admin" && order.user_id !== session.userId)) {
          return { ok: false, reason: "order_not_found", code: "ORDER_NOT_FOUND", message: "订单不存在", price: null };
        }
        if (order.status === "cancelled") {
          return { ok: true, duplicate: true, order_id: orderId, status: "cancelled", price: null };
        }
        if (order.status !== "pending") {
          const knownStatus = ORDER_STATUSES.has(order.status)
            ? order.status : "unknown";
          return { ok: false, reason: `order_${knownStatus}`, code: "ORDER_NOT_CANCELLABLE", message: "该订单已生效或已结束，不可取消", status: knownStatus, price: null };
        }
        const upd = await db
          .prepare(`UPDATE membership_orders SET status = 'cancelled' WHERE id = ? AND status = 'pending'`)
          .bind(orderId)
          .run();
        if ((upd as { meta?: { changes?: number } }).meta?.changes === 0) {
          return { ok: false, reason: "order_not_pending", code: "ORDER_NOT_CANCELLABLE", message: "该订单已生效或已结束，不可取消", price: null };
        }
        const eventId = await writeEvent(session.userId, order.user_id, "", "membership_order_cancelled", {
          order_id: orderId, sku: order.sku || order.feature_key, price: null,
        });
        return { ok: true, duplicate: false, order_id: orderId, status: "cancelled", event_id: eventId, price: null };
      },

      // Stale pending expiry sweep (docs skeleton
      // expire_stale_pending_orders into mother): admin/system face,
      // pending orders older than the 30-minute TTL close as expired
      // with one audit row each; fulfilled/cancelled/fresh rows are
      // untouched and a re-sweep expires 0 (idempotent). Bounded at
      // 200 rows per sweep (D1 write brake); price=null, no refund,
      // no entitlement is revoked here.
      expire_stale_pending_orders: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        if (session.role !== "admin") {
          return { ok: false, reason: "admin_only", price: null };
        }
        const now = args[0] === undefined || (args[0] !== null && typeof args[0] === "object") ? Date.now() : args[0];
        if (typeof now !== "number" || !Number.isSafeInteger(now) || now <= 0) {
          return { ok: false, reason: "invalid_now", price: null };
        }
        const cutoff = now - PENDING_ORDER_TTL_MS;
        const { results } = await db
          .prepare(
            `SELECT id, user_id, feature_key, sku, status, created_at
               FROM membership_orders
              WHERE status = 'pending'
                AND created_at > 0 AND created_at <= ?
              ORDER BY created_at ASC LIMIT 200`,
          )
          .bind(cutoff)
          .all<PendingOrder>();
        const expiredIds: string[] = [];
        for (const raw of results ?? []) {
          const o = rebuildStoredOrder(raw, now);
          if (!o || o.status !== "pending") continue;
          const upd = await db
            .prepare(`UPDATE membership_orders SET status = 'expired' WHERE id = ? AND status = 'pending'`)
            .bind(o.id)
            .run();
          if ((upd as { meta?: { changes?: number } }).meta?.changes === 0) continue;
          expiredIds.push(o.id);
          await writeEvent(session.userId, o.user_id, "", "membership_order_expired", {
            order_id: o.id, sku: o.sku || o.feature_key, ttl_ms: PENDING_ORDER_TTL_MS, price: null,
          });
        }
        return { ok: true, expired: expiredIds.length, order_ids: expiredIds, ttl_ms: PENDING_ORDER_TTL_MS, price: null };
      },

      // Own-orders read face (public membership gap): the order
      // chain could place/cancel/expire but a member had no way to
      // see their own orders. Session-scoped: member reads only
      // their own rows (asking for another user refuses), admin may
      // read a target user for support. Provider refs and
      // idempotency keys never leave the mother; price stays null.
      my_orders: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const limit = clamp(args[0], 50, 200);
        // A named target is an identity, never truncated onto
        // another user and never silently replaced by self when
        // malformed (args[1] is the ctx object when unnamed).
        if (typeof args[1] === "string" && args[1].trim() &&
            !idStr(args[1], 128)) {
          return { ok: false, reason: "invalid_target", price: null };
        }
        const targetUserId = idStr(args[1], 128) || session.userId;
        if (session.role !== "admin" && targetUserId !== session.userId) {
          return { ok: false, reason: "cannot_read_other_user", price: null };
        }
        // SQL window: future/text-time polluted order rows topped
        // ORDER BY created_at DESC, ate the LIMIT window and hid
        // true orders (JS rebuild below ran too late).
        const rawRows = (
          await db
            .prepare(
              `SELECT id, user_id, feature_key, sku, status, created_at
                 FROM membership_orders
                WHERE user_id = ?
                  AND created_at > 0 AND created_at <= ?
                ORDER BY created_at DESC
                LIMIT ?`,
            )
            .bind(targetUserId, Date.now() + 60_000, limit)
            .all<{
              id: string; user_id: string; feature_key: string;
              sku: string; status: string; created_at: number;
            }>()
        ).results;
        // Auto-expire on read (过期自动具名): stale pending rows
        // used to sit as pending forever until an admin ran the
        // sweep — the member saw 已到期等待系统处理 with a live
        // cancel button. Reading own orders now closes own stale
        // pending as expired (conditional UPDATE, one audit row
        // each, same event as the sweep); fresh/other-user rows
        // untouched, re-read idempotent. price=null throughout.
        const nowMs = Date.now();
        const rows = (rawRows ?? [])
          .map((r) => rebuildStoredOrder(r, nowMs))
          .filter((r): r is PendingOrder =>
            r !== null && r.user_id === targetUserId);
        let autoExpired = 0;
        const cutoff = nowMs - PENDING_ORDER_TTL_MS;
        for (const o of rows) {
          if (o.status !== "pending" || o.created_at > cutoff) continue;
          const upd = await db
            .prepare(`UPDATE membership_orders SET status = 'expired' WHERE id = ? AND status = 'pending'`)
            .bind(o.id)
            .run();
          if ((upd as { meta?: { changes?: number } }).meta?.changes === 0) continue;
          o.status = "expired";
          autoExpired += 1;
          await writeEvent(session.userId, o.user_id, "", "membership_order_expired", {
            order_id: o.id, sku: o.sku || o.feature_key,
            ttl_ms: PENDING_ORDER_TTL_MS, via: "my_orders_read", price: null,
          });
        }
        return {
          ok: true,
          auto_expired: autoExpired,
          orders: rows.map((o) => ({
            order_id: o.id,
            sku: o.sku || o.feature_key,
            feature_key: o.feature_key,
            status: o.status,
            created_at: o.created_at,
            pending_expires_at:
              o.status === "pending"
                ? o.created_at + PENDING_ORDER_TTL_MS
                : null,
            price: null,
          })),
          limit,
          scope:
            session.role === "admin" && targetUserId !== session.userId
              ? "admin_panel"
              : "session_user",
          price: null,
        };
      },

      // Scheduled downgrade (降级到期生效不提前缩水): member
      // requests a lower tier; the paid term is honoured to
      // its expiry in the account ledger single source, quotas
      // stay at the paid tier until then. Session-scoped own
      // account only. price=null, sellable=0.
      request_downgrade: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const target = str(args[0], 20);
        if (!target) return { ok: false, reason: "unknown_tier", price: null };
        return recordScheduledDowngrade(db, {
          accountId: session.userId, targetTier: target,
          at: new Date().toISOString(),
        });
      },

      // Own account record face: member sees current tier /
      // expiry / payment history / paid-awaiting-grant derived
      // from the stored ledger single source; session-scoped,
      // admin may audit a target. price=null.
      account_record: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        return planAccountRecordFace(
          db, session, str(args[0], 128) || undefined);
      },

      // Data center face: packs bought / active-expired-revoked
      // / expiry / quota remaining in one cockpit face, from
      // the entitlement truth + account ledger single sources;
      // membership switch decides buying. price=null.
      data_center: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        return planDataCenterFace(
          db, session, str(args[0], 128) || undefined);
      },

      // Creation center face (AI创作中心五面之创作中心):
      // work-order outcomes / channels / documents / pages /
      // images in one face from the existing ledgers;
      // membership switch decides depth. price=null.
      creation_center: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        return planCreationCenterFace(
          db, session, str(args[0], 128) || undefined);
      },

      // Document creation enforcement （文档创作面执法，
      // LIUDI110): document basic free, spreadsheet /
      // presentation / PDF advanced switch default off,
      // monthly quota, work stored in the user's own repo
      // (own workspace entry, creation center reads it back).
      // Video creation refused by name, guided to playback.
      // price=null, purchasable=false.
      document_create: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const kind = str(args[0], 32);
        const title = str(args[1], 80);
        const content = typeof args[2] === "string" ? args[2] : "";
        if (!title || !content.trim()) {
          return { ok: false, reason: "invalid_args", price: null };
        }
        const verdicts = await membershipCanUseMany(env, session, [
          DOCUMENT_CREATION_ADVANCED_FEATURE]);
        const since = Date.now() - 30 * 86400000;
        const usedRow = await db.prepare(
          `SELECT COUNT(*) AS n FROM admin_events
            WHERE actor_id = ? AND event = 'document_created'
              AND created_at >= ?`,
        ).bind(session.userId, since).first<{ n: number }>();
        const verdict = planDocumentCreation({
          kind,
          advancedAllowed:
            verdicts[DOCUMENT_CREATION_ADVANCED_FEATURE]?.allowed === true,
          isAdmin: session.role === "admin",
          usedThisMonth: usedRow?.n ?? 0,
        });
        if (!verdict.ok) return { ...verdict, purchasable: false };
        if (content.length > verdict.content_max) {
          return { ok: false, reason: "content_too_large", price: null };
        }
        const wantedWs = str(args[3], 120);
        const member = await db.prepare(
          wantedWs
            ? `SELECT workspace_id FROM memberships
                WHERE user_id = ? AND workspace_id = ?`
            : `SELECT workspace_id FROM memberships
                WHERE user_id = ? ORDER BY workspace_id LIMIT 1`,
        ).bind(session.userId, ...(wantedWs ? [wantedWs] : []))
          .first<{ workspace_id: string }>();
        if (!member) {
          return { ok: false, reason: "no_user_repo", price: null };
        }
        const id = crypto.randomUUID();
        await db.prepare(
          // versioning: exempt: creates a brand-new entry row, no prior version to snapshot
          `INSERT INTO entries
             (id, content, tags, source, created_at, vector_ids,
              workspace_id, actor_id)
           VALUES (?, ?, ?, 'document_creation', ?, '[]', ?, ?)`,
        ).bind(id, `# ${title}\n\n${content}`,
          JSON.stringify(["document_creation", verdict.kind]),
          Date.now(), member.workspace_id, session.userId).run();
        await writeEvent(session.userId, session.userId,
          member.workspace_id, "document_created", {
            entry_id: id, kind: verdict.kind, title, price: null,
          });
        return {
          ok: true, id, kind: verdict.kind, kind_zh: verdict.kind_zh,
          tier: verdict.tier, workspace_id: member.workspace_id,
          stored_in: "user_repo", price: null, purchasable: false,
        };
      },


      // Dev assistant face (开发助手面): snippet/script basic
      // free, project/api/automation advanced switch default
      // off, monthly quota, code stored in the user's own repo
      // (tagged code, creation center reads it back).
      // price=null, purchasable=false.
      dev_assistant_face: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const verdicts = await membershipCanUseMany(env, session, [
          DEV_ASSISTANT_ADVANCED_FEATURE]);
        const since = Date.now() - 30 * 86400000;
        const usedRow = await db.prepare(
          `SELECT COUNT(*) AS n FROM admin_events
            WHERE actor_id = ? AND event = 'code_created'
              AND created_at >= ?`,
        ).bind(session.userId, since).first<{ n: number }>();
        const advancedOpen = session.role === "admin"
          || verdicts[DEV_ASSISTANT_ADVANCED_FEATURE]?.allowed === true;
        return {
          ok: true, advanced_open: advancedOpen,
          basic_kinds: [...DEV_BASIC_KINDS],
          advanced_kinds: [...DEV_ADVANCED_KINDS],
          kind_zh: DEV_KIND_ZH,
          used_this_month: usedRow?.n ?? 0,
          price: null, purchasable: false,
        };
      },
      dev_assistant_create: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const kind = str(args[0], 32);
        const title = str(args[1], 80);
        const content = typeof args[2] === "string" ? args[2] : "";
        if (!title || !content.trim()) {
          return { ok: false, reason: "invalid_args", price: null };
        }
        const verdicts = await membershipCanUseMany(env, session, [
          DEV_ASSISTANT_ADVANCED_FEATURE]);
        const since = Date.now() - 30 * 86400000;
        const usedRow = await db.prepare(
          `SELECT COUNT(*) AS n FROM admin_events
            WHERE actor_id = ? AND event = 'code_created'
              AND created_at >= ?`,
        ).bind(session.userId, since).first<{ n: number }>();
        const verdict = planDevAssistant({
          kind,
          advancedAllowed:
            verdicts[DEV_ASSISTANT_ADVANCED_FEATURE]?.allowed === true,
          isAdmin: session.role === "admin",
          usedThisMonth: usedRow?.n ?? 0,
        });
        if (!verdict.ok) return { ...verdict, purchasable: false };
        if (content.length > verdict.content_max) {
          return { ok: false, reason: "content_too_large", price: null };
        }
        const wantedWs = str(args[3], 120);
        const member = await db.prepare(
          wantedWs
            ? `SELECT workspace_id FROM memberships
                WHERE user_id = ? AND workspace_id = ?`
            : `SELECT workspace_id FROM memberships
                WHERE user_id = ? ORDER BY workspace_id LIMIT 1`,
        ).bind(session.userId, ...(wantedWs ? [wantedWs] : []))
          .first<{ workspace_id: string }>();
        if (!member) {
          return { ok: false, reason: "no_user_repo", price: null };
        }
        const id = crypto.randomUUID();
        await db.prepare(
          // versioning: exempt: creates a brand-new entry row, no prior version to snapshot
          `INSERT INTO entries
             (id, content, tags, source, created_at, vector_ids,
              workspace_id, actor_id)
           VALUES (?, ?, ?, 'dev_assistant', ?, '[]', ?, ?)`,
        ).bind(id, `# ${title}\n\n${content}`,
          JSON.stringify(["dev_assistant", "code", verdict.kind]),
          Date.now(), member.workspace_id, session.userId).run();
        await writeEvent(session.userId, session.userId,
          member.workspace_id, "code_created", {
            entry_id: id, kind: verdict.kind, title, price: null,
          });
        return {
          ok: true, id, kind: verdict.kind, kind_zh: verdict.kind_zh,
          tier: verdict.tier, workspace_id: member.workspace_id,
          stored_in: "user_repo", price: null, purchasable: false,
        };
      },


      // Design creation face (设计创作面): single-page design
      // basic free, site/poster/banner advanced switch default
      // off, monthly quota, work stored in the user's own repo
      // (tagged page, creation center reads it back as 页面).
      // Video creation refused by name. price=null.
      design_create: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const kind = str(args[0], 32);
        const title = str(args[1], 80);
        const content = typeof args[2] === "string" ? args[2] : "";
        if (!title || !content.trim()) {
          return { ok: false, reason: "invalid_args", price: null };
        }
        const verdicts = await membershipCanUseMany(env, session, [
          DESIGN_CREATION_ADVANCED_FEATURE]);
        const since = Date.now() - 30 * 86400000;
        const usedRow = await db.prepare(
          `SELECT COUNT(*) AS n FROM admin_events
            WHERE actor_id = ? AND event = 'design_created'
              AND created_at >= ?`,
        ).bind(session.userId, since).first<{ n: number }>();
        const verdict = planDesignCreation({
          kind,
          advancedAllowed:
            verdicts[DESIGN_CREATION_ADVANCED_FEATURE]?.allowed === true,
          isAdmin: session.role === "admin",
          usedThisMonth: usedRow?.n ?? 0,
        });
        if (!verdict.ok) return { ...verdict, purchasable: false };
        if (content.length > verdict.content_max) {
          return { ok: false, reason: "content_too_large", price: null };
        }
        const wantedWs = str(args[3], 120);
        const member = await db.prepare(
          wantedWs
            ? `SELECT workspace_id FROM memberships
                WHERE user_id = ? AND workspace_id = ?`
            : `SELECT workspace_id FROM memberships
                WHERE user_id = ? ORDER BY workspace_id LIMIT 1`,
        ).bind(session.userId, ...(wantedWs ? [wantedWs] : []))
          .first<{ workspace_id: string }>();
        if (!member) {
          return { ok: false, reason: "no_user_repo", price: null };
        }
        const id = crypto.randomUUID();
        await db.prepare(
          // versioning: exempt: creates a brand-new entry row, no prior version to snapshot
          `INSERT INTO entries
             (id, content, tags, source, created_at, vector_ids,
              workspace_id, actor_id)
           VALUES (?, ?, ?, 'design_creation', ?, '[]', ?, ?)`,
        ).bind(id, `# ${title}\n\n${content}`,
          JSON.stringify(["design_creation", verdict.kind, "page"]),
          Date.now(), member.workspace_id, session.userId).run();
        await writeEvent(session.userId, session.userId,
          member.workspace_id, "design_created", {
            entry_id: id, kind: verdict.kind, title, price: null,
          });
        return {
          ok: true, id, kind: verdict.kind, kind_zh: verdict.kind_zh,
          tier: verdict.tier, workspace_id: member.workspace_id,
          stored_in: "user_repo", price: null, purchasable: false,
        };
      },

      // Image creation face (图片创作面): single image basic
      // free, hd/batch/avatar advanced switch default off,
      // monthly quota, work stored in the user's own repo
      // (tagged image, creation center/works shelf read 图片).
      // Video creation refused by name. price=null.
      image_create: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const kind = str(args[0], 32);
        const title = str(args[1], 80);
        const content = typeof args[2] === "string" ? args[2] : "";
        if (!title || !content.trim()) {
          return { ok: false, reason: "invalid_args", price: null };
        }
        const verdicts = await membershipCanUseMany(env, session, [
          IMAGE_CREATION_ADVANCED_FEATURE]);
        const since = Date.now() - 30 * 86400000;
        const usedRow = await db.prepare(
          `SELECT COUNT(*) AS n FROM admin_events
            WHERE actor_id = ? AND event = 'image_created'
              AND created_at >= ?`,
        ).bind(session.userId, since).first<{ n: number }>();
        const verdict = planImageCreation({
          kind,
          advancedAllowed:
            verdicts[IMAGE_CREATION_ADVANCED_FEATURE]?.allowed === true,
          isAdmin: session.role === "admin",
          usedThisMonth: usedRow?.n ?? 0,
        });
        if (!verdict.ok) return { ...verdict, purchasable: false };
        if (content.length > verdict.content_max) {
          return { ok: false, reason: "content_too_large", price: null };
        }
        const wantedWs = str(args[3], 120);
        const member = await db.prepare(
          wantedWs
            ? `SELECT workspace_id FROM memberships
                WHERE user_id = ? AND workspace_id = ?`
            : `SELECT workspace_id FROM memberships
                WHERE user_id = ? ORDER BY workspace_id LIMIT 1`,
        ).bind(session.userId, ...(wantedWs ? [wantedWs] : []))
          .first<{ workspace_id: string }>();
        if (!member) {
          return { ok: false, reason: "no_user_repo", price: null };
        }
        const id = crypto.randomUUID();
        await db.prepare(
          // versioning: exempt: creates a brand-new entry row, no prior version to snapshot
          `INSERT INTO entries
             (id, content, tags, source, created_at, vector_ids,
              workspace_id, actor_id)
           VALUES (?, ?, ?, 'image_creation', ?, '[]', ?, ?)`,
        ).bind(id, `# ${title}\n\n${content}`,
          JSON.stringify(["image_creation", verdict.kind, "image"]),
          Date.now(), member.workspace_id, session.userId).run();
        await writeEvent(session.userId, session.userId,
          member.workspace_id, "image_created", {
            entry_id: id, kind: verdict.kind, title, price: null,
          });
        return {
          ok: true, id, kind: verdict.kind, kind_zh: verdict.kind_zh,
          tier: verdict.tier, workspace_id: member.workspace_id,
          stored_in: "user_repo", price: null, purchasable: false,
        };
      },

      // Member center overview face (AI创作中心五面之会员中心):
      // tier / switch on-off / upgrade entry in one face from
      // the account ledger + entitlement truth single sources.
      // Admin auditing a target evaluates that member's switches,
      // not the admin superset. price=null.
      member_center: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const target = str(args[0], 128) || undefined;
        const subject = target && target !== session.userId
          ? { ...session, userId: target, role: "member" as const }
          : session;
        const verdicts = await membershipCanUseMany(env, subject, [
          ...MEMBERSHIP_BASIC_FEATURES, ...MEMBERSHIP_ADVANCED_FEATURES,
        ]);
        return planMemberCenterFace(
          db, session, target, verdicts, Date.now(),
          await tierSwitchConfigOrNull(db));
      },

      // Member accounts column (会员信息账号栏目): admin/internal
      // list of every member with tier/switch activation, so
      // opened vs not-opened is visible at a glance. Rows from
      // member-center single source per user; core never
      // re-derives entitlement. Non-admin leaks no list.
      member_accounts: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        if (session.role !== "admin") return planMemberAccountsFace(session, []);
        const limit = clamp(args[0], 50, 200);
        const offset = typeof args[1] === "number" && Number.isFinite(args[1])
          ? Math.min(Math.max(0, Math.floor(args[1])), 100000) : 0;
        // Search runs over ALL members server-side: filtering only
        // the loaded page would silently miss members past page 1.
        const query = typeof args[2] === "string"
          ? sliceWholeChars(args[2].trim(), 128) : "";
        // Tier filter runs server-side over ALL members too: tier
        // is derived per member from the ledger, so filtering
        // only the loaded page would miss everyone past page 1
        // and claim none exist. Scan in chunks deriving tier
        // cheaply, then verdicts only for the matched page.
        const tierFilter = ["free", "entry", "medium", "advanced"].includes(args[3] as string)
          ? args[3] as string : null;
        // Status filter (opened/not/grace/expired) also runs
        // server-side over ALL members: admin follow-up on
        // grace/expired members must not stop at page 1.
        const statusFilter = (MEMBER_STATUS_FILTERS as readonly string[]).includes(args[4] as string)
          ? args[4] as string : null;
        const like = "%" + query.replace(/[\\%_]/g, "\\$&") + "%";
        const tierSwitchConfig = await tierSwitchConfigOrNull(db);
        let users: { user_id: string; name: string | null }[];
        let hasMore: boolean;
        if (tierFilter || statusFilter) {
          // Chunked scan with no total cap: members past any
          // fixed cap must stay reachable by tier filter, and
          // has_more must end when matches end (no empty pages).
          const scan = await scanMatches<{ user_id: string; name: string | null }>(
            async (scanOffset, chunkSize) => (await db.prepare(query
              // Negative/text/future created_at polluted users
              // sort first (or last) and eat the page/scan
              // window hiding true members; producer rows are
              // bounded ids at a real registration time.
              ? `SELECT id AS user_id, name FROM users
                 WHERE created_at > 0 AND created_at <= ?
                   AND length(id) BETWEEN 1 AND 128
                   AND (id LIKE ? ESCAPE '\\' OR name LIKE ? ESCAPE '\\')
                 ORDER BY created_at ASC, id ASC LIMIT ? OFFSET ?`
              : `SELECT id AS user_id, name FROM users
                 WHERE created_at > 0 AND created_at <= ?
                   AND length(id) BETWEEN 1 AND 128
                 ORDER BY created_at ASC, id ASC LIMIT ? OFFSET ?`,
            ).bind(...(query
              ? [Date.now() + 60_000, like, like, chunkSize, scanOffset]
              : [Date.now() + 60_000, chunkSize, scanOffset]))
              .all<{ user_id: string; name: string | null }>()).results ?? [],
            async (u) => {
              const nowMs = Date.now();
              const c: any = await planMemberCenterFace(
                db, session, u.user_id, {} as any, nowMs, tierSwitchConfig);
              if (tierFilter && c.current_tier !== tierFilter) return false;
              if (!statusFilter) return true;
              const expires = c.tier_expires_at ?? null;
              const grace = c.grace_until ?? null;
              // Expiry/grace decide alone; verdicts only when
              // opened-vs-not is the remaining question.
              let status = memberAccountStatus(expires, grace, 1, nowMs);
              if (status === "active") {
                const subject = { ...session, userId: u.user_id, role: "member" as const };
                const verdicts = await membershipCanUseMany(env, subject, [
                  ...MEMBERSHIP_BASIC_FEATURES, ...MEMBERSHIP_ADVANCED_FEATURES,
                ]);
                const on = Object.values(verdicts as any)
                  .filter((v: any) => v && v.allowed === true).length;
                status = memberAccountStatus(expires, grace, on, nowMs);
              }
              return status === statusFilter;
            },
            offset, limit);
          hasMore = scan.has_more;
          users = scan.users;
        } else {
          const fetched = (await db.prepare(query
            ? `SELECT id AS user_id, name FROM users
               WHERE created_at > 0 AND created_at <= ?
                 AND length(id) BETWEEN 1 AND 128
                 AND (id LIKE ? ESCAPE '\\' OR name LIKE ? ESCAPE '\\')
               ORDER BY created_at ASC, id ASC LIMIT ? OFFSET ?`
            : `SELECT id AS user_id, name FROM users
               WHERE created_at > 0 AND created_at <= ?
                 AND length(id) BETWEEN 1 AND 128
               ORDER BY created_at ASC, id ASC LIMIT ? OFFSET ?`,
          ).bind(...(query
            ? [Date.now() + 60_000, like, like, limit + 1, offset]
            : [Date.now() + 60_000, limit + 1, offset]))
            .all<{ user_id: string; name: string | null }>()).results ?? [];
          hasMore = fetched.length > limit;
          users = hasMore ? fetched.slice(0, limit) : fetched;
        }
        const rows = [];
        for (const u of users) {
          const subject = { ...session, userId: u.user_id, role: "member" as const };
          const verdicts = await membershipCanUseMany(env, subject, [
            ...MEMBERSHIP_BASIC_FEATURES, ...MEMBERSHIP_ADVANCED_FEATURES,
          ]);
          const center: any = await planMemberCenterFace(
            db, session, u.user_id, verdicts, Date.now(), tierSwitchConfig);
          rows.push({
            account_id: u.user_id,
            name: u.name ?? null,
            grace_until: center.grace_until ?? null,
            tier: center.current_tier ?? null,
            tier_zh: center.current_tier_zh ?? "档位未知",
            expires_at: center.tier_expires_at ?? null,
            switches: center.switches ?? [],
            tier_switches: center.tier_switches ?? null,
          });
        }
        return planMemberAccountsFace(session, rows, Date.now(), { offset, limit, has_more: hasMore, query, tier_filter: tierFilter, status_filter: statusFilter });
      },

      // Skill center face （技能中心）: own AI skills list /
      // categories / frequent-dusty; basic free, annotation
      // management is the advanced switch. price=null.
      // Works shelf face (作品架): documents / spreadsheets /
      // presentations / PDFs / images shelved by kind from
      // the entries single source; optional kind filter.
      // price=null.
      works_shelf: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        return planWorksShelfFace(
          db, session, str(args[0], 128) || undefined,
          str(args[1], 32) || undefined);
      },

      // Luxury starfield (奢侈驾驶舱星场): deep-space main
      // visual config, seeded layers + nebula. price=null.
      cockpit_starfield: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitStarfield({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
        });
      },

      // Deep-space imagery （深空影像）: procedural nebula
      // backdrop, zero external assets. price=null.
      cockpit_deep_space: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitDeepSpace({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
        });
      },

      // Body backdrop layer 1 (奢侈层入本体第一层):
      // starfield + deep-space background inside the
      // control-room main interface. price=null.
      cockpit_body_backdrop: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitBodyBackdrop({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
        });
      },

      // Mobile holographic button (手机端全息按钮): touch
      // ripple light propagation + magnet amplify + cyan
      // outline + press feedback, target >=44px. price=null.
      cockpit_holo_button: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitHoloButton({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
          touchTargetPx: args[3] as never,
        });
      },

      // Body frame layer 2 (奢侈层入本体第二层): cyan
      // light-vein frame overlay inside the control-room
      // main interface. price=null.
      cockpit_body_frame: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitBodyFrame({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
        });
      },

      // Body starmap layer 3 (奢侈层入本体第三层):
      // hologram starmap touch layer in the control-room
      // center column. price=null.
      cockpit_body_starmap: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitBodyStarmap({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
        });
      },

      // Holo interact （全息样子互动）: 3-layer parallax +
      // float + drag-rotate + colorful glow wrapping the
      // body-starmap host. price=null.
      cockpit_holo_interact: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitHoloInteract({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
        });
      },

      // Glow brain center (发光大脑中心, 不用地球): dead-
      // center glowing brain, breathing halo, neural synapses.
      // price=null.
      cockpit_glow_brain: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitGlowBrain({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
        });
      },

      // Neural signal chain: signals travel hop-by-hop
      // along synapse links lighting neurons. price=null.
      cockpit_neural_signal: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitNeuralSignal({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
        });
      },

      // Bloom glow layer (Bloom辉光层): bright-pass +
      // mip blur pyramid additive over glowing brain.
      // price=null.
      cockpit_bloom_glow: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitBloomGlow({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
        });
      },

      // Mount guard （各层挂载守卫）: 28 layers, mount
      // failure named never silent. price=null.
      cockpit_mount_guard: async (...args: unknown[]) => {
        ctxOf(args); // session is the dispatch tail arg
        const rest = args.slice(0, -1);
        return planCockpitMountGuard({
          deadlineMs: rest[0] as never,
          silent: rest[1] as never,
          fallback: rest[2] as never,
          extraArgs: rest.slice(3),
        });
      },

      // Endpoint guard: every client address registered,
      // wrong address named never silent. price=null.
      cockpit_endpoint_guard: async (...args: unknown[]) => {
        return planCockpitEndpointGuard({ silent: args[0] as never });
      },

      // Console-zero guard: clean console, failures named
      // in state/event/badge, never console. price=null.
      cockpit_console_zero: async (...args: unknown[]) => {
        return planCockpitConsoleZero({
          silent: args[0] as never,
          consoleErrorAllowed: args[1] as never,
        });
      },

      // Recurrence guard: hardcoded color / endpoint
      // truncation / merge truncation, named never silent.
      cockpit_recurrence_guard: async (...args: unknown[]) => {
        return planCockpitRecurrenceGuard({ silent: args[0] as never });
      },

      // Facade FPS guard （门面性能帧率）: 7000-particle
      // brain degradation tiers, hysteresis anti-flap.
      // price=null.
      cockpit_fps_guard: async (...args: unknown[]) => {
        return planCockpitFpsGuard({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
        });
      },

      // Reactor ring voice-drive （反应环声驱）: segmented
      // ring around glowing brain breathes with sound.
      // Mic opt-in local only. price=null.
      cockpit_reactor_ring: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitReactorRing({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
          voiceOptIn: args[3] as never,
        });
      },

      // Waveform bars （声波波形条）: 16 bars beside reactor
      // ring, idle wave + cue/amplitude drive. price=null.
      cockpit_waveform_bars: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitWaveformBars({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
        });
      },

      // English label unification （英文标签统一）: glossary
      // translating hardcoded Chinese cockpit labels in the
      // default-English main interface. price=null.
      cockpit_en_labels: async (...args: unknown[]) => {
        return planCockpitEnLabels({
          locale: (str(args[0], 8) || "en") as never,
        });
      },

      // Stage color system （阶段色）: standby cyan /
      // listening white-cyan / thinking amber / speaking
      // gold / alert red driving mothership glow. price=null.
      cockpit_stage_color: async (...args: unknown[]) => {
        return planCockpitStageColor({
          stage: (str(args[0], 16) || "standby") as never,
        });
      },

      // Hologram scanline layer （全息扫描线层）: fine lines
      // + slow sweep band over single face, stage-color
      // driven. price=null.
      cockpit_scanline: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitScanline({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
        });
      },

      // Hologram background + border （背景边框全息）:
      // floating colorful nebula bg + glowing bracket
      // frame, breathing + perimeter light. price=null.
      cockpit_holo_frame_bg: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitHoloFrameBg({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
        });
      },

      // Fullscreen hologram + floating nav （整屏加导航）:
      // whole screen hologram, navigation floats on top.
      // price=null.
      cockpit_fullscreen_nav: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitFullscreenNav({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
        });
      },

      // Reference align （照电脑参考图对齐）: title/search
      // pill, central brain, cyan-left purple-right wings,
      // in-face glass button columns. price=null.
      cockpit_reference_align: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitReferenceAlign({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
          viewportWidth: typeof args[3] === "number" ? args[3] : undefined,
        });
      },

      // First-screen three-second hierarchy （首屏三秒层级）:
      // brain first, nav second, buttons third. price=null.
      cockpit_first_screen_hierarchy: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitFirstScreenHierarchy({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
        });
      },

      // 401 degraded rendering (无会话降级渲染): pure
      // visual plans degrade without a session so the
      // particle brain + colorful layers are in frame for
      // a new visitor. Data methods stay 401. price=null.
      cockpit_degraded_render: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitDegradedRender();
      },

      // Boot sequence (boot启动序列): Jarvis-style power-on
      // self-check scan lines in the single face, stage walk
      // thinking -> speaking -> standby. price=null.
      cockpit_boot_sequence: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitBootSequence({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
        });
      },

      // Body lightup layer 4 （点亮时刻入本体）: switch-on /
      // tier-upgrade glow ceremony in the control room.
      // price=null.
      cockpit_body_lightup: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitBodyLightup({
          density: (str(args[0], 16) || "luxury") as never,
          kind: (str(args[1], 16) || "switch_on") as never,
          motion: args[2] as never,
          reducedMotion: args[3] as never,
        });
      },

      // Body sound layer 5 (声音设计入本体): synthesized
      // cues in the control room, master off by default,
      // own sound_design settings. price=null.
      cockpit_body_sound: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        return planCockpitBodySound({
          settings: await getSoundDesign(db, session.userId),
          event: str(args[0], 32) || undefined,
        });
      },

      // Body stardust layer 8 (光标星尘卡片磁吸入本体):
      // trail + magnet scoped inside single-face main
      // interface. price=null.
      cockpit_body_stardust: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitBodyStardust({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
          pointerFine: args[3] as never,
        });
      },

      // Body typography layer 6 (奢侈字体图标入本体):
      // serif wide-tracking type + thin-line icons in the
      // single-face control room. price=null.
      cockpit_body_typography: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitBodyTypography({
          density: (str(args[0], 16) || "luxury") as never,
          strokeWidth: args[1] as never,
        });
      },

      // Body motion layer 8 (光流动效入本体): circuit
      // light pulses along the single-face border frame
      // traces, anti-dizzy caps, toggleable. price=null.
      cockpit_body_motion: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitBodyMotion({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
        });
      },

      // Body evolution layer 8 (演进接口入本体):
      // gesture/voice/eye/AI-agent adapters in single-face
      // Control panel, grant-gated. price=null.
      cockpit_body_evolution: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitBodyEvolution({
          enableReserved: args[0] as never,
        });
      },

      // Chamfered glass HUD panel (切角玻璃面板):
      // cut-corner glass button overlays, scan on open.
      // price=null.
      cockpit_glass_panel: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitGlassPanel({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
        });
      },

      // Head-coupled parallax （头耦视差）: mouse + phone
      // tilt shift hologram layers by depth. price=null.
      cockpit_head_parallax: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitHeadParallax({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
          tiltOptIn: args[3] as never,
        });
      },

      // Brand face (品牌面): self-drawn Nexus Prime
      // mothership mark + wordmark, no open-source icon.
      // price=null.
      cockpit_brand: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitBrand({
          wordmark: str(args[0], 32) || undefined,
          openSourceIcon: args[1] as never,
        });
      },

      // Body opening layer 4 (开舱仪式入本体): login
      // three-phase ceremony overlay on the first-screen
      // control room, hatch-open reveals. price=null.
      cockpit_body_opening: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitBodyOpening({
          tier: (str(args[0], 16) || "free") as never,
          admin: args[1] as never,
          firstLogin: args[2] as never,
          motion: args[3] as never,
          reducedMotion: args[4] as never,
        });
      },

      // Luxury icons + typography (奢侈图标排版): thin-line
      // icon set + serif wide-tracking type scale. price=null.
      cockpit_luxury_typography: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitLuxuryTypography({
          density: (str(args[0], 16) || "luxury") as never,
          strokeWidth: args[1] as never,
        });
      },

      // Knowledge starmap （知识库星图）: stars = user's own
      // knowledge entries, brighter/denser with accumulation,
      // touch a star to open it. price=null.
      cockpit_knowledge_starmap: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        return planKnowledgeStarmapFace(
          db, session, str(args[0], 128) || undefined,
          args[1] as never, args[2] as never);
      },

      // Knowledge search (搜索胶囊真搜索): top-center pill
      // queries own knowledge entries for real, ranked
      // title>tag>body, no fake results. price=null.
      cockpit_knowledge_search: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        return planKnowledgeSearch(db, session, args[0], args[1]);
      },

      // Motion light （动效光感）: light pulses flow along
      // circuit paths between skeleton nodes; switchable,
      // anti-dizzy caps, reduced-motion static. price=null.
      cockpit_motion_light: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitMotionLight({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
        });
      },

      // Luxury frame （奢侈边框光纹）: cyan circuit traces on
      // the porthole border. price=null.
      cockpit_luxury_frame: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitLuxuryFrame({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
        });
      },

      // Opening ceremony (开舱仪式): login star-map converges
      // into the tier badge, badge ignites, hatch opens.
      // Skip always allowed, reduced-motion instant. price=null.
      cockpit_opening_ceremony: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitOpeningCeremony({
          tier: (str(args[0], 16) || "free") as never,
          admin: args[1] as never,
          firstLogin: args[2] as never,
          motion: args[3] as never,
          reducedMotion: args[4] as never,
        });
      },

      // Hologram brain center （全息大脑中心）: brain dead
      // center, organs orbiting, cyan pulse links. price=null.
      cockpit_hologram_brain: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitHologramBrain({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
        });
      },

      // Left-column status （左栏状态）: agent metrics +
      // knowledge mini map from real entries/edges scoped
      // to session workspaces. price=null.
      cockpit_left_column: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const target = str(args[0], 128) || undefined;
        return planCockpitLeftColumnStatus(db as never, session, target);
      },

      // Right-column market face （右栏市场商店）: virtual
      // market zones + own AI shop list from the ledger;
      // buy basic/free, open-shop/place-ad extra-fee switches.
      cockpit_right_market: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const split = await latestAdminConfigPayload("shop_ads_split_set");
        const v = await membershipCanUseMany(env, session, ["virtual_shop", "virtual_ads"]);
        const rowsOf = async (event: string) => {
          const rows = await db.prepare(
            `SELECT payload FROM admin_events WHERE actor_id = ? AND event = ?`,
          ).bind(session.userId, event).all<{ payload: string }>();
          return (rows.results ?? []).map((r) => parsePayload(r.payload));
        };
        return planRightMarketFace({
          role: session.role,
          split,
          entitlements: {
            virtual_shop: v["virtual_shop"]?.allowed === true,
            virtual_ads: v["virtual_ads"]?.allowed === true,
          },
          shopRows: await rowsOf("virtual_shop_opened"),
          adRows: await rowsOf("virtual_ad_placed"),
        });
      },

      // Control-room layout (三栏版式整合): left status /
      // center brain starmap / right market, background and
      // frame hologram, no solid border. price=null.
      cockpit_control_room_layout: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitControlRoomLayout({
          viewportWidth: (typeof args[0] === "number" ? args[0] : undefined) as never,
          density: (str(args[1], 16) || "luxury") as never,
          motion: args[2] as never,
          reducedMotion: args[3] as never,
        });
      },

      // Cursor stardust （光标星尘）: pointer trail + magnetic
      // card hover. Touch/reduced-motion off. price=null.
      cockpit_cursor_stardust: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitCursorStardust({
          density: (str(args[0], 16) || "luxury") as never,
          motion: args[1] as never,
          reducedMotion: args[2] as never,
          pointerFine: args[3] as never,
        });
      },

      // Empty-state nebula (空状态星云): empty faces show a
      // deep-space nebula guide + one next action; count>0
      // hides it. price=null.
      cockpit_empty_nebula: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitEmptyNebula({
          face: (str(args[0], 32) || "skill_center") as never,
          count: (args[1] === undefined ? 0 : args[1]) as never,
          motion: args[2] as never,
          reducedMotion: args[3] as never,
        });
      },

      // Fleet medal & rank （勋章军衔）: rank grows with
      // tier + real accumulation; medals from ledgers.
      fleet_medal_rank: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const target = str(args[0], 128) || undefined;
        return planFleetMedalFace(db, session, target);
      },

      // Evolution interface （演进接口）: holographic control
      // layer pluggable — touch active, gesture/voice/eye/
      // AI-agent reserved on the same intent bus. price=null.
      cockpit_evolution_interface: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitEvolutionInterface({
          enableReserved: args[0] as never,
        });
      },

      // Voice intent face （语音意图）: catalog only — the
      // backend never receives audio or transcripts; local
      // recognition + local parsing ride the intent bus.
      cockpit_voice_intent_face: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitVoiceIntentFace();
      },

      // Gesture intent face （手势意图）: catalog only — the
      // backend never receives frames or landmarks; local
      // recognition + local geometry ride the intent bus.
      cockpit_gesture_intent_face: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitGestureIntentFace();
      },

      // Responsive acceptance （双端响应式验收）: mobile/
      // desktop breakpoints, touch floor, feature parity
      // checklist enforced by name. price=null.
      cockpit_responsive_acceptance: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitResponsiveAcceptance({
          width: (args[0] === undefined ? 390 : args[0]) as never,
          pointerFine: args[1] as never,
          touchTargetPx: args[2] as never,
          fontPx: args[3] as never,
          horizontalScroll: args[4] as never,
          hoverOnly: args[5] as never,
          features: args[6] as never,
        });
      },

      // AI-agent intent face (AI智能体意图): catalog only —
      // a third-party AI rides the intent bus labelled,
      // scoped, audited, removable; it never sees the bus
      // or any credential, and its key never transits here.
      cockpit_ai_agent_intent_face: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitAiAgentIntentFace();
      },

      // Eye intent reserved face （眼动意图预留）: default
      // OFF, catalog only — backend never receives frames
      // or gaze samples; dwell selection rides intent bus.
      cockpit_eye_intent_face: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitEyeIntentFace();
      },
      cockpit_ui_language: async (...args: unknown[]) => {
        ctxOf(args);
        return planCockpitUiLanguageFace(str(args[0], 16) || undefined);
      },

      // Marketing copy face （营销文案创作）: advanced switch
      // marketing_copy decides; off previews categories only.
      marketing_copy_face: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const target = str(args[0], 128) || undefined;
        const subject = target && target !== session.userId
          ? { ...session, userId: target, role: "member" as const }
          : session;
        return planMarketingCopyFace(db, session,
          await verdictFor(subject, MARKETING_COPY_FEATURE), target);
      },
      marketing_copy_create: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const verdict = await verdictFor(session, MARKETING_COPY_FEATURE);
        const gate = decideMarketingCopyCreate(verdict, args[0], args[1]);
        if (!gate.ok) return gate;
        const copyId = `mc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        await writeEvent(session.userId, session.userId, "",
          "marketing_copy_created", {
            copy_id: copyId, category: gate.category,
            title: gate.title, price: null,
          });
        return { ok: true, copy_id: copyId, category: gate.category,
          category_zh: gate.category_zh, title: gate.title, price: null };
      },

      // Lightup moment face （点亮时刻）: switch-on / tier
      // upgrade glow ceremony from the entitlement ledger;
      // seen is ledgered so each activation plays once.
      lightup_moment_face: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const target = str(args[0], 128) || undefined;
        return planLightupFace(db, session, target);
      },
      lightup_moment_seen: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const face = await planLightupFace(db, session);
        if (!face.ok) return face;
        const gate = decideLightupSeen(
          args[0], face.pending.map((m) => m.moment_id));
        if (!gate.ok) return gate;
        await writeEvent(session.userId, session.userId, "",
          "lightup_moment_seen", {
            moment_id: gate.moment_id, price: null,
          });
        return { ok: true, moment_id: gate.moment_id,
          already_seen: false, price: null };
      },

      // Sound design face （声音设计面）: synthesized cue
      // catalog + own settings, master off by default,
      // volume/category toggles persisted own-row.
      sound_design_face: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        return planSoundDesignFace(
          await getSoundDesign(db, session.userId));
      },
      sound_design_set: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        return setSoundDesign(db, session.userId, args[0]);
      },

      // Customer service face (客服开关面): advanced switch
      // ai_customer_service decides; off previews topics only.
      customer_service_face: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const target = str(args[0], 128) || undefined;
        const subject = target && target !== session.userId
          ? { ...session, userId: target, role: "member" as const }
          : session;
        return planCustomerServiceFace(db, session,
          await verdictFor(subject, CUSTOMER_SERVICE_FEATURE), target);
      },
      customer_service_submit: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const verdict = await verdictFor(session, CUSTOMER_SERVICE_FEATURE);
        const gate = decideCustomerServiceSubmit(verdict, args[0], args[1]);
        if (!gate.ok) return gate;
        const ticketId = `cs-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        await writeEvent(session.userId, session.userId, "",
          "customer_service_ticket_submitted", {
            ticket_id: ticketId, topic: gate.topic,
            title: gate.title,
            needs_human_review: gate.needs_human_review, price: null,
          });
        return { ok: true, ticket_id: ticketId, topic: gate.topic,
          topic_zh: gate.topic_zh, title: gate.title,
          needs_human_review: gate.needs_human_review, price: null };
      },
      // Learning center face （学习中心）: advanced switch
      // learning_center decides; off previews categories only.
      learning_center_face: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const target = str(args[0], 128) || undefined;
        const subject = target && target !== session.userId
          ? { ...session, userId: target, role: "member" as const }
          : session;
        return planLearningCenterFace(db, session,
          await verdictFor(subject, LEARNING_CENTER_FEATURE), target);
      },
      learning_center_progress: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const verdict = await verdictFor(session, LEARNING_CENTER_FEATURE);
        const gate = decideLearningProgress(verdict, args[0], args[1], args[2]);
        if (!gate.ok) return gate;
        const lessonId = str(args[3], 128)
          || `ln-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        await writeEvent(session.userId, session.userId, "",
          gate.action === "complete"
            ? "learning_lesson_completed" : "learning_lesson_started", {
            lesson_id: lessonId, category: gate.category,
            title: gate.title, price: null,
          });
        return { ok: true, lesson_id: lessonId, action: gate.action,
          category: gate.category, category_zh: gate.category_zh,
          title: gate.title,
          status: gate.action === "complete" ? "completed" : "in_progress",
          price: null };
      },
      // Content review face （内容审核）: advanced switch
      // content_review decides; off previews categories only.
      // Content review face: advanced switch content_review.
      content_review_face: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const target = str(args[0], 128) || undefined;
        const subject = target && target !== session.userId
          ? { ...session, userId: target, role: "member" as const }
          : session;
        return planContentReviewFace(db, session,
          await verdictFor(subject, CONTENT_REVIEW_FEATURE), target);
      },
      content_review_submit: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const verdict = await verdictFor(session, CONTENT_REVIEW_FEATURE);
        const gate = decideContentReviewSubmit(verdict, args[0], args[1]);
        if (!gate.ok) return gate;
        const reviewId = `cr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        await writeEvent(session.userId, session.userId, "",
          "content_review_submitted", {
            review_id: reviewId, category: gate.category,
            title: gate.title, ref_id: str(args[2], 128), price: null,
          });
        return { ok: true, review_id: reviewId, category: gate.category,
          category_zh: gate.category_zh, title: gate.title,
          status: "pending", price: null };
      },
      content_review_decide: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        if (session.role !== "admin")
          return { ok: false, reason: "admin_only", price: null };
        const reviewId = str(args[0], 128);
        if (!reviewId)
          return { ok: false, reason: "review_not_found", price: null };
        const rows = (await db.prepare(
          `SELECT event, actor_id, payload, created_at FROM admin_events
            WHERE event IN ('content_review_submitted', 'content_review_decided')
              AND created_at > 0 AND created_at <= ?
              AND length(payload) <= 16384
              AND CASE WHEN json_valid(payload)
                  THEN json_extract(payload, '$.review_id') END = ?
            ORDER BY created_at ASC, rowid ASC LIMIT 50`,
        ).bind(Date.now() + 60_000, reviewId)
         .all<EventRow & { actor_id: string }>()).results ?? [];
        let submission: { review_id: string; submitter_id: string; status: string } | null = null;
        for (const row of rows) {
          // Stored-row rebuild: unbounded parse, a "null" payload
          // crashing on .decision, a future decided row deciding
          // today, and a raw actor_id all came from polluted rows;
          // producer rows are bounded objects at write time.
          if (!validStoredCreatedAt(row.created_at)) continue;
          const payload = parseStoredPayload(row.payload);
          if (!payload || payload.review_id !== reviewId) continue;
          if (row.event === "content_review_submitted" && !submission) {
            const submitter = str(row.actor_id, 128);
            if (!submitter) continue;
            submission = { review_id: reviewId,
              submitter_id: submitter, status: "pending" };
          } else if (row.event === "content_review_decided" && submission &&
              (payload.decision === "approved" || payload.decision === "rejected")) {
            submission.status = payload.decision;
          }
        }
        const gate = decideContentReviewDecision(session, submission, args[1]);
        if (!gate.ok) return gate;
        await writeEvent(session.userId, gate.submitter_id, "",
          "content_review_decided", {
            review_id: reviewId, submitter_id: gate.submitter_id,
            decision: gate.decision, note: str(args[2], 200), price: null,
          });
        return { ok: true, review_id: reviewId,
          decision: gate.decision, price: null };
      },

      // Business assistant face (业务助手): advanced switch
      // business_assistant decides; off previews categories.
      business_assistant_face: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const target = str(args[0], 128) || undefined;
        const subject = target && target !== session.userId
          ? { ...session, userId: target, role: "member" as const }
          : session;
        return planBusinessAssistantFace(db, session,
          await verdictFor(subject, BUSINESS_ASSISTANT_FEATURE), target);
      },
      business_assistant_dispatch: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const verdict = await verdictFor(session, BUSINESS_ASSISTANT_FEATURE);
        const gate = decideBusinessAssistantDispatch(verdict, args[0], args[1]);
        if (!gate.ok) return gate;
        const taskId = `ba-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        await writeEvent(session.userId, session.userId, "",
          "business_assistant_dispatched", {
            task_id: taskId, category: gate.category,
            title: gate.title, price: null,
          });
        return { ok: true, task_id: taskId, category: gate.category,
          category_zh: gate.category_zh, title: gate.title, price: null };
      },

      // Health center face (健康中心): advanced switch
      // health_center decides; off previews categories.
      health_center_face: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const target = str(args[0], 128) || undefined;
        return planHealthCenterFace(db, session,
          await verdictFor(session, HEALTH_CENTER_FEATURE), target);
      },
      health_center_record: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const verdict = await verdictFor(session, HEALTH_CENTER_FEATURE);
        const gate = decideHealthCenterRecord(verdict, args[0], args[1]);
        if (!gate.ok) return gate;
        const entryId = `hc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        await writeEvent(session.userId, session.userId, "",
          "health_center_recorded", {
            entry_id: entryId, category: gate.category,
            title: gate.title, price: null,
          });
        return { ok: true, entry_id: entryId, category: gate.category,
          category_zh: gate.category_zh, title: gate.title, price: null };
      },

      // Finance center face (财务中心): advanced switch
      // finance_center decides; off previews categories.
      finance_center_face: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const target = str(args[0], 128) || undefined;
        return planFinanceCenterFace(db, session,
          await verdictFor(session, FINANCE_CENTER_FEATURE), target);
      },
      finance_center_record: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const verdict = await verdictFor(session, FINANCE_CENTER_FEATURE);
        const gate = decideFinanceCenterRecord(verdict, args[0], args[1], args[2]);
        if (!gate.ok) return gate;
        const entryId = `fc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        await writeEvent(session.userId, session.userId, "",
          "finance_center_recorded", {
            entry_id: entryId, category: gate.category,
            title: gate.title, amount_cents: gate.amount_cents, price: null,
          });
        return { ok: true, entry_id: entryId, category: gate.category,
          category_zh: gate.category_zh, title: gate.title,
          amount_cents: gate.amount_cents, price: null };
      },

      // Theme skins （主题皮肤）: advanced switch theme_skins
      // unlocks 深空黑金/星云紫/极光青； default 深空青 basic.
      theme_skin_face: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const target = str(args[0], 128) || undefined;
        return planThemeSkinFace(db, session,
          await verdictFor(session, THEME_SKINS_FEATURE), target);
      },
      theme_skin_select: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const verdict = await verdictFor(session, THEME_SKINS_FEATURE);
        const gate = decideThemeSkinSelect(
          verdict, args[0], session.role === "admin");
        if (!gate.ok) return gate;
        await writeEvent(session.userId, session.userId, "",
          "theme_skin_selected", {
            skin: gate.skin, skin_zh: gate.skin_zh, price: null,
          });
        return { ok: true, skin: gate.skin, skin_zh: gate.skin_zh,
          luxury: gate.luxury, vars: gate.vars, price: null,
          purchasable: false };
      },

      skill_center: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        return planSkillCenterFace(
          db, session, str(args[0], 128) || undefined);
      },

      // Register / record use of an own skill (ledger rows
      // the skill center derives from). Own skills only.
      skill_register: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const key = str(args[0], 64);
        if (!key) return { ok: false, reason: "invalid_skill_key", price: null };
        await writeEvent(session.userId, session.userId, "",
          "user_skill_registered", {
            skill_key: key,
            name_zh: str(args[1], 64) || key,
            category: str(args[2], 32) || "未分类",
            self_built: args[3] === true,
            price: null,
          });
        return { ok: true, skill_key: key, price: null, purchasable: false };
      },
      // External skill security face （外部技能安全审查）:
      // Skill.sh blacklist hard-reject, official-repo
      // whitelist, pre-install checklist. price=null.
      skill_security_face: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        return planExternalSkillSecurityFace(
          db, session, str(args[0], 128) || undefined);
      },
      skill_security_review: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const sourceUrl = str(args[0], 512);
        const checklist = (args[1] && typeof args[1] === "object")
          ? args[1] as Record<string, unknown> : {};
        const verdict = reviewExternalSkill(
          { source_url: sourceUrl, checklist });
        await writeEvent(session.userId, session.userId, "",
          "external_skill_reviewed", {
            source_url: sourceUrl, verdict: verdict.verdict,
            source_kind: verdict.source_kind,
            missing_checks: verdict.missing_checks, price: null,
          });
        return verdict;
      },
      // External skill fusion list （融合清单）: register a
      // reviewed external skill into the super Skill with
      // no-duplicate judgement vs fused skills/capabilities.
      skill_fusion_face: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        return planSkillFusionFace(
          db, session, str(args[0], 128) || undefined);
      },
      skill_fusion_register: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const input = (args[0] && typeof args[0] === "object")
          ? args[0] as Record<string, unknown> : {};
        const { entries } = await loadSkillFusionLedger(db, session.userId);
        const verdict = decideSkillFusion(input, entries);
        await writeEvent(session.userId, session.userId, "",
          "external_skill_fusion_judged", {
            skill_key: verdict.skill_key,
            capability_key: verdict.capability_key,
            source_url: str(input.source_url, 512),
            verdict: verdict.verdict,
            duplicate_of: verdict.duplicate_of,
            merge_target: verdict.merge_target,
            price: null,
          });
        return verdict;
      },
      skill_use: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const key = str(args[0], 64);
        if (!key) return { ok: false, reason: "invalid_skill_key", price: null };
        await writeEvent(session.userId, session.userId, "",
          "user_skill_used", { skill_key: key, price: null });
        return { ok: true, skill_key: key, price: null, purchasable: false };
      },

      // Annotate own skill （标注/留意）: advanced switch,
      // membership decides; basic tiers refused by name.
      skill_annotate: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const key = str(args[0], 64);
        if (!key) return { ok: false, reason: "invalid_skill_key", price: null };
        const face: any = await planSkillCenterFace(db as never, session);
        if (!face.ok || face.can_annotate !== true) {
          return { ok: false, reason: "advanced_tier_annotate", price: null };
        }
        await writeEvent(session.userId, session.userId, "",
          "user_skill_annotated", {
            skill_key: key,
            note_zh: str(args[1], 128) || null,
            watch: args[2] === true,
            price: null,
          });
        return { ok: true, skill_key: key, price: null, purchasable: false };
      },

      // Document template library face (文档模板库):
      // common templates by category, one-click apply,
      // membership tier decides locks. price=null.
      doc_template_library: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        return planDocTemplateLibraryFace(
          db, session, str(args[0], 128) || undefined);
      },
      doc_template_apply: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const key = str(args[0], 64);
        if (!key) return { ok: false, reason: "unknown_template", price: null };
        const applied: any = await planDocTemplateApply(db as never, session, key);
        if (!applied.ok) return applied;
        await writeEvent(session.userId, session.userId, "",
          "doc_template_applied", {
            template_key: applied.template_key, kind: applied.kind,
            category: applied.category, price: null,
          });
        return applied;
      },

      // Five-face overview navigation (AI创作中心五面总览):
      // one entry counting skill/data/creation/task/member
      // from each face's own single source, skill center
      // included (total/dusty true counts). price=null.
      five_face_overview: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const target = str(args[0], 128) || undefined;
        const subject = target && target !== session.userId
          ? { ...session, userId: target, role: "member" as const } : session;
        const [skill, data, creation, verdicts, ordersRes, unreadRow] =
          await Promise.all([
            planSkillCenterFace(db, session, target),
            planDataCenterFace(db, session, target),
            planCreationCenterFace(db, session, target),
            membershipCanUseMany(env, subject, [
              ...MEMBERSHIP_BASIC_FEATURES, ...MEMBERSHIP_ADVANCED_FEATURES,
              TASK_CENTER_FEATURE]),
            db.prepare(
              `SELECT event, payload, created_at FROM (
                 SELECT *, ROW_NUMBER() OVER (
                   PARTITION BY json_extract(payload, '$.order_id')
                   ORDER BY created_at DESC, rowid DESC) AS rn
                   FROM admin_events
                  WHERE event LIKE 'erp_order_%' AND json_valid(payload)
                    AND length(payload) <= 16384
                    AND created_at > 0 AND created_at <= ?
                    AND (? = 'admin'
                         OR json_extract(payload, '$.creator') = ?
                         OR json_extract(payload, '$.assignee') = ?)
               ) WHERE rn = 1 ORDER BY created_at DESC LIMIT 200`,
            ).bind(Date.now() + 60_000, session.role,
                   session.userId, session.userId)
             .all<{ event: string; payload: string; created_at: number }>(),
            db.prepare(
              `SELECT COUNT(DISTINCT ev.id) AS n FROM entry_events ev
                 JOIN entries e ON e.id = ev.entry_id
                 JOIN memberships m ON m.workspace_id = e.workspace_id
                WHERE m.user_id = ? AND ev.actor_id != ?
                  AND ev.created_at > 0 AND ev.created_at <= ?
                  AND NOT EXISTS (SELECT 1 FROM admin_events ack
                                   WHERE ack.actor_id = ?
                                     AND ack.event = 'notification_ack'
                                     AND ack.created_at > 0 AND ack.created_at <= ?
                                     AND length(ack.payload) <= 16384
                                     AND CASE WHEN json_valid(ack.payload)
                                         THEN json_extract(ack.payload, '$.ack_event_id') END = ev.id)`,
            ).bind(session.userId, session.userId,
                   Date.now() + 60_000, session.userId,
                   Date.now() + 60_000)
             .first<{ n: number }>(),
          ]);
        const member = await planMemberCenterFace(db, session, target, verdicts);
        const orders: TaskOrder[] = [];
        const seenOrders = new Set<string>();
        for (const r of ordersRes.results ?? []) {
          // Stored-row rebuild: unbounded parse and raw String()
          // fields let a polluted row ship oversize/lone-surrogate
          // text and a future updated_at into the task face.
          if (!validStoredCreatedAt(r.created_at)) continue;
          const p = parseStoredPayload(r.payload);
          if (!p) continue;
          const orderId = str(p.order_id, 128);
          if (!orderId || seenOrders.has(orderId)) continue;
          seenOrders.add(orderId);
          const sched = p.scheduled_at;
          orders.push({
            order_id: orderId, title: str(p.title, 200),
            creator: str(p.creator, 128), assignee: str(p.assignee, 128),
            state: r.event, updated_at: r.created_at,
            scheduled_at: typeof sched === "number" && Number.isFinite(sched)
              && sched > 0 && sched <= Date.now() + 366 * 86_400_000
              ? sched : null,
          });
        }
        const unreadN = typeof unreadRow?.n === "number"
          && Number.isFinite(unreadRow.n) && unreadRow.n > 0
          ? Math.min(Math.floor(unreadRow.n), 10_000) : 0;
        const task = buildTaskCenter({
          orders,
          notifications: Array.from({ length: unreadN },
            (_, i) => ({ id: `unread-${i}`, event: "unread", created_at: 0, read: false })),
          switchAllowed: session.role === "admin" ||
            verdicts[TASK_CENTER_FEATURE]?.allowed === true,
          now: Date.now(),
        });
        return buildFiveFaceOverview({
          skill, data, creation, task, member });
      },

      // Storage quota face (public membership gap): free capacity
      // is small on purpose, upgrading membership expands it
      // (掌舵人 2026-12-23). Read-only verdict from the same
      // entitlement truth as can_use; an entitlement payload quota
      // may raise the expanded tier but never past the basic-paid
      // logical 1GiB pooled tier. Admin direct-through unlimited.
      // price=null: upgrade is shown, never purchasable yet.
      storage_quota: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const used = args[0];
        if (typeof used !== "number" || !Number.isFinite(used) || used < 0) {
          return { ok: false, reason: "invalid_used_bytes", price: null };
        }
        const usedBytes = Math.floor(used);
        if (session.role === "admin") {
          return {
            ok: true, tier: "admin", data_paid: false,
            data_upgrade_available: false, data_upgrade_sku: "data_sale",
            next_tier_quota_bytes: null, quota_bytes: null,
            logical_quota_bytes: null, allocation: "admin_unlimited",
            physical_reserved_bytes: 0, max_repo_count: null,
            repo_count: 1, per_repo_cap_bytes: STORAGE_REPO_CAP_BYTES,
            used_bytes: usedBytes, remaining_bytes: null,
            over_quota: false, upgrade_available: false,
            upgrade_sku: "storage_expanded", price: null, purchasable: false,
          };
        }
        const quotas = await storageTierQuotas(env.DB);
        if (!quotas) return { ok: false, reason: "tier_config_invalid", quota_bytes: null, price: null, purchasable: false };
        const verdicts = await membershipCanUseMany(env, session, [
          "storage_expanded", "data_sale",
        ]);
        const verdict = verdicts["storage_expanded"];
        const expanded = verdict?.allowed === true;
        const dataPaid = verdicts["data_sale"]?.allowed === true;
        const dataTier = expanded && dataPaid;
        const payloadQuota =
          typeof verdict?.quota === "number" &&
          Number.isFinite(verdict.quota) &&
          verdict.quota > 0
            ? Math.floor(verdict.quota)
            : null;
        const tierCap = dataTier ? quotas.data : quotas.expanded;
        const quotaBytes = expanded
          ? Math.min(Math.max(payloadQuota ?? tierCap, quotas.free), tierCap)
          : quotas.free;
        return {
          ok: true,
          tier: dataTier ? "data_expanded" : expanded ? "expanded" : "free",
          data_paid: dataPaid,
          data_upgrade_available: expanded && !dataPaid,
          data_upgrade_sku: "data_sale",
          next_tier_quota_bytes: expanded && !dataPaid ? quotas.data : null,
          config_source: quotas.source, config_version: quotas.version,
          quota_bytes: quotaBytes,
          logical_quota_bytes: quotaBytes,
          // Pooled reuse: 1G logical, zero bytes physically
          // reserved; segments grow on demand (max 32 repos).
          allocation: expanded ? "pooled_logical" : "single_repo",
          physical_reserved_bytes: 0,
          repo_count: 1,
          max_repo_count: Math.ceil(quotaBytes / STORAGE_REPO_CAP_BYTES),
          per_repo_cap_bytes: STORAGE_REPO_CAP_BYTES,
          used_bytes: usedBytes,
          remaining_bytes: Math.max(quotaBytes - usedBytes, 0),
          over_quota: usedBytes > quotaBytes,
          usage_ratio: quotaBytes ? usedBytes / quotaBytes : null,
          upgrade_available: !expanded,
          upgrade_sku: "storage_expanded",
          price: null,
          purchasable: false,
        };
      },


      // Paid 1G use-freely stickiness face (掌舵人 2026-12-23:
      // 付费后1G随便用): same entitlement truth as storage_quota,
      // read-only, no throttling, warn only at 90%, downgrade
      // keeps data readonly+export. price=null.
      storage_stickiness: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const used = args[0];
        const items = args[1] === undefined ? 0 : args[1];
        if (typeof used !== "number" || !Number.isFinite(used) || used < 0 ||
            typeof items !== "number" || !Number.isInteger(items) ||
            items < 0 || items > 100_000_000) {
          return { ok: false, reason: "invalid_usage", price: null };
        }
        if (session.role === "admin") {
          return planStorageStickiness({
            tier: "admin", quotaBytes: null,
            usedBytes: Math.floor(used), itemCount: items,
          });
        }
        const quotas = await storageTierQuotas(env.DB);
        if (!quotas) return { ok: false, reason: "tier_config_invalid", quota_bytes: null, price: null };
        const v = await membershipCanUseMany(env, session, [
          "storage_expanded", "data_sale",
        ]);
        const expanded = v["storage_expanded"]?.allowed === true;
        const dataTier = expanded && v["data_sale"]?.allowed === true;
        return planStorageStickiness({
          tier: dataTier ? "data_expanded" : expanded ? "expanded" : "free",
          quotaBytes: dataTier ? quotas.data : expanded ? quotas.expanded : quotas.free,
          usedBytes: Math.floor(used), itemCount: items,
        });
      },

      // Capacity-pool unified metering: CF free capacity is one
      // account pool; paid tiers only raise logical quota.
      // Admin-only platform view, read-only, price=null.
      capacity_pool: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        if (session.role !== "admin") {
          return { ok: false, reason: "admin_only", price: null };
        }
        // Options (4th arg, ctx stays last) carry monthly
        // revenue + every admin-configurable pool setting
        // (数值不要写死) into the core; without this the
        // income face was permanently revenue_unknown through
        // the real route. Non-object options and ghost keys
        // fail-closed (core exact-shape gate); positional
        // repos/ops/quotas always win over option spoofs.
        // Positional shape exact: repos/ops[/quotas[/options]]
        // + ctx last. Frontend mount sends only [[],0], so ctx
        // landed in the quotas slot and core rejected
        // invalid_logical_quotas — real mount always showed
        // 暂不可用; extra positional args were silently
        // swallowed (caller believed they took effect).
        const positional = args.length - 1;
        if (positional > 4) {
          return { ok: false, reason: "unexpected_input_keys", price: null };
        }
        // JSON null options = absent (house null=absence口径,
        // core normalizes null option values the same way).
        const options = positional > 3 && args[3] !== null ? args[3] : undefined;
        if (options !== undefined &&
            (!options || typeof options !== "object" || Array.isArray(options))) {
          return { ok: false, reason: "unexpected_input_keys", price: null };
        }
        return meterCapacityPool({
          ...(options as Record<string, unknown> | undefined),
          repos: args[0], opsUsedToday: args[1],
          logicalQuotas: positional > 2 ? args[2] : undefined,
        });
      },

      // Region pricing tiers (掌舵人 2026-12-23): developed-country
      // income baseline, lower income levels step down relatively.
      // Read-only mechanism, price=null, billing-country basis.
      region_pricing: async (...args: unknown[]) => {
        ctxOf(args);
        return planRegionPricing({ country: args[0] });
      },

      // Price-feel scheme (掌舵人 2026-12-23): anchor-first annual
      // discount, cheapest same-capacity feeling. Relative units
      // only, read-only, price=null.
      price_feel: async (...args: unknown[]) => {
        ctxOf(args);
        // Capacity labels follow the admin-persisted tier
        // config (free/medium/advanced), same consumer wiring
        // as storage faces; corrupt row fails closed with no
        // stale hardcoded label. 改数值不发版, price=null.
        const quotas = await storageTierQuotas(env.DB);
        if (!quotas) return { ok: false, reason: "tier_config_invalid", price: null, purchasable: false };
        return planPriceFeel({
          free: quotas.free, basic: quotas.expanded, dataPlus: quotas.data,
          configSource: quotas.source, configVersion: quotas.version,
        });
      },

      // Developed-country price anchor (掌舵人 2026-12-23): USD
      // 20-30/month candidate band, anchor only not final price,
      // read-only, price=null.
      price_anchor: async (...args: unknown[]) => {
        ctxOf(args);
        return planPriceAnchor();
      },

      // Three-tier pricing master table (掌舵人 2026-12-23):
      // ordinary/middle/advanced feature matrix + anchor bands,
      // shop/ads extra-charge addons. Read-only, price=null.
      tier_pricing_table: async (...args: unknown[]) => {
        ctxOf(args);
        return planTierPricingTable();
      },

      // Four-tier numeric config face (掌舵人 2026-12-23
      // 16:29-16:30): every tier value (capacity/devices/
      // groups/data sources/price) is admin-settable config,
      // never hardcoded — changing values needs no new
      // release. Reads the admin-persisted config row (absent
      // row = defaults); a corrupt row fails closed inside
      // the core with no values shown. price=null.
      tier_config: async (...args: unknown[]) => {
        ctxOf(args);
        const { config } = await resolveTierConfig(env.DB);
        return planTierConfigFace(config as TierConfig);
      },

      // Virtual-world shop/ads switches (掌舵人 2026-12-23):
      // buying is basic for ordinary users; shop/ads are
      // merchant switches charged extra, each by entitlement.
      // Read-only face, price=null, nothing purchasable.
      virtual_shop_ads: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const v = await membershipCanUseMany(env, session, ["virtual_shop", "virtual_ads"]);
        return planVirtualShopAds({
          role: session.role,
          entitlements: {
            virtual_shop: v["virtual_shop"]?.allowed === true,
            virtual_ads: v["virtual_ads"]?.allowed === true,
          },
        });
      },

      // Shop/ads switch enforcement (掌舵人 2026-12-23: 店铺
      // 广告额外付费开关, 基础免费不含, 开通才可用, 分成
      // 60-70数值配置): open_shop/place_ad check the extra-fee
      // entitlement before any ledger write; denied writes
      // nothing. Split band from the latest admin config event
      // (absent = 60/70 defaults, corrupt fails closed).
      // Same shop_id/ad_id replay is idempotent. price=null.
      open_shop: async (...args: unknown[]) => shopAdsAction("open_shop", args),
      place_ad: async (...args: unknown[]) => shopAdsAction("place_ad", args),
      set_shop_ads_split: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        if (session.role !== "admin") return { ok: false, reason: "admin_only", price: null };
        const split = validateShopAdsSplit({ low: args[0], high: args[1] });
        if (!split) return { ok: false, reason: "shop_ads_split_invalid", price: null };
        const eventId = await writeEvent(session.userId, session.userId, "", "shop_ads_split_set", { ...split, price: null });
        return { ok: true, event_id: eventId, platform_share_pct: split, price: null, purchasable: false };
      },

      // Referral/agent commission enforcement (掌舵人
      // 2026-12-23: 代理售卖平台收百分比, 代理约40%;
      // 一邮箱一账号别名归一防自荐刷单): buyer binds one
      // referrer ever in the ledger (self/alias/rebind
      // refused, replay idempotent); commission records
      // once per paid/fulfilled order at the admin numeric
      // config (default 40, corrupt fails closed), amount
      // from the order row, price_cents NULL records rate
      // only. Refused writes nothing. price=null.
      bind_referrer: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const bound = await earliestReferrerId(session.userId);
        const d = decideReferrerBind({
          buyer_id: session.userId, referrer_id: args[0],
          buyer_email: args[1], referrer_email: args[2],
          bound_referrer_id: bound,
        });
        if (!d.allowed) return { ok: false, reason: d.reason, price: null, purchasable: false };
        if (d.duplicate) return { ok: true, duplicate: true, referrer_id: d.referrer_id, price: null, purchasable: false };
        const eventId = await writeEvent(session.userId, session.userId, "", "referrer_bound", {
          referrer_id: d.referrer_id, price: null,
        });
        return { ok: true, duplicate: false, referrer_id: d.referrer_id, event_id: eventId, price: null, purchasable: false };
      },
      set_referral_share: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        if (session.role !== "admin") return { ok: false, reason: "admin_only", price: null };
        const pct = validateReferralShare({ agent_share_pct: args[0] });
        if (pct === null) return { ok: false, reason: "referral_share_invalid", price: null };
        const eventId = await writeEvent(session.userId, session.userId, "", "referral_share_set", { agent_share_pct: pct, price: null });
        return { ok: true, event_id: eventId, agent_share_pct: pct, platform_share_pct: 100 - pct, price: null, purchasable: false };
      },
      referral_commission: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const orderId = idStr(args[0], 128);
        const order = orderId ? await db.prepare(
          `SELECT id, user_id, status, price_cents FROM membership_orders WHERE id = ?`,
        ).bind(orderId).first<{ id: string; user_id: string; status: string; price_cents: number | null }>() : null;
        if (!order) return { ok: false, reason: "order_not_found", price: null, purchasable: false };
        if (session.role !== "admin" && order.user_id !== session.userId) {
          return { ok: false, reason: "not_own_order", price: null, purchasable: false };
        }
        const referrer = await earliestReferrerId(order.user_id);
        const cfg = await latestAdminConfigPayload("referral_share_set");
        const prior = await db.prepare(
          `SELECT payload, created_at FROM admin_events
            WHERE event = 'referral_commission_recorded'
              AND CASE WHEN json_valid(payload)
                       THEN json_extract(payload, '$.order_id') END = ?
              AND created_at > 0 AND created_at <= ?
            LIMIT 1`,
        ).bind(orderId, Date.now() + 60_000)
          .all<{ payload: string; created_at: number }>();
        const d = decideReferralCommission({
          buyer_id: order.user_id, referrer_id: referrer,
          order_id: orderId, order_status: order.status,
          amount_cents: order.price_cents,
          config: cfg,
          already_recorded: (prior.results ?? []).some(
            (r) => validStoredCreatedAt(r.created_at)),
        });
        if (!d.allowed) return { ok: false, reason: d.reason, agent_share_pct: d.agent_share_pct, price: null, purchasable: false };
        if (d.duplicate) return { ok: true, duplicate: true, order_id: orderId, agent_share_pct: d.agent_share_pct, price: null, purchasable: false };
        const eventId = await writeEvent(session.userId, d.referrer_id, "", "referral_commission_recorded", {
          order_id: orderId, buyer_id: order.user_id, referrer_id: d.referrer_id,
          agent_share_pct: d.agent_share_pct, platform_share_pct: d.platform_share_pct,
          amount_cents: d.amount_cents, commission_cents: d.commission_cents, price: null,
        });
        return { ok: true, duplicate: false, order_id: orderId, referrer_id: d.referrer_id, agent_share_pct: d.agent_share_pct, platform_share_pct: d.platform_share_pct, amount_cents: d.amount_cents, commission_cents: d.commission_cents, event_id: eventId, price: null, purchasable: false };
      },

      // Three-tier access (掌舵人 2026-12-23): 普通无数据接口,
      // 中等万物互联, 高级数据接口+万物互联. Tier derived from
      // entitlements, read-only, price=null.
      tier_access: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        if (session.role === "admin") return planTierAccess({ admin: true });
        const v = await membershipCanUseMany(env, session, ["iot_connect", "data_interface"]);
        return planTierAccess({
          iot_connect: v["iot_connect"]?.allowed === true,
          data_interface: v["data_interface"]?.allowed === true,
        });
      },

      // Matrix group-chat tiers (掌舵人 2026-12-23): 普通单聊,
      // 中等(iot)群聊有限制, 高级矩阵群聊. Read-only, price=null.
      matrix_group_chat: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        // Group counts follow admin-persisted config (改群数
        // 不发版); corrupt row fails closed, no invented quota.
        const { config } = await resolveTierConfig(env.DB);
        if (!config) return { ok: false, reason: "tier_config_invalid", price: null, purchasable: false };
        const v = await membershipCanUseMany(env, session, ["matrix_social", "iot_connect", "data_interface"]);
        return planMatrixGroupChat({
          role: session.role,
          config,
          entitlements: {
            matrix_social: v["matrix_social"]?.allowed === true,
            iot_connect: v["iot_connect"]?.allowed === true,
            data_interface: v["data_interface"]?.allowed === true,
          },
        });
      },

      // Tencent-style switches fused into three tiers
      // (掌舵人 2026-12-23): ordinary buy/single-chat,
      // medium 万物互联, advanced data+matrix group;
      // shop/ads merchant extra. Read-only, price=null.
      tencent_tier_fusion: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const feats = TENCENT_TIER_SWITCHES.filter((s) => s.min_tier !== "ordinary").map((s) => s.feature);
        const v = await membershipCanUseMany(env, session, feats);
        const entitlements: Record<string, boolean> = {};
        for (const f of feats) entitlements[f] = v[f]?.allowed === true;
        return planTencentTierFusion({ role: session.role, entitlements });
      },

      // Sell functions, data only to advanced (掌舵人
      // 2026-12-23): functions every tier, our world data
      // only with data_interface; middle brings its own.
      // Read-only face, price=null.
      sell_function_data_secret: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        if (session.role === "admin") return planSellFunctionDataSecret({ admin: true });
        const v = await membershipCanUseMany(env, session, ["data_interface"]);
        return planSellFunctionDataSecret({
          entitlements: { data_interface: v["data_interface"]?.allowed === true },
        });
      },

      // Group-count quota (掌舵人 2026-12-23): medium 1 group,
      // advanced 10 groups shown generously. Tier from
      // entitlements, read-only, price=null.
      group_quota: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const { config, source } = await resolveTierConfig(env.DB);
        if (!config) return { ok: false, reason: "tier_config_invalid", price: null, purchasable: false };
        if (session.role === "admin") return planGroupQuota({ admin: true, config, config_source: source === "stored" ? "stored" : "default" });
        const v = await membershipCanUseMany(env, session, ["iot_connect", "data_interface"]);
        return planGroupQuota({
          iot_connect: v["iot_connect"]?.allowed === true,
          data_interface: v["data_interface"]?.allowed === true,
          config,
          config_source: source === "stored" ? "stored" : "default",
        });
      },

      // Competitive adjustable price (掌舵人 2026-12-23):
      // launch vs big-factory reference, raise only after
      // users rooted + scale, approval-gated. Read-only,
      // price=null.
      // Package complete-alignment acceptance (掌舵人
      // 2026-12-23): cross-checks all package faces.
      // Read-only, price=null.
      package_alignment: async (...args: unknown[]) => {
        ctxOf(args);
        return planPackageAlignment();
      },

      // Package 8 details (CMD053, 2026-12-23): quota/security/
      // devices/abuse/upgrade/trial/split/junshi. Read-only.
      package_details: async (...args: unknown[]) => {
        ctxOf(args);
        return planPackageDetails();
      },

      // Annual term (掌舵人 2026-12-23: 年份先收未来钱, 套餐
      // 时效): pay 10 use 12 prepaid upfront, price locked in
      // term, renewal stacks. Read-only, price=null.
      // Package revenue audit (搞好后不怕没钱发展了): cash =
      // recognised + deferred + refunded, addon separate.
      // Read-only, price=null.
      package_revenue_audit: async (...args: unknown[]) => {
        ctxOf(args);
        return planPackageRevenueAudit();
      },

      // Income allocation acceptance: recognised-only allocatable,
      // platform 60-70% of agent channel, survival-first buckets,
      // cash-out zero. Read-only, price=null.
      income_allocation_acceptance: async (...args: unknown[]) => {
        ctxOf(args);
        return planIncomeAllocationAcceptance();
      },
      revenue_allocation_total: async (...args: unknown[]) => {
        ctxOf(args);
        return planRevenueAllocationTotal();
      },
      revenue_total_acceptance: async (...args: unknown[]) => {
        ctxOf(args);
        return planRevenueTotalAcceptance();
      },
      // Revenue true close: allocation derived from ledger totals,
      // six faces same book. Read-only, price=null.
      revenue_true_close: async (...args: unknown[]) => {
        ctxOf(args);
        return planRevenueTrueClose();
      },
      // Revenue same ledger monthly: one book simulated 12
      // months, refund = unearned deferred. Read-only, price=null.
      revenue_same_ledger: async (...args: unknown[]) => {
        ctxOf(args);
        return planRevenueSameLedger();
      },
      // Revenue renewal ledger monthly: same book 24 months
      // two cycles, renewal cash only from renewers at locked
      // price, churn stops recognising. Read-only, price=null.
      revenue_renewal_ledger: async (...args: unknown[]) => {
        ctxOf(args);
        return planRevenueRenewalLedger();
      },
      revenue_ledger_acceptance: async (...args: unknown[]) => {
        ctxOf(args);
        return planRevenueLedgerAcceptance();
      },

      // Revenue final acceptance (收入验收收尾): ledger + fuel
      // allocation closing verdict. Read-only, price=null.
      revenue_final_acceptance: async (...args: unknown[]) => {
        ctxOf(args);
        return planRevenueFinalAcceptance();
      },

      // Package copy acceptance (套餐文案验收, 2026-12-23):
      // card checklist wording truth vs tier rules, drift
      // fails loudly. Read-only, price=null.
      package_copy_acceptance: async (...args: unknown[]) => {
        ctxOf(args);
        return planPackageCopyAcceptance();
      },

      // Package total acceptance (套餐总验收, 2026-12-23):
      // one verdict over final/record/copy/revenue faces,
      // drift fails loudly. Read-only, price=null.
      package_total_acceptance: async (...args: unknown[]) => {
        ctxOf(args);
        return planPackageTotalAcceptance();
      },

      // Package close (套餐收尾总核, 2026-12-23): total + term +
      // revenue-final + allocation + copy audits one verdict.
      // Read-only, price=null, not deployed.
      package_close: async (...args: unknown[]) => {
        ctxOf(args);
        return planPackageClose();
      },

      annual_term: async (...args: unknown[]) => {
        ctxOf(args);
        return planAnnualTerm();
      },

      // Revenue fuel audit (营业只是开始我们是永久的, 生存第一):
      // recognised revenue allocated survival-first, cash-out
      // zero. Read-only, price=null.
      revenue_fuel: async (...args: unknown[]) => {
        ctxOf(args);
        return planRevenueFuel();
      },

      // Billing period ladder (掌舵人 2026-12-23: 月付/三个月付/
      // 半年付/年付, 周期越长越划算): candidate discount steps,
      // annual pay10use12 anchor. Read-only, price=null.
      billing_period_ladder: async (...args: unknown[]) => {
        ctxOf(args);
        return planBillingPeriodLadder();
      },

      // Renewal price lock vs raise (升价不伤老用户): mid-term
      // never raise, continuous renewal locks old price 2
      // cycles, then capped step, 30d notice. Read-only, price=null.
      renewal_price_lock: async (...args: unknown[]) => {
        ctxOf(args);
        return planRenewalPriceLock();
      },

      // Prepaid future-money cashflow (掌舵人 2026-12-23: 年份
      // 先收未来钱): cash upfront in relative units, deferred
      // monthly recognition, refund liability = unearned.
      // Read-only, price=null.
      prepaid_cashflow: async (...args: unknown[]) => {
        ctxOf(args);
        return planPrepaidCashflow();
      },

      // Cashflow survival line (生存第一, 2026-12-19/23):
      // deferred liability fully reserved, spendable runway
      // + coverage judge survival. Read-only, price=null.
      cashflow_survival: async (...args: unknown[]) => {
        ctxOf(args);
        return planCashflowSurvival();
      },

      // Survival-first cashflow audit (生存第一核查): prepaid
      // ledger -> survival judgement invariants. Read-only,
      // price=null.
      survival_cashflow_audit: async (...args: unknown[]) => {
        ctxOf(args);
        return planSurvivalCashflowAudit();
      },

      // Expiry renewal reminder (套餐时效, 掌舵人 2026-12-23):
      // monthly 30d / annual pay10-use12 / trial 7d, reminders
      // 30/7/3/1/0d in-app, expired readonly-export no delete,
      // no auto-charge. Read-only, price=null.
      expiry_renewal: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const rest = args.slice(0, -1);
        const expires_at = typeof rest[0] === "number" ? rest[0] : null;
        const now = typeof rest[1] === "number" ? rest[1] : undefined;
        if (session.role === "admin") return planExpiryRenewal({ admin: true, now });
        const v = await membershipCanUseMany(env, session, ["iot_connect", "data_interface"]);
        return planExpiryRenewal({
          iot_connect: v["iot_connect"]?.allowed === true,
          data_interface: v["data_interface"]?.allowed === true,
          expires_at, now,
        });
      },

      // Term complete acceptance (套餐时效完整验收,
      // 2026-12-23): cross-checks all term faces.
      // Read-only, price=null.
      term_acceptance: async (...args: unknown[]) => {
        ctxOf(args);
        return planTermAcceptance();
      },

      // Package FINAL acceptance 定版总验收 (2026-12-23):
      // one verdict over every 定版 face. Read-only, price=null.
      package_final_acceptance: async (...args: unknown[]) => {
        ctxOf(args);
        return planPackageFinalAcceptance();
      },

      // Old-user price-lock copy (老用户锁价文案, 2026-12-23):
      // plain generous wording from lock constants, cost never
      // exposed. Read-only, price=null.
      // Package record 套餐定版记录 (2026-12-23): dated
      // ruling ledger, settled vs reserved pending.
      // Read-only, price=null.
      package_record: async (...args: unknown[]) => {
        ctxOf(args);
        return planPackageRecord();
      },

      // Development progress 开发进展记录 (2026-12-23):
      // stage order ledger, never claims deployed.
      // Read-only, price=null.
      development_progress: async (...args: unknown[]) => {
        ctxOf(args);
        return planDevelopmentProgress();
      },

      old_user_lock_copy: async (...args: unknown[]) => {
        ctxOf(args);
        return planOldUserLockCopy();
      },

      // First-come care copy audit (先来先照顾文案核查,
      // 2026-12-23): copy vs lock rule cross-check, drift
      // fails loudly. Read-only, price=null.
      first_come_care_copy_audit: async (...args: unknown[]) => {
        ctxOf(args);
        return planFirstComeCareCopyAudit();
      },

      // Panel deploy pre-check checklist (部署准备, 2026-12-23):
      // lists gates only, never deploys. Read-only, price=null.
      panel_deploy_checklist: async (...args: unknown[]) => {
        ctxOf(args);
        return planPanelDeployChecklist();
      },

      // Deploy order check (部署准备, 2026-12-23): sequence
      // skeleton->organs->ui/membership->deploy->income,
      // out-of-order claims throw. Read-only, price=null.
      deploy_order_check: async (...args: unknown[]) => {
        ctxOf(args);
        return planDeployOrderCheck();
      },
      // Deploy rollback check (部署准备, 2026-12-23): seven
      // rollback checks must be provable before deploy nod.
      // Read-only, never deploys/rolls back, price=null.
      deploy_rollback_check: async (...args: unknown[]) => {
        ctxOf(args);
        return planDeployRollbackCheck();
      },

      // Deploy probe check (部署探针核查, 2026-12-23): pinned
      // probe faces/expected statuses, read-only, no deploy.
      deploy_probe_check: async (...args: unknown[]) => {
        ctxOf(args);
        return planDeployProbeCheck();
      },

      // Static asset probe check (静态资源探活, 2026-12-23):
      // pure-client cockpit JS registry pinned for post-deploy
      // per-file probing, read-only, no deploy, price=null.
      static_asset_probe_check: async (...args: unknown[]) => {
        ctxOf(args);
        return planStaticAssetProbeCheck();
      },

      // Deploy acceptance check (部署验收核查, 2026-12-23):
      // aggregate order/checklist/rollback/probe verdict,
      // cross-face lies throw. Read-only, no deploy, price=null.
      deploy_acceptance_check: async (...args: unknown[]) => {
        ctxOf(args);
        return planDeployAcceptanceCheck();
      },

      // Generous decent copy audit (大方体面文案核查,
      // 2026-12-23): vanity/page/details wording cross-check,
      // drift fails loudly. Read-only, price=null.
      generous_decent_copy_audit: async (...args: unknown[]) => {
        ctxOf(args);
        return planGenerousDecentCopyAudit();
      },

      // Copy FINAL audit (文案核查收尾, 2026-12-23): closing
      // verdict over every membership copy face, drift fails
      // loudly. Read-only, price=null.
      copy_final_audit: async (...args: unknown[]) => {
        ctxOf(args);
        return planCopyFinalAudit();
      },

      price_adjustment: async (...args: unknown[]) => {
        ctxOf(args);
        return planPriceAdjustment();
      },

      // Rooting stickiness metrics (掌舵人 2026-12-23):
      // aggregate metrics only, never content; score feeds
      // the rooted signal, raise stays approval-gated.
      // Read-only, price=null.
      rooting_stickiness: async (...args: unknown[]) => {
        ctxOf(args);
        return planRootingStickiness();
      },

      // Big-factory price reference anchors (掌舵人 2026-12-23):
      // comparable-category candidate bands anchor competitive
      // launch pricing; unverified, never final. Read-only,
      // price=null.
      big_factory_price_reference: async (...args: unknown[]) => {
        ctxOf(args);
        return planBigFactoryPriceReference();
      },

      // Data-source tiers (掌舵人 2026-12-23): medium brings
      // its OWN sources (keys in user layer, bus data plane
      // untouched — relieves the bus); advanced also gets our
      // platform data over the bus. Read-only, price=null.
      data_source_tier: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        if (session.role === "admin") return planDataSourceTier({ admin: true });
        const v = await membershipCanUseMany(env, session, ["iot_connect", "data_interface"]);
        return planDataSourceTier({
          iot_connect: v["iot_connect"]?.allowed === true,
          data_interface: v["data_interface"]?.allowed === true,
        });
      },

      // Vanity prestige display (掌舵人 2026-12-23): generous
      // capacity/group numbers shown big, advanced 10GB luxury
      // prestige. Tier from entitlements, read-only, price=null.
      vanity_prestige: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const { config, source } = await resolveTierConfig(env.DB);
        if (!config) return { ok: false, reason: "tier_config_invalid", price: null, purchasable: false };
        if (session.role === "admin") return planVanityPrestige({ admin: true, config, config_source: source === "stored" ? "stored" : "default" });
        const v = await membershipCanUseMany(env, session, ["iot_connect", "data_interface"]);
        return planVanityPrestige({
          iot_connect: v["iot_connect"]?.allowed === true,
          data_interface: v["data_interface"]?.allowed === true,
          config,
          config_source: source === "stored" ? "stored" : "default",
        });
      },

      // Package page display (套餐页展示, 掌舵人 2026-12-23):
      // three tier cards from the master table, current-tier
      // highlight, disabled CTA. Read-only, price=null.
      package_page: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        // Cards follow the admin-persisted tier config (改数值
        // 不发版); corrupt row = config_valid false, no values.
        const { config } = await resolveTierConfig(env.DB);
        const cfg = config as TierConfig;
        // Prices from the admin flexible-pricing backend via
        // the quote single source; corrupt row = no fake price.
        const { config: pricing } = await resolveFlexiblePricing(env.DB);
        // Region derives from billing country (payment country,
        // anti-proxy). Supply is the user's stored billing-country
        // field (payment-verified outranks profile); the legacy
        // client args[0] is fallback only when no field exists.
        const billing_country = await resolveBillingCountry(env.DB, session.userId, args[0]);
        const trial = session.role === "admin" ? null : await latestTrial(session.userId);
        const trialInput = {
          trial_used: !!trial,
          // Stored expiry guard: a polluted epoch outside the
          // Date range (or NaN) made toISOString throw
          // RangeError and crash the whole package page.
          // Unverifiable reads null; trial core then reports
          // used, never active.
          trial_expires_at:
            typeof trial?.payload.expires_at === "number" &&
            Number.isFinite(trial.payload.expires_at) &&
            Math.abs(trial.payload.expires_at) <= 8.64e15
              ? new Date(trial.payload.expires_at).toISOString() : null,
          trial_prior_tier: typeof trial?.payload.prior_tier === "string"
            ? trial.payload.prior_tier : undefined,
        };
        if (session.role === "admin") return planPackagePage({ admin: true, config: cfg, pricing, billing_country, ...trialInput });
        const v = await membershipCanUseMany(env, session, [
          "iot_connect",
          "data_interface",
          "storage_expanded",
        ]);
        return planPackagePage({
          iot_connect: v["iot_connect"]?.allowed === true,
          data_interface: v["data_interface"]?.allowed === true,
          // Entry also has iot_connect; 1G expansion marks medium.
          storage_expanded: v["storage_expanded"]?.allowed === true,
          config: cfg,
          pricing,
          billing_country,
          ...trialInput,
        });
      },

      // Billing-country profile field (账单国家供给): own row only,
      // profile source; payment layer writes source=payment later and
      // profile can never overwrite it. Feeds package_page quotes.
      get_billing_country: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const row = await getBillingCountry(env.DB, session.userId);
        return {
          billing_country: row?.billing_country ?? null,
          source: row?.source ?? null,
          region_basis: "billing_country" as const,
          price: null, purchasable: false,
        };
      },
      set_billing_country: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const graceRefusal = await graceWriteRefusal(session);
        if (graceRefusal) return graceRefusal;
        const r = await setBillingCountry(env.DB, session.userId, args[0], "profile");
        return { ...r, region_basis: "billing_country" as const, price: null, purchasable: false };
      },

      // Advanced 7d trial application (高级档试用申请):
      // grants only the advanced switches the user does not
      // already hold, each expiring in 7 days — expiry
      // reclaim rides the entitlement expires_at gate, a
      // paid medium grant is never shadowed. One trial per
      // account ever: the trial ledger row blocks repeats
      // even after expiry. price=null, payment stays closed.
      trial_apply: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const graceRefusal = await graceWriteRefusal(session);
        if (graceRefusal) return { ...graceRefusal, state: "grace_readonly", trial_days: advancedTrialDays(), expires_at: null, sellable: 0 };
        const reject = (reason: string, message: string) => ({
          ok: false, reason, message, state: "used",
          trial_days: advancedTrialDays(), expires_at: null,
          price: null, purchasable: false, sellable: 0,
        });
        if (session.role === "admin")
          return { ...reject("already_advanced", "管理员已全功能，无需试用"), state: "already_advanced" };
        const prior = await latestTrial(session.userId);
        if (prior) return reject("trial_already_used", "已试用过，每账号限一次");
        const feats = ["iot_connect", "storage_expanded", "data_interface"] as const;
        const v = await membershipCanUseMany(env, session, [...feats]);
        const missing = feats.filter((f) => v[f]?.allowed !== true);
        if (missing.length === 0)
          return { ...reject("already_advanced", "已是高级档，无需试用"), state: "already_advanced" };
        const prior_tier = v["iot_connect"]?.allowed === true
          ? (v["storage_expanded"]?.allowed === true ? "medium" : "entry")
          : "free";
        const days = advancedTrialDays();
        const expires_at = Date.now() + days * 86400000;
        for (const feature of missing) {
          await writeEvent(session.userId, session.userId, "", "membership_entitlement_set", {
            feature, action: "grant", source: "advanced_trial", expires_at,
          });
        }
        await writeEvent(session.userId, session.userId, "", "membership_trial_grant", {
          tier: "advanced", trial_days: days, prior_tier,
          granted_features: [...missing], expires_at,
        });
        const plan = planAdvancedTrial({
          current_tier: "advanced", trial_used: true, prior_tier,
          trial_expires_at: new Date(expires_at).toISOString(),
        });
        return {
          ok: true, state: plan.state, trial_days: days,
          grant_tier: "advanced", prior_tier, reclaim_tier: prior_tier,
          granted_features: [...missing],
          expires_at: new Date(expires_at).toISOString(),
          message: `高级档试用已开通${days}天，到期自动回收`,
          price: null, purchasable: false, sellable: 0,
        };
      },

      // Registration auto-provision skeleton: free repo on signup,
      // paid entitlement auto-upgrades tier. Plan-only, no real
      // Artifacts creation (awaits helmsman nod + deployment).
      repo_provision: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const existing = typeof args[0] === "string" ? args[0] : undefined;
        let tier: "free" | "expanded" | "data_expanded" | "admin" = "free";
        if (session.role === "admin") tier = "admin";
        else {
          const v = await membershipCanUseMany(env, session, ["storage_expanded", "data_sale"]);
          if (v["storage_expanded"]?.allowed === true)
            tier = v["data_sale"]?.allowed === true ? "data_expanded" : "expanded";
        }
        const quotas = await storageTierQuotas(env.DB);
        if (!quotas) return { ok: false, reason: "tier_config_invalid", quota_bytes: null, price: null };
        return planRepoProvision({
          userId: session.userId, tier, existingRepo: existing,
          freeQuotaBytes: quotas.free,
          expandedQuotaBytes: quotas.expanded,
          dataQuotaBytes: quotas.data,
        });
      },

      // Deletion lifecycle face (掌舵人 2026-12-23, LIUDI073):
      // refund/expiry downgrades readonly+export, active account
      // deletion retains 30 days recoverable then eligible with
      // audit. Plan-only: deletes nothing, session-scoped to self.
      deletion_lifecycle: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const rest = args.slice(0, -1);
        return {
          user_id: session.userId,
          ...planDeletionLifecycle({
            trigger: rest[0],
            requestedAt: rest[1],
            now: rest[2],
          }),
        };
      },

      // Cancel membership enforcement （取消会员执法）: revoke
      // every granted paid switch (same entitlement truth
      // can_use reads), quota falls back to free releasing the
      // paid expansion, and the deletion lifecycle's 30-day
      // retention makes it recoverable — nothing is deleted.
      // Self only; admin/free named rejects write nothing, so
      // a repeat cancel is already_free with no second audit.
      cancel_membership: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const verdicts = await membershipCanUseMany(env, session, [...MEMBERSHIP_ADVANCED_FEATURES]);
        const entitlements = Object.fromEntries(
          MEMBERSHIP_ADVANCED_FEATURES.map((f) => [f, verdicts[f]?.allowed === true]),
        );
        const { config, source } = await resolveTierConfig(db);
        if (!config || source === "invalid")
          return { ok: false, reason: "tier_config_invalid", data_deleted: false, price: null };
        const now = Date.now();
        const decision = decideMembershipCancel({
          role: session.role, entitlements, config, requestedAt: now, now,
        });
        if (!decision.ok) return { ...decision, sellable: 0 };
        const revoked = MEMBERSHIP_ADVANCED_FEATURES.filter((f) => entitlements[f]);
        for (const feature of revoked) {
          await writeEvent(session.userId, session.userId, "", "membership_entitlement_set", {
            feature, action: "revoke", expires_at: null, quota: null,
            source: "membership_cancel", price: null,
          });
        }
        const recoverableUntil = new Date(decision.recoverable_until ?? now).toISOString();
        const eventId = await writeEvent(session.userId, session.userId, "", "membership_cancelled", {
          tier_before: decision.tier_before, tier_after: "free",
          quota_before_bytes: decision.quota_before_bytes,
          quota_after_bytes: decision.quota_after_bytes,
          released_bytes: decision.released_bytes,
          revoked_features: revoked,
          retention_days: decision.retention_days,
          recoverable_until: recoverableUntil,
          data_deleted: false, price: null,
        });
        let accountRecorded = false;
        try {
          const rec = await recordMembershipCancel(db, {
            accountId: session.userId,
            at: new Date(now).toISOString(),
            recoverableUntil,
          });
          accountRecorded = rec.ok;
        } catch { accountRecorded = false; }
        return {
          ...decision, revoked_features: revoked, event_id: eventId,
          recoverable_until_iso: recoverableUntil,
          account_recorded: accountRecorded,
          message: "会员已取消，付费开关已回收，扩容空间已释放，30天内可恢复",
          sellable: 0, purchasable: false,
        };
      },


      // Moderation sanction + appeal （封号申诉执法）: ladder
      // warning -> rate_limited/advanced-off -> frozen
      // readonly (data retained) -> banned, every level an
      // admin_events trace, appealable, wrongful sanction
      // restorable by review overturn. Severe jumps to
      // freeze only. State derives from the same ledger.
      moderation_status: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const target = session.role === "admin" && str(args[0], 80) ? str(args[0], 80) : session.userId;
        const rows = await moderationRows(target);
        return { ok: true, user_id: target, ...deriveModerationState(rows), sellable: 0, purchasable: false };
      },
      moderation_sanction: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        if (session.role !== "admin") return { ok: false, reason: "admin_only", price: null };
        const target = str(args[0], 80);
        if (!target) return { ok: false, reason: "target_required", price: null };
        if (target === session.userId) return { ok: false, reason: "cannot_sanction_self", price: null };
        const rows = await moderationRows(target);
        const state = deriveModerationState(rows);
        const d = decideSanction({
          actorRole: session.role, currentLevel: state.level,
          requestedLevel: args[1], reason: args[2], severe: args[3] === true,
        });
        if (!d.ok) return { ...d, sellable: 0 };
        const eventId = await writeEvent(session.userId, target, "", "moderation_sanction", {
          level: d.level, level_before: d.level_before, level_key: d.level_key,
          sanction_reason: d.sanction_reason, severe: d.severe, price: null,
        });
        return { ...d, user_id: target, event_id: eventId, sellable: 0, purchasable: false };
      },
      moderation_appeal: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const rows = await moderationRows(session.userId);
        const state = deriveModerationState(rows);
        const d = decideAppeal({
          currentLevel: state.level, hasOpenAppeal: state.has_open_appeal, statement: args[0],
        });
        if (!d.ok) return { ...d, sellable: 0 };
        const eventId = await writeEvent(session.userId, session.userId, "", "moderation_appeal", {
          level: d.level, statement: d.statement, price: null,
        });
        return { ...d, event_id: eventId, sellable: 0, purchasable: false };
      },
      moderation_appeal_review: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const target = str(args[0], 80);
        if (!target) return { ok: false, reason: "target_required", price: null };
        const rows = await moderationRows(target);
        const state = deriveModerationState(rows);
        const d = decideAppealReview({
          actorRole: session.role, hasOpenAppeal: state.has_open_appeal,
          currentLevel: state.level, decision: args[1],
        });
        if (!d.ok) return { ...d, sellable: 0 };
        const eventId = await writeEvent(session.userId, target, "", "moderation_appeal_review", {
          decision: d.decision, level_before: d.level_before, level_after: d.level_after, price: null,
        });
        return { ...d, user_id: target, event_id: eventId, sellable: 0, purchasable: false };
      },

      // Own-data export (退款降档只读导出): session-scoped
      // only — a passed id is ignored, admin exports own too.
      // Orders + account ledger + entitlement history from the
      // same ledgers refund writes; data is kept, never
      // deleted here. Read/export stay open in grace/refund
      // readonly. price=null.
      export_my_data: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        // SQL window + producer-shape rebuild: future/text-time
        // polluted order rows topped ORDER BY created_at DESC,
        // ate the LIMIT 100 window and hid true orders from the
        // export, and raw rows echoed unbounded ids/statuses.
        const nowMs = Date.now();
        const orders = ((await db.prepare(
          `SELECT id, user_id, sku, feature_key, status, created_at
             FROM membership_orders
            WHERE user_id = ?
              AND created_at > 0 AND created_at <= ?
            ORDER BY created_at DESC LIMIT 100`,
        ).bind(session.userId, nowMs + 60_000).all<PendingOrder>()).results ?? [])
          .map((r) => rebuildStoredOrder(r, nowMs))
          .filter((r): r is PendingOrder => r !== null && r.user_id === session.userId)
          .map((r) => ({
            id: r.id, sku: r.sku, feature_key: r.feature_key,
            status: r.status, created_at: r.created_at,
          }));
        let accountLedger: unknown[] = [];
        try {
          accountLedger = (await db.prepare(
            `SELECT seq, account_id, kind, at, tier, detail_zh, order_ref, expires_at
               FROM membership_account_record_events
              WHERE account_id = ? ORDER BY seq ASC LIMIT 5000`,
          ).bind(session.userId).all()).results ?? [];
        } catch { accountLedger = []; }
        const entitlementRows = ((await db.prepare(
          `SELECT event, payload, created_at FROM admin_events
            WHERE target_user_id = ? AND event = 'membership_entitlement_set'
              AND created_at > 0 AND created_at <= ?
            ORDER BY created_at DESC, rowid DESC LIMIT 200`,
        ).bind(session.userId, nowMs + 60_000).all<EventRow>()).results ?? [])
          .filter((r) => validStoredCreatedAt(r.created_at, nowMs));
        return {
          ok: true, user_id: session.userId, scope: "own_data_export",
          orders, account_ledger: accountLedger,
          entitlements: entitlementRows.map((r: EventRow) => ({
            ...parsePayload(r.payload), created_at: r.created_at,
          })),
          export_available: true, data_deleted: false,
          price: null, purchasable: false,
        };
      },

      // Cancel-restore enforcement （取消恢复执法）: the
      // 30-day recoverable promise cancel_membership makes,
      // actually enforced — read the newest cancel/restore
      // audit row; inside the window re-grant exactly the
      // switches cancel revoked (same entitlement truth
      // can_use reads), quota returns to the cancelled tier,
      // ledger records the upgrade. Already-restored (newest
      // row is the restore), expired window, no cancel and
      // admin are named rejects that write nothing.
      restore_membership: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        if (session.role === "admin")
          return { ok: false, reason: "admin_no_membership_to_restore", data_deleted: false, price: null, sellable: 0 };
        const now = Date.now();
        const { results } = await db
          .prepare(
            `SELECT id, actor_id, target_user_id, workspace_id, event, payload, created_at
               FROM admin_events
              WHERE target_user_id = ?
                AND event IN ('membership_cancelled', 'membership_restored')
                AND created_at > 0 AND created_at <= ?
              ORDER BY created_at DESC, rowid DESC
              LIMIT 5`,
          )
          .bind(session.userId, now + 60_000)
          .all<EventRow>();
        // Stored face: a polluted future row must not top the
        // newest-first read (a future restored row would block
        // restore forever, a future cancelled row impersonate
        // the newest cancel); payload parses bounded only.
        const latest = (results ?? []).find(
          (r) => validStoredCreatedAt(r.created_at, now)) ?? null;
        if (latest?.event === "membership_restored")
          return { ok: false, reason: "already_restored", data_deleted: false, price: null, sellable: 0 };
        const { config, source } = await resolveTierConfig(db);
        if (!config || source === "invalid")
          return { ok: false, reason: "tier_config_invalid", data_deleted: false, price: null, sellable: 0 };
        const decision = decideMembershipRestore({
          role: session.role,
          cancel: latest ? (parseStoredPayload(latest.payload) ?? {}) : null,
          allowedFeatures: MEMBERSHIP_ADVANCED_FEATURES,
          config, now,
        });
        if (!decision.ok) return { ...decision, sellable: 0 };
        for (const feature of decision.restored_features) {
          await writeEvent(session.userId, session.userId, "", "membership_entitlement_set", {
            feature, action: "grant", expires_at: null, quota: null,
            source: "membership_cancel_restore", price: null,
          });
        }
        const eventId = await writeEvent(session.userId, session.userId, "", "membership_restored", {
          tier_before: "free", tier_after: decision.tier_after,
          quota_before_bytes: decision.quota_before_bytes,
          quota_after_bytes: decision.quota_after_bytes,
          restored_bytes: decision.restored_bytes,
          restored_features: decision.restored_features,
          cancel_event_id: latest!.id,
          recoverable_until: new Date(decision.recoverable_until).toISOString(),
          data_deleted: false, price: null,
        });
        let accountRecorded = false;
        try {
          const rec = await recordMembershipRestore(db, {
            accountId: session.userId, tier: decision.tier_after,
            at: new Date(now).toISOString(), cancelEventId: latest!.id,
          });
          accountRecorded = rec.ok;
        } catch { accountRecorded = false; }
        return {
          ...decision, event_id: eventId,
          cancel_event_id: latest!.id,
          account_recorded: accountRecorded,
          message: "会员已恢复，付费开关已重开，扩容空间已回原档",
          sellable: 0, purchasable: false,
        };
      },

      // Late payment-callback gate (docs skeleton payment_event into
      // mother): admin/system face only, member callbacks refuse
      // admin_only without touching the order. A paid callback on a
      // pending order past the 30-minute TTL (expiry sweep not yet
      // run) never fulfils: the order closes expired on the spot
      // with a late_payment_event audit row and no entitlement is
      // granted; a repeat late callback rejects again with no
      // second audit. price=null means payment is not open, so a
      // fresh pending paid callback also refuses
      // ORDER_PAYMENT_NOT_OPEN and leaves the order pending — real
      // fulfilment stays behind pricing + 掌舵人点头 (reserved).
      payment_event: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        if (session.role !== "admin") {
          return { ok: false, reason: "admin_only", price: null };
        }
        const orderId = idStr(args[0], 128);
        const kind = str(args[1]);
        if (kind !== "paid" && kind !== "refunded") {
          return { ok: false, reason: "invalid_event", code: "ORDER_INVALID_EVENT", message: "支付事件不合法", price: null };
        }
        const order = orderId
          ? await db
              .prepare(`SELECT id, user_id, feature_key, sku, status, created_at FROM membership_orders WHERE id = ?`)
              .bind(orderId)
              .first<PendingOrder>()
          : null;
        if (!order) {
          return { ok: false, reason: "order_not_found", code: "ORDER_NOT_FOUND", message: "订单不存在", price: null };
        }
        const sku = order.sku || order.feature_key;
        const expiresAt = order.created_at + PENDING_ORDER_TTL_MS;
        if (kind === "refunded") {
          // Refund fulfilment skeleton: only a paid/fulfilled order can
          // refund. The conditional UPDATE wins races against a repeat
          // callback; entitlement revocation is the same insert-only
          // membership_entitlement_set truth can_use reads (action
          // revoke), plus a membership_order_refunded audit row.
          // Already-refunded is idempotent ok with no second audit;
          // pending/cancelled/expired never refund here (cancel/expire
          // faces own those). price=null: no money moves in the mother,
          // real provider refund stays behind pricing + 掌舵人点头.
          if (order.status === "refunded") {
            return { ok: true, duplicate: true, order_id: orderId, sku, status: "refunded", entitlement_revoked: false, price: null };
          }
          if (order.status !== "paid" && order.status !== "fulfilled") {
            return { ok: false, reason: "order_not_refundable", code: "ORDER_NOT_REFUNDABLE", message: "该订单不可退款", status: order.status, price: null };
          }
          const upd = await db
            .prepare(`UPDATE membership_orders SET status = 'refunded' WHERE id = ? AND status IN ('paid', 'fulfilled')`)
            .bind(orderId)
            .run();
          if ((upd as { meta?: { changes?: number } }).meta?.changes === 0) {
            return { ok: false, reason: "order_not_refundable", code: "ORDER_NOT_REFUNDABLE", message: "该订单不可退款", price: null };
          }
          // Full reclaim chain (退款回收执法): plan from the
          // reclaim core — tier refunds revoke every tier
          // switch + ledger downgrade to free readonly+export;
          // pack/merchant refunds revoke only their own
          // entitlement, never the tier. Another still-paid
          // covering order keeps the entitlement alive.
          const plan = planRefundReclaim({ sku, feature_key: order.feature_key });
          const others = (await db.prepare(
            `SELECT sku, feature_key, status FROM membership_orders
              WHERE user_id = ? AND id <> ? AND status IN ('paid', 'fulfilled')
              LIMIT 50`,
          ).bind(order.user_id, orderId).all<PendingOrder>()).results ?? [];
          const covered = refundCoveredByOtherOrder(plan, others);
          const revokedFeatures = covered ? [] : plan.revoke_features;
          for (const feature of revokedFeatures) {
            await writeEvent(session.userId, order.user_id, "", "membership_entitlement_set", {
              feature, action: "revoke", expires_at: null, quota: null,
              source: "refund", order_id: orderId, price: null,
            });
          }
          const downgraded = plan.downgrade_to_free && !covered;
          const eventId = await writeEvent(session.userId, order.user_id, "", "membership_order_refunded", {
            order_id: orderId, sku, kind: plan.kind,
            entitlement_revoked: revokedFeatures.length > 0,
            revoked_features: revokedFeatures,
            covered_by_other_order: covered,
            downgraded_to_free: downgraded,
            readonly_export: downgraded && plan.readonly_export,
            reclaim_unknown: plan.reclaim_unknown,
            data_deleted: false, price: null,
          });
          if (downgraded) {
            await recordRefundDowngrade(db, {
              accountId: order.user_id, orderRef: orderId,
              at: new Date().toISOString(),
            });
          }
          return {
            ok: true, duplicate: false, order_id: orderId, sku,
            status: "refunded", kind: plan.kind,
            entitlement_revoked: revokedFeatures.length > 0,
            revoked_features: revokedFeatures,
            covered_by_other_order: covered,
            downgraded_to_free: downgraded,
            readonly: downgraded && plan.readonly_export,
            export_available: true,
            reclaim_unknown: plan.reclaim_unknown,
            data_deleted: false,
            event_id: eventId, price: null,
          };
        }
        if (order.status === "expired") {
          return { ok: false, duplicate: true, reason: "order_expired", code: "ORDER_EXPIRED", message: "订单已过期，迟到支付不履约，请重新下单", order_id: orderId, sku, status: "expired", pending_expires_at: expiresAt, price: null };
        }
        if (order.status !== "pending") {
          return { ok: false, duplicate: order.status === "fulfilled", reason: `order_${order.status}`, code: "ORDER_NOT_PAYABLE", message: "该订单已生效或已结束，不可支付", status: order.status, price: null };
        }
        if (expiresAt <= Date.now()) {
          const upd = await db
            .prepare(`UPDATE membership_orders SET status = 'expired' WHERE id = ? AND status = 'pending'`)
            .bind(orderId)
            .run();
          if ((upd as { meta?: { changes?: number } }).meta?.changes !== 0) {
            await writeEvent(session.userId, order.user_id, "", "membership_order_expired", {
              order_id: orderId, sku, ttl_ms: PENDING_ORDER_TTL_MS,
              late_payment_event: true, price: null,
            });
          }
          return { ok: false, reason: "order_expired", code: "ORDER_EXPIRED", message: "订单已过期，迟到支付不履约，请重新下单", order_id: orderId, sku, status: "expired", pending_expires_at: expiresAt, price: null };
        }
        // Data-pack paid fulfilment (数据包权益授予): grant lands
        // only behind the price gate — pack price unset refuses
        // ORDER_PRICE_PENDING with no grant and the order stays
        // pending (不假履约; place_order sellable=0 means no real
        // order reaches here until payment opens). Priced pack:
        // conditional pending->fulfilled wins callback races,
        // grant extends a still-live expiry, audit row written,
        // repeat paid callback is duplicate via status above.
        const packKey = packKeyOfSku(sku);
        if (packKey) {
          const { config: pricing } = await resolveFlexiblePricing(env.DB);
          if (!pricing) {
            return { ok: false, reason: "pricing_config_invalid", code: "ORDER_CONFIG_INVALID", message: "定价配置无效，不履约", order_id: orderId, sku, status: "pending", price: null };
          }
          if (!Object.prototype.hasOwnProperty.call(pricing.data_pack_monthly_cents, packKey)) {
            return { ok: false, reason: "unknown_sku", code: "ORDER_UNKNOWN_SKU", message: "数据包不存在，不履约", order_id: orderId, sku, status: "pending", price: null };
          }
          const existing = await latestEntitlement(order.user_id, dataPackFeature(packKey));
          const plan = planDataPackGrant({
            sku,
            configuredMonthlyCents: pricing.data_pack_monthly_cents[packKey],
            termMonths: args[2] === undefined ? undefined : args[2],
            nowMs: Date.now(),
            existingExpiresAt: existing?.payload.action === "grant" ? existing.payload.expires_at : null,
          });
          if (!plan.ok) {
            const code = plan.reason === "price_pending_no_grant" ? "ORDER_PRICE_PENDING" : "ORDER_GRANT_INVALID";
            return { ok: false, reason: plan.reason, code, message: "价格待定，不授予数据包权益", order_id: orderId, sku, pack: packKey, status: "pending", grant: null, price: null };
          }
          const upd = await db
            .prepare(`UPDATE membership_orders SET status = 'fulfilled' WHERE id = ? AND status = 'pending'`)
            .bind(orderId)
            .run();
          if ((upd as { meta?: { changes?: number } }).meta?.changes === 0) {
            return { ok: false, duplicate: true, reason: "order_not_payable", code: "ORDER_NOT_PAYABLE", message: "该订单已生效或已结束，不可支付", order_id: orderId, sku, price: null };
          }
          const grantEventId = await writeEvent(session.userId, order.user_id, "", "membership_entitlement_set", {
            feature: plan.feature, action: "grant", expires_at: plan.expires_at,
            quota: null, source: "data_pack_paid", order_id: orderId,
            pack: packKey, term_months: plan.term_months,
            configured_monthly_cents: plan.configured_monthly_cents, price: null,
          });
          const eventId = await writeEvent(session.userId, order.user_id, "", "membership_order_fulfilled", {
            order_id: orderId, sku, pack: packKey, feature: plan.feature,
            expires_at: plan.expires_at, extends_existing: plan.extends_existing, price: null,
          });
          return {
            ok: true, duplicate: false, order_id: orderId, sku, pack: packKey,
            status: "fulfilled", grant: { feature: plan.feature, expires_at: plan.expires_at, term_months: plan.term_months, extends_existing: plan.extends_existing },
            grant_event_id: grantEventId, event_id: eventId, sellable: 0, price: null,
          };
        }
        // Merchant shop/ads paid fulfilment: same road as the
        // data-pack grant — addon price unset refuses with no
        // grant and the order stays pending (不假履约); priced
        // grants the switch entitlement (extends live expiry),
        // repeat paid is duplicate via status, refund revokes
        // via the ADVANCED-feature revoke above.
        const merchantFeature = merchantFeatureOfSku(sku);
        if (merchantFeature) {
          const { config: pricing } = await resolveFlexiblePricing(env.DB);
          if (!pricing) {
            return { ok: false, reason: "pricing_config_invalid", code: "ORDER_CONFIG_INVALID", message: "定价配置无效，不履约", order_id: orderId, sku, status: "pending", price: null };
          }
          const existing = await latestEntitlement(order.user_id, merchantFeature);
          const plan = planMerchantGrant({
            sku,
            configuredMonthlyCents: (pricing.addon_monthly_cents ?? {})[merchantFeature] ?? null,
            termMonths: args[2] === undefined ? undefined : args[2],
            nowMs: Date.now(),
            existingExpiresAt: existing?.payload.action === "grant" ? existing.payload.expires_at : null,
          });
          if (!plan.ok) {
            const code = plan.reason === "price_pending_no_grant" ? "ORDER_PRICE_PENDING" : "ORDER_GRANT_INVALID";
            return { ok: false, reason: plan.reason, code, message: "价格待定，不授予商家开关", order_id: orderId, sku, feature: merchantFeature, status: "pending", grant: null, price: null };
          }
          const upd = await db
            .prepare(`UPDATE membership_orders SET status = 'fulfilled' WHERE id = ? AND status = 'pending'`)
            .bind(orderId)
            .run();
          if ((upd as { meta?: { changes?: number } }).meta?.changes === 0) {
            return { ok: false, duplicate: true, reason: "order_not_payable", code: "ORDER_NOT_PAYABLE", message: "该订单已生效或已结束，不可支付", order_id: orderId, sku, price: null };
          }
          const grantEventId = await writeEvent(session.userId, order.user_id, "", "membership_entitlement_set", {
            feature: plan.feature, action: "grant", expires_at: plan.expires_at,
            quota: null, source: "merchant_paid", order_id: orderId,
            term_months: plan.term_months,
            configured_monthly_cents: plan.configured_monthly_cents, price: null,
          });
          const eventId = await writeEvent(session.userId, order.user_id, "", "membership_order_fulfilled", {
            order_id: orderId, sku, feature: plan.feature,
            expires_at: plan.expires_at, extends_existing: plan.extends_existing, price: null,
          });
          return {
            ok: true, duplicate: false, order_id: orderId, sku,
            status: "fulfilled", grant: { feature: plan.feature, expires_at: plan.expires_at, term_months: plan.term_months, extends_existing: plan.extends_existing },
            grant_event_id: grantEventId, event_id: eventId, sellable: 0, price: null,
          };
        }
        // Tier paid fulfilment + trial conversion (试用转付费
        // 执法): same price gate as packs — monthly_cents unset
        // refuses, no grant, order stays pending. Priced: one
        // superseding paid grant per feature (trial rows are
        // replaced once, paid-held features skipped, expiry
        // never shrinks below trial/live-paid), account ledger
        // records the paid tier move once per order, repeat
        // callback is duplicate via status. sellable=0.
        if (sku.startsWith("tier:")) {
          const tier = sku.slice(5);
          const { config } = await resolveTierConfig(env.DB);
          if (!config || !Object.hasOwn(TIER_FEATURES, tier)) {
            return { ok: false, reason: "tier_config_invalid", code: "ORDER_CONFIG_INVALID", message: "数值配置无效，不履约", order_id: orderId, sku, status: "pending", price: null };
          }
          const trialRow = await latestTrial(order.user_id);
          const existing: Record<string, any> = {};
          for (const f of TIER_FEATURES[tier]) {
            const e = await latestEntitlement(order.user_id, f);
            existing[f] = e ? e.payload : null;
          }
          const plan = planTrialConversion({
            tier,
            configuredMonthlyCents: config.tiers[tier as "entry" | "medium" | "advanced"].monthly_cents,
            termMonths: args[2] === undefined ? undefined : args[2],
            nowMs: Date.now(),
            trial: trialRow ? trialRow.payload : null,
            existing,
          });
          if (!plan.ok) {
            const code = plan.reason === "price_pending_no_grant" ? "ORDER_PRICE_PENDING" : "ORDER_GRANT_INVALID";
            return { ok: false, reason: plan.reason, code, message: "价格待定，不授予套餐权益", order_id: orderId, sku, tier, status: "pending", grant: null, price: null };
          }
          const upd = await db
            .prepare(`UPDATE membership_orders SET status = 'fulfilled' WHERE id = ? AND status = 'pending'`)
            .bind(orderId)
            .run();
          if ((upd as { meta?: { changes?: number } }).meta?.changes === 0) {
            return { ok: false, duplicate: true, reason: "order_not_payable", code: "ORDER_NOT_PAYABLE", message: "该订单已生效或已结束，不可支付", order_id: orderId, sku, price: null };
          }
          for (const g of plan.grants) {
            await writeEvent(session.userId, order.user_id, "", "membership_entitlement_set", {
              feature: g.feature, action: "grant", expires_at: plan.expires_at,
              quota: null, source: plan.converted_from_trial ? "trial_converted_paid" : "tier_paid",
              supersedes_trial: g.supersedes_trial, order_id: orderId, tier,
              term_months: plan.term_months,
              configured_monthly_cents: plan.configured_monthly_cents, price: null,
            });
          }
          if (plan.converted_from_trial) {
            await writeEvent(session.userId, order.user_id, "", "membership_trial_converted", {
              order_id: orderId, tier, trial_expires_at: plan.trial_expires_at,
              expires_at: plan.expires_at,
              superseded_features: plan.grants.filter((g) => g.supersedes_trial).map((g) => g.feature),
              price: null,
            });
          }
          await recordPaidTierGrant(db, {
            accountId: order.user_id, tier, orderRef: orderId,
            at: new Date().toISOString(),
            expiresAt: new Date(plan.expires_at).toISOString(),
          });
          const eventId = await writeEvent(session.userId, order.user_id, "", "membership_order_fulfilled", {
            order_id: orderId, sku, tier, expires_at: plan.expires_at,
            converted_from_trial: plan.converted_from_trial, price: null,
          });
          return {
            ok: true, duplicate: false, order_id: orderId, sku, tier,
            status: "fulfilled",
            grant: { features: plan.grants.map((g) => g.feature), skipped_paid_held: plan.skipped_paid_held, expires_at: plan.expires_at, term_months: plan.term_months, converted_from_trial: plan.converted_from_trial },
            event_id: eventId, sellable: 0, price: null,
          };
        }
        return { ok: false, reason: "payment_not_open", code: "ORDER_PAYMENT_NOT_OPEN", message: "价格待定，支付未开放，不履约", order_id: orderId, sku, status: "pending", pending_expires_at: expiresAt, price: null };
      },

      set_entitlement: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        if (session.role !== "admin") {
          return { ok: false, reason: "admin_only", price: null };
        }
        const targetUserId = str(args[0]) || session.userId;
        const feature = str(args[1]);
        const action = str(args[2]);
        const expiresAt =
          typeof args[3] === "number" && Number.isFinite(args[3])
            ? Math.floor(args[3])
            : null;
        const quota =
          typeof args[4] === "number" && Number.isFinite(args[4])
            ? Math.max(0, Math.floor(args[4]))
            : null;
        if (!ADVANCED.has(feature)) {
          return { ok: false, reason: "unknown_or_basic_feature", feature, price: null };
        }
        if (action !== "grant" && action !== "revoke") {
          return { ok: false, reason: "invalid_action", action, price: null };
        }
        if (expiresAt !== null && expiresAt <= Date.now()) {
          return { ok: false, reason: "expires_at_in_past", price: null };
        }
        const target = await db
          .prepare(`SELECT id, suspended FROM users WHERE id = ?`)
          .bind(targetUserId)
          .first<{ id: string; suspended: number }>();
        if (!target || target.suspended) {
          return { ok: false, reason: "target_unresolved", target_user_id: targetUserId, price: null };
        }
        const eventId = await writeEvent(
          session.userId,
          targetUserId,
          "",
          "membership_entitlement_set",
          { feature, action, expires_at: expiresAt, quota, price: null },
        );
        // Account ledger switch row: same grant repeated is a
        // duplicate record, never a second row. Pre-ledger
        // accounts open their chain first (register backfill).
        const ledgerAt = new Date().toISOString();
        await appendAccountRecordEvent(db, {
          accountId: targetUserId, kind: "register", at: ledgerAt,
          tier: "free", detailZh: "注册自动免费档",
        });
        await appendAccountRecordEvent(db, {
          accountId: targetUserId, kind: "switch", at: ledgerAt,
          detailZh: `${feature}:${action}:${expiresAt ?? "none"}`,
        });
        return {
          ok: true,
          event_id: eventId,
          target_user_id: targetUserId,
          feature,
          action,
          expires_at: expiresAt,
          quota,
          price: null,
          audit: "admin_events",
        };
      },

      set_data_permission: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const targetUserId = str(args[0]) || session.userId;
        const workspaceId = str(args[1]);
        const scopes = Array.isArray(args[2])
          ? [...new Set(args[2].filter((s): s is string => typeof s === "string"))]
          : [];
        const forbidden = scopes.filter((s) => FORBIDDEN.has(s));
        if (forbidden.length > 0) {
          const eventId = await writeEvent(
            session.userId,
            targetUserId,
            workspaceId,
            "membership_data_permission_denied",
            { scopes, forbidden, reason: "FORBIDDEN_SCOPE", price: null },
          );
          return {
            ok: false,
            reason: "FORBIDDEN_SCOPE",
            forbidden,
            event_id: eventId,
            price: null,
          };
        }
        const unknown = scopes.filter((s) => !SCOPES.has(s));
        if (scopes.length === 0 || unknown.length > 0) {
          return { ok: false, reason: "unknown_scope", unknown, price: null };
        }
        if (session.role !== "admin" && targetUserId !== session.userId) {
          return { ok: false, reason: "cannot_set_other_user", price: null };
        }
        if (workspaceId) {
          const member = await db
            .prepare(
              `SELECT user_id FROM memberships WHERE user_id = ? AND workspace_id = ?`,
            )
            .bind(targetUserId, workspaceId)
            .first<{ user_id: string }>();
          if (!member) {
            return { ok: false, reason: "workspace_not_member", workspace_id: workspaceId, price: null };
          }
        }
        const eventId = await writeEvent(
          session.userId,
          targetUserId,
          workspaceId,
          "membership_data_permission_set",
          { scopes: [...scopes].sort(), price: null },
        );
        return {
          ok: true,
          event_id: eventId,
          target_user_id: targetUserId,
          workspace_id: workspaceId,
          scopes: [...scopes].sort(),
          price: null,
          audit: "admin_events",
        };
      },

      // Admin audit face: switch / price / numeric changes in
      // one timeline from admin_events + the two config audit
      // chains; admin only. price=null.
      admin_audit: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        return planAdminAuditFace(db, session, clamp(args[0], 50, 200));
      },

      // Maintenance inspection face: sentinel events + stale
      // pending + corrupt configs, one health verdict; admin
      // only. price=null.
      maintenance_inspection: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        return planMaintenanceInspectionFace(db, session);
      },

      audit_log: async (...args: unknown[]) => {
        const { session } = ctxOf(args);
        const limit = clamp(args[0], 50, 200);
        // SQL window + producer-shape rebuild: future/text-time
        // membership_% rows topped ORDER BY created_at DESC, ate
        // the LIMIT window and hid true audit history, and raw
        // rows echoed unbounded ids/events.
        const nowMs = Date.now();
        const ceiling = nowMs + 60_000;
        const rows =
          session.role === "admin"
            ? (
                await db
                  .prepare(
                    `SELECT id, actor_id, target_user_id, workspace_id, event, payload, created_at
                       FROM admin_events
                      WHERE event LIKE 'membership_%'
                        AND created_at > 0 AND created_at <= ?
                      ORDER BY created_at DESC, rowid DESC
                      LIMIT ?`,
                  )
                  .bind(ceiling, limit)
                  .all<EventRow>()
              ).results
            : (
                await db
                  .prepare(
                    `SELECT id, actor_id, target_user_id, workspace_id, event, payload, created_at
                       FROM admin_events
                      WHERE event LIKE 'membership_%'
                        AND created_at > 0 AND created_at <= ?
                        AND (actor_id = ? OR target_user_id = ?)
                      ORDER BY created_at DESC, rowid DESC
                      LIMIT ?`,
                  )
                  .bind(ceiling, session.userId, session.userId, limit)
                  .all<EventRow>()
              ).results;
        return {
          events: (rows ?? [])
            .filter((r) =>
              validStoredCreatedAt(r.created_at, nowMs) &&
              /^membership_[a-z_]{1,64}$/.test(r.event) &&
              !!idStr(r.id, 128) && !!idStr(r.actor_id, 128) &&
              (r.target_user_id === "" || !!idStr(r.target_user_id, 128)) &&
              (r.workspace_id === "" || !!idStr(r.workspace_id, 128)))
            .map((r) => ({
            id: r.id,
            actor_id: r.actor_id,
            target_user_id: r.target_user_id,
            workspace_id: r.workspace_id,
            event: r.event,
            payload: parsePayload(r.payload),
            created_at: r.created_at,
          })),
          limit,
          scope: session.role === "admin" ? "admin_panel" : "session_user",
          price: null,
        };
      },
    },
  };
}
