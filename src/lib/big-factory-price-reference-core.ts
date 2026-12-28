// Big-factory price reference anchors (掌舵人 2026-12-23: 每个
// 国家的消费水平不一样, 还要参考大厂的价格来定; 我们的价格要
// 有竞争力的; 价格根据发达国家水平和大厂价格设定有竞争力的
// 价格). Mechanism only: candidate reference bands by comparable
// category (AI subscription / cloud storage / brain notes / team
// chat) anchor our developed-country bands (medium 20-30,
// advanced 50-60) so launch pricing sits at or below the
// comparable stack while capacity feels more generous. Reference
// bands are NOT verified current prices and NOT our final price:
// every entry needs a first-hand check before pricing, price
// stays null, nothing purchasable until 掌舵人 opens payment.
import { DEVELOPED_ANCHOR_BAND_USD_MONTHLY, ADVANCED_ANCHOR_BAND_USD_MONTHLY } from "./price-anchor-core";

// Bands corrected 2026-12-24 against recorded vendor list
// prices (check dates 2026-12-01~21, second-hand records, NOT
// a first-hand official-page check): AI subscription recorded
// 19.99-20/mo (annual ~16.67-17), so 20-25 high end was
// baseless -> 17-20. Team chat entry recorded 4-8.75/person
// (Teams Essentials 4, Slack Pro 7.25-8.75), so 7-13 was
// biased high -> 4-8.75. Storage 9.99-11.99 and notes
// 10-14.99 records keep their bands. Comparable stack is now
// 41-55.75; advanced anchor 50-60 sits at/above stack top and
// must be carried by data/group increment, not stack parity.
// verification_status stays needs_first_hand_check until the
// official pricing pages are opened directly before pricing.
//
// First-hand check registered 2026-12-24: Slack official pricing
// page opened directly (crawled 2026-12-23T18:03Z): Pro
// $8.75/person/mo monthly, $7.25 annual; Business+ $18/$15.
// The 50%-off 3-month promo ($4.38) is excluded from the band.
// This closes the team_chat band HIGH end (8.75) first-hand.
// Recheck after promo ends.
//
// Second first-hand check 2026-12-24: Microsoft Teams official
// pages opened directly (crawled 2026-12-23T18:06Z): Teams
// Essentials $4.00/person/mo paid yearly (annual auto-renew,
// VAT excluded), Business Basic $7.00, Teams Premium add-on
// $10.00, all annual basis. This closes the team_chat band
// LOW end (4.00, annual) first-hand; annual comparable band
// is 4.00-7.25. Teams monthly price was NOT on the official
// pages (second-hand record 4.80 excluded, not first-hand),
// and the band mixes annual low with monthly high, so the
// category stays needs_first_hand_check and fully-closed
// categories remain 0/4 until a same-basis check closes it.
//
// Third first-hand check 2026-12-24: AI subscription official
// pages opened directly (crawled 2026-12-23T18:12Z): ChatGPT
// Plus $20/mo monthly, no annual billing (OpenAI Help);
// Claude Pro $20/mo US, annual discount exists but amount not
// disclosed on the official page (Anthropic support, updated
// 2026-12-18; AU GST-inclusive prices excluded, not US basis);
// Google AI Pro $19.99/mo, annual $199.99 (~$16.67/mo) with
// 5TB (one.google.com). This closes the ai_subscription band
// HIGH end (20) first-hand. Band low end 17 stays second-hand:
// Google annual equiv 16.67 is first-hand and below 17, but
// Claude annual amount is undisclosed, so the category stays
// needs_first_hand_check and fully-closed categories remain
// 0/4. Tax basis not yet unified (US tax mostly added).
//
// Fourth first-hand check 2026-12-24: cloud storage official
// pages opened directly (crawled 2026-12-23T18:16Z): Apple
// iCloud+ 2TB $9.99/mo US, monthly billing only, no annual
// plan (Apple support, published 2026-12-14; some states add
// tax); Dropbox Plus 2TB annual equiv $9.99/mo restored from
// the official promo footnote (displayed $7.99 = annual price
// / 15 incl. 3 free months, promo excluded from the band);
// Google AI Plus 2TB price did NOT render on the official
// page (JS), so its $9.99/mo / $99.99 annual stays second-hand
// excluded, as does Dropbox monthly $11.99 (not on the page).
// This closes the cloud_storage band LOW end first-hand at
// 9.99 (band low 10 within 0.01); high end 12 still rests on
// second-hand 11.99, so the category stays
// needs_first_hand_check and fully-closed categories remain
// 0/4. Recheck Dropbox plans page after the promo ends
// (Jan 1 per footnote).
//
// Fifth first-hand check 2026-12-24: brain-notes official
// pages opened directly (crawled 2026-12-23T18:17Z): Evernote
// compare-plans current tiers Starter/Advanced (Personal
// retired 2025-11, old Personal $14.99/$129.99 expired and
// excluded); official-page record Starter annual $99
// (~$8.25/mo), Advanced annual $249.99 (~$20.83/mo). Direct
// text fetch did not render prices (JS), and Notion pricing
// page likewise rendered no price numbers, so Notion Plus
// $10 annual / $12 monthly and Evernote Starter monthly
// $14.99 stay second-hand records, excluded from first-hand
// closure. This closes the brain_notes ANNUAL low end (8.25)
// first-hand; band low 10 -> 8.25 (annual entry is 8.25-10,
// monthly entry 12-14.99 second-hand), band mixes annual low
// with monthly high like team_chat, stack low 41 -> 39.25,
// category stays needs_first_hand_check, fully closed 0/4.
//
// Sixth-seventh-eighth first-hand checks 2026-12-24 (official
// pages opened directly, crawled 2026-12-23T20:09Z), closing
// the three remaining second-hand band ends without changing
// any band or price (price stays null):
// - AI band low 17: Anthropic official page shows Pro $17/mo
//   with annual subscription discount ($200 billed up front),
//   $20 billed monthly, tax excluded. Closes ai_band_low_end.
//   Google annual equiv 16.67 (third check) sits below the
//   band low, so the band is a rounded anchor, not a floor.
// - Cloud band high 12: Dropbox official individual page with
//   monthly billing shows Plus 2TB $11.99/mo (annual equiv
//   9.99 already first-hand in the fourth check). Closes
//   cloud_storage_band_high_end at 11.99 (band high 12).
// - Notes band high 15: Evernote official help FAQ (updated
//   2026-10-22) lists Starter monthly USD 14.99 / yearly
//   99.00, Advanced 24.99 / 249.99. Closes
//   brain_notes_band_high_end at 14.99 (band high 15); Notion
//   Plus prices still not rendered first-hand.
// All four categories now have both band ends first-hand, but
// every band mixes annual and monthly bases (and Notion /
// Teams-monthly remain unrendered), so verification_status
// stays needs_first_hand_check and fully-closed categories
// remain 0/4 until a same-basis check before pricing.
//
// Ninth first-hand check 2026-12-24 (official surfaces opened
// directly, crawled 2026-12-23T20:12Z): Notion official pricing
// page STILL renders no price tiles in text fetch (JS; page
// confirms USD, per-member charge, guests free, yearly saves
// up to 20%), so web Plus $10 annual / $12 monthly stays
// second-hand. The official App Store listing (provider
// Notion Labs) renders first-hand: Plus Monthly $11.99, Plus
// Yearly $119.99 (~$10.00/mo), Business $23.99 / $239.99 --
// corroborating the second-hand web figures within $0.01
// (app-channel .99 pricing). Closes notion_vendor_corroboration
// only; brain_notes band 8.25-15 unchanged.
//
// Basis-unification assessment 2026-12-24: every band mixes
// annual low with monthly high, so the mixed stack 39.25-55.75
// overstates spread. Same-basis stacks from first-hand ends:
// annual-entry 38.91 (Google 16.67 + Dropbox 9.99 + Evernote
// 8.25 + Teams 4.00), annual-comparable 44.24 (Claude 17 +
// Dropbox 9.99 + Notion ~10.00 + Slack 7.25), monthly 52.73
// (ChatGPT/Claude 20 + Dropbox 11.99 + Notion 11.99 + Slack
// 8.75). Verdict: judge launch pricing on the ANNUAL basis
// (matches our annual pay-10-use-12 term), monthly stack as
// ceiling only. Fully-closed stays 0/4: Teams monthly and
// Notion web tiles unrendered, ChatGPT has no annual plan,
// tax basis still differs by vendor.
export const BIG_FACTORY_FIRST_HAND_CHECKS = [
  {
    vendor: "Slack", category: "team_chat", plan: "Pro",
    monthly_usd_per_person: 8.75,
    annual_usd_per_person_monthly: 7.25,
    higher_plan: "Business+",
    higher_monthly_usd_per_person: 18,
    higher_annual_usd_per_person_monthly: 15,
    promo_excluded_usd_per_person_monthly: 4.38,
    source: "official_pricing_page",
    checked_at: "2026-12-23T18:03:00Z",
    closes: "team_chat_band_high_end",
  },
  {
    vendor: "Microsoft", category: "team_chat", plan: "Teams Essentials",
    annual_usd_per_person_monthly: 4,
    higher_plan: "Business Basic",
    higher_annual_usd_per_person_monthly: 7,
    premium_addon_annual_usd_per_person_monthly: 10,
    monthly_second_hand_excluded_usd_per_person: 4.8,
    tax_basis: "vat_excluded",
    source: "official_pricing_page",
    checked_at: "2026-12-23T18:06:00Z",
    closes: "team_chat_band_low_end",
  },
  {
    vendor: "OpenAI/Anthropic/Google", category: "ai_subscription",
    plan: "ChatGPT Plus / Claude Pro / Google AI Pro",
    chatgpt_plus_monthly_usd: 20,
    chatgpt_plus_annual_available: false,
    claude_pro_monthly_usd: 20,
    claude_pro_annual_amount_disclosed: false,
    google_ai_pro_monthly_usd: 19.99,
    google_ai_pro_annual_usd: 199.99,
    google_ai_pro_annual_monthly_equiv_usd: 16.67,
    source: "official_pages",
    checked_at: "2026-12-23T18:12:00Z",
    closes: "ai_band_high_end",
  },
  {
    vendor: "Apple/Dropbox/Google", category: "cloud_storage",
    plan: "iCloud+ 2TB / Dropbox Plus 2TB / Google AI Plus 2TB",
    apple_icloud_plus_2tb_monthly_usd: 9.99,
    apple_annual_available: false,
    dropbox_plus_annual_monthly_equiv_usd: 9.99,
    dropbox_promo_excluded_usd_monthly: 7.99,
    dropbox_monthly_second_hand_excluded_usd: 11.99,
    google_ai_plus_2tb_monthly_second_hand_excluded_usd: 9.99,
    google_ai_plus_2tb_annual_second_hand_excluded_usd: 99.99,
    source: "official_pages",
    checked_at: "2026-12-23T18:16:00Z",
    closes: "cloud_storage_band_low_end",
  },
  {
    vendor: "Evernote/Notion", category: "brain_notes",
    plan: "Evernote Starter/Advanced / Notion Plus",
    evernote_starter_annual_usd: 99,
    evernote_starter_annual_monthly_equiv_usd: 8.25,
    evernote_advanced_annual_usd: 249.99,
    evernote_advanced_annual_monthly_equiv_usd: 20.83,
    evernote_personal_plan_retired: true,
    evernote_starter_monthly_second_hand_excluded_usd: 14.99,
    notion_plus_annual_second_hand_excluded_usd_per_seat_monthly: 10,
    notion_plus_monthly_second_hand_excluded_usd_per_seat: 12,
    notion_prices_rendered_first_hand: false,
    source: "official_pages",
    checked_at: "2026-12-23T18:17:00Z",
    closes: "brain_notes_annual_low_end",
  },
  {
    vendor: "Anthropic", category: "ai_subscription", plan: "Claude Pro",
    annual_usd_monthly: 17,
    annual_billed_upfront_usd: 200,
    monthly_usd: 20,
    tax_basis: "tax_excluded",
    google_annual_equiv_below_band_low_usd: 16.67,
    source: "official_page",
    checked_at: "2026-12-23T20:09:00Z",
    closes: "ai_band_low_end",
  },
  {
    vendor: "Dropbox", category: "cloud_storage", plan: "Plus 2TB",
    monthly_usd: 11.99,
    annual_monthly_equiv_usd: 9.99,
    storage_tb: 2,
    source: "official_page_monthly_billing",
    checked_at: "2026-12-23T20:09:00Z",
    closes: "cloud_storage_band_high_end",
  },
  {
    vendor: "Evernote", category: "brain_notes", plan: "Starter/Advanced",
    starter_monthly_usd: 14.99,
    starter_yearly_usd: 99,
    advanced_monthly_usd: 24.99,
    advanced_yearly_usd: 249.99,
    notion_prices_rendered_first_hand: false,
    source: "official_help_faq",
    checked_at: "2026-12-23T20:09:00Z",
    closes: "brain_notes_band_high_end",
  },
  {
    vendor: "Notion", category: "brain_notes", plan: "Plus/Business",
    plus_monthly_usd_app_channel: 11.99,
    plus_yearly_usd_app_channel: 119.99,
    plus_yearly_monthly_equiv_usd: 10,
    business_monthly_usd_app_channel: 23.99,
    business_yearly_usd_app_channel: 239.99,
    web_pricing_tiles_rendered_first_hand: false,
    web_plus_annual_second_hand_excluded_usd_per_seat_monthly: 10,
    web_plus_monthly_second_hand_excluded_usd_per_seat: 12,
    per_member_charge: true,
    guests_free: true,
    source: "official_app_store_listing_and_pricing_page",
    checked_at: "2026-12-23T20:12:00Z",
    closes: "notion_vendor_corroboration",
  },
] as const;
export const BIG_FACTORY_BASIS_UNIFICATION = {
  mixed_stack_band_usd_monthly: { low: 39.25, high: 55.75 },
  annual_entry_stack_usd_monthly: 38.91,
  annual_comparable_stack_usd_monthly: 44.24,
  monthly_stack_usd_monthly: 52.73,
  pricing_basis_verdict: "annual_basis_monthly_as_ceiling",
  fully_closed_blockers: [
    "teams_monthly_unrendered", "notion_web_tiles_unrendered",
    "chatgpt_no_annual_plan", "tax_basis_differs_by_vendor",
  ],
} as const;
export const BIG_FACTORY_REFERENCE_CATEGORIES = [
  { category: "ai_subscription", label_zh: "大厂AI订阅", candidate_band_usd_monthly: { low: 17, high: 20 }, note_zh: "主流AI助手个人档参考锚, 实录19.99-20年付约17" },
  { category: "cloud_storage", label_zh: "大厂云储存", candidate_band_usd_monthly: { low: 10, high: 12 }, note_zh: "大容量云盘个人档参考锚, 我们1G/10G显大方" },
  { category: "brain_notes", label_zh: "大厂笔记大脑", candidate_band_usd_monthly: { low: 8.25, high: 15 }, note_zh: "笔记/知识库付费档参考锚" },
  { category: "team_chat", label_zh: "大厂团队群聊", candidate_band_usd_monthly: { low: 4, high: 8.75 }, note_zh: "团队协作群聊按人入门档参考锚, 实录4-8.75" },
] as const;

// Comparable stack a medium user would otherwise pay separately:
// AI subscription + storage + notes + chat. Our medium anchor
// must sit at or below it while feeling more generous.
export function comparableStackBand() {
  let low = 0, high = 0;
  for (const c of BIG_FACTORY_REFERENCE_CATEGORIES) {
    low += c.candidate_band_usd_monthly.low;
    high += c.candidate_band_usd_monthly.high;
  }
  return { low, high };
}

export function planBigFactoryPriceReference() {
  return validateBigFactoryPriceReferencePlan({
    ok: true as const,
    state: "price_pending" as const,
    currency: "USD" as const,
    references: BIG_FACTORY_REFERENCE_CATEGORIES.map((c) => ({
      category: c.category, label_zh: c.label_zh,
      candidate_band_usd_monthly: { ...c.candidate_band_usd_monthly },
      note_zh: c.note_zh,
      verification_status: "needs_first_hand_check" as const,
    })),
    first_hand_checks: BIG_FACTORY_FIRST_HAND_CHECKS.map((c) => ({ ...c })),
    first_hand_coverage: {
      checked_entries: BIG_FACTORY_FIRST_HAND_CHECKS.length,
      categories_total: BIG_FACTORY_REFERENCE_CATEGORIES.length,
      categories_fully_closed: 0,
    },
    comparable_stack_band_usd_monthly: comparableStackBand(),
    basis_unification: {
      ...BIG_FACTORY_BASIS_UNIFICATION,
      mixed_stack_band_usd_monthly: { ...BIG_FACTORY_BASIS_UNIFICATION.mixed_stack_band_usd_monthly },
      fully_closed_blockers: [...BIG_FACTORY_BASIS_UNIFICATION.fully_closed_blockers],
    },
    our_anchor_band_usd_monthly: { ...DEVELOPED_ANCHOR_BAND_USD_MONTHLY },
    our_advanced_anchor_band_usd_monthly: { ...ADVANCED_ANCHOR_BAND_USD_MONTHLY },
    competitive_rule: "at_or_below_comparable_stack_more_generous" as const,
    reference_is_final_price: false,
    verification_required_before_pricing: true,
    region_basis: "billing_country" as const,
    ip_alone_sufficient: false,
    price: null,
    sellable: 0 as const,
    purchasable: false,
  });
}

// Strict validation (fail-closed): price must stay exactly null
// (0 / false / "" / undefined / missing / any hardcoded number is
// rejected), exact key sets everywhere (no smuggled price fields),
// strict types (no string/bool coercion), bands finite and ordered,
// comparable stack must equal the sum of reference bands, anchors
// must equal the imported anchor constants.
const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const exactKeys = (v: Record<string, unknown>, keys: readonly string[]) =>
  Object.keys(v).length === keys.length && keys.every((k) => Object.hasOwn(v, k));
const isBand = (v: unknown): v is { low: number; high: number } =>
  isRecord(v) && exactKeys(v, ["low", "high"]) &&
  typeof v.low === "number" && Number.isFinite(v.low) && v.low > 0 &&
  typeof v.high === "number" && Number.isFinite(v.high) && v.high > v.low;
const isAnchor = (v: unknown, a: { low: number; high: number; mid: number }) =>
  isRecord(v) && exactKeys(v, ["low", "high", "mid"]) &&
  v.low === a.low && v.high === a.high && v.mid === a.mid;

export function validateBigFactoryPriceReferencePlan<T>(input: T): T {
  const bad = (): never => { throw new Error("bad_big_factory_price_reference_plan"); };
  if (!isRecord(input)) bad();
  const r = input as Record<string, unknown>;
  if (!exactKeys(r, ["ok", "state", "currency", "references",
    "first_hand_checks", "first_hand_coverage", "basis_unification",
    "comparable_stack_band_usd_monthly", "our_anchor_band_usd_monthly",
    "our_advanced_anchor_band_usd_monthly", "competitive_rule",
    "reference_is_final_price", "verification_required_before_pricing",
    "region_basis", "ip_alone_sufficient", "price", "sellable", "purchasable"])) bad();
  if (r.ok !== true || r.state !== "price_pending" || r.currency !== "USD") bad();
  if (r.price !== null || r.sellable !== 0 || r.purchasable !== false) bad();
  if (r.reference_is_final_price !== false ||
      r.verification_required_before_pricing !== true ||
      r.ip_alone_sufficient !== false) bad();
  if (r.competitive_rule !== "at_or_below_comparable_stack_more_generous" ||
      r.region_basis !== "billing_country") bad();
  if (!Array.isArray(r.references) ||
      r.references.length !== BIG_FACTORY_REFERENCE_CATEGORIES.length) bad();
  let low = 0, high = 0;
  (r.references as unknown[]).forEach((x, i) => {
    const want = BIG_FACTORY_REFERENCE_CATEGORIES[i]!;
    if (!isRecord(x) || !exactKeys(x, ["category", "label_zh",
      "candidate_band_usd_monthly", "note_zh", "verification_status"])) bad();
    const rec = x as Record<string, unknown>;
    if (rec.category !== want.category || rec.label_zh !== want.label_zh ||
        rec.note_zh !== want.note_zh ||
        rec.verification_status !== "needs_first_hand_check") bad();
    if (!isBand(rec.candidate_band_usd_monthly) ||
        rec.candidate_band_usd_monthly.low !== want.candidate_band_usd_monthly.low ||
        rec.candidate_band_usd_monthly.high !== want.candidate_band_usd_monthly.high) bad();
    low += (rec.candidate_band_usd_monthly as { low: number }).low;
    high += (rec.candidate_band_usd_monthly as { high: number }).high;
  });
  if (!isBand(r.comparable_stack_band_usd_monthly) ||
      r.comparable_stack_band_usd_monthly.low !== low ||
      r.comparable_stack_band_usd_monthly.high !== high) bad();
  // Origin increment fields validated strictly against constants.
  if (!Array.isArray(r.first_hand_checks) ||
      r.first_hand_checks.length !== BIG_FACTORY_FIRST_HAND_CHECKS.length) bad();
  (r.first_hand_checks as unknown[]).forEach((x, i) => {
    const want = BIG_FACTORY_FIRST_HAND_CHECKS[i]! as Record<string, unknown>;
    if (!isRecord(x) || !exactKeys(x, Object.keys(want))) bad();
    for (const k of Object.keys(want))
      if ((x as Record<string, unknown>)[k] !== want[k]) bad();
  });
  const cov = r.first_hand_coverage;
  if (!isRecord(cov) || !exactKeys(cov, ["checked_entries",
    "categories_total", "categories_fully_closed"]) ||
    cov.checked_entries !== BIG_FACTORY_FIRST_HAND_CHECKS.length ||
    cov.categories_total !== BIG_FACTORY_REFERENCE_CATEGORIES.length ||
    cov.categories_fully_closed !== 0) bad();
  const basis = r.basis_unification;
  const wantBasis = BIG_FACTORY_BASIS_UNIFICATION as unknown as Record<string, unknown>;
  if (!isRecord(basis) || !exactKeys(basis, Object.keys(wantBasis))) bad();
  for (const k of Object.keys(wantBasis)) {
    const got = (basis as Record<string, unknown>)[k], want = wantBasis[k];
    if (Array.isArray(want)) {
      if (!Array.isArray(got) || got.length !== want.length ||
        got.some((v, i) => v !== want[i])) bad();
    } else if (isRecord(want)) {
      if (!isRecord(got) || !exactKeys(got, Object.keys(want)) ||
        Object.keys(want).some((kk) => got[kk] !== want[kk])) bad();
    } else if (got !== want) bad();
  }
  if (!isAnchor(r.our_anchor_band_usd_monthly, DEVELOPED_ANCHOR_BAND_USD_MONTHLY) ||
      !isAnchor(r.our_advanced_anchor_band_usd_monthly, ADVANCED_ANCHOR_BAND_USD_MONTHLY)) bad();
  return input;
}

export function evaluateAgainstBigFactory(input: { candidate_usd_monthly: number }) {
  if (!isRecord(input) || !exactKeys(input, ["candidate_usd_monthly"]))
    throw new Error("bad_big_factory_candidate");
  const v = input.candidate_usd_monthly;
  if (typeof v !== "number" || !Number.isFinite(v) || v <= 0)
    throw new Error("bad_big_factory_candidate");
  const stack = comparableStackBand();
  return {
    ok: true as const,
    candidate_usd_monthly: v,
    comparable_stack_band_usd_monthly: stack,
    competitive: v <= stack.high,
    reason: v <= stack.high
      ? "at_or_below_comparable_stack"
      : "above_comparable_stack_not_competitive",
    verification_required_before_pricing: true,
    price: null,
    sellable: 0 as const,
    purchasable: false,
  };
}
