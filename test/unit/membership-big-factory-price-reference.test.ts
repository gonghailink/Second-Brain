import { describe, expect, it } from "vitest";
import { planBigFactoryPriceReference, evaluateAgainstBigFactory, validateBigFactoryPriceReferencePlan } from "../../src/lib/big-factory-price-reference-core";
import { buildCockpitBackendsBatch10 } from "../../src/lib/cockpit-ui-backends-batch10";
import { UI_WHITELIST } from "../../src/lib/cockpit-ui-api-core";
import client from "../../public/js/membership-big-factory-price-reference.js";
import { readFileSync } from "node:fs";

const member = { userId: "usr-m", role: "member" as const, exp: 1_900_000_000 };
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;

describe("big-factory price reference anchors, competitive not final (price=null)", () => {
  it("reference categories anchor our bands, unverified prices never final", () => {
    const r = planBigFactoryPriceReference() as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.reference_is_final_price).toBe(false);
    expect(r.verification_required_before_pricing).toBe(true);
    expect(r.references.map((x: any) => x.category)).toEqual([
      "ai_subscription", "cloud_storage", "brain_notes", "team_chat",
    ]);
    for (const x of r.references) {
      expect(x.verification_status).toBe("needs_first_hand_check");
      expect(x.candidate_band_usd_monthly.low).toBeGreaterThan(0);
      expect(x.candidate_band_usd_monthly.high).toBeGreaterThan(x.candidate_band_usd_monthly.low);
    }
    // bands corrected 2026-12-24 vs recorded vendor prices:
    // AI 20-25 -> 17-20 (recorded 19.99-20), team chat
    // 7-13 -> 4-8.75 (recorded entry 4-8.75); stack 41-55.75.
    // Still needs_first_hand_check: records are second-hand.
    expect(r.references.map((x: any) => x.candidate_band_usd_monthly)).toEqual([
      { low: 17, high: 20 }, { low: 10, high: 12 },
      { low: 8.25, high: 15 }, { low: 4, high: 8.75 },
    ]);
    expect(r.comparable_stack_band_usd_monthly).toEqual({ low: 39.25, high: 55.75 });
    // our anchors sit against the comparable stack, generous capacity
    expect(r.our_anchor_band_usd_monthly).toEqual({ low: 20, high: 30, mid: 25 });
    expect(r.our_advanced_anchor_band_usd_monthly).toEqual({ low: 50, high: 60, mid: 55 });
    // Slack first-hand check registered 2026-12-24 (official
    // pricing page, crawled 2026-12-23T18:03Z): Pro 8.75/7.25,
    // Business+ 18/15, promo 4.38 excluded, closes band high
    // end. Teams first-hand check 2026-12-24 (official pages,
    // crawled 2026-12-23T18:06Z): Essentials 4.00 annual
    // (VAT excluded), Business Basic 7, Premium add-on 10;
    // monthly 4.80 second-hand excluded. Closes band low end
    // (annual); band mixes bases, so all categories stay
    // needs_first_hand_check, fully closed 0/4. AI first-hand
    // check 2026-12-24 (official pages, crawled
    // 2026-12-23T18:12Z): ChatGPT Plus 20/mo no annual, Claude
    // Pro 20/mo US annual amount undisclosed, Google AI Pro
    // 19.99/mo annual 199.99 (~16.67/mo). Closes AI band high
    // end 20; low end 17 stays second-hand, fully closed 0/4.
    // Cloud storage first-hand check 2026-12-24 (official
    // pages, crawled 2026-12-23T18:16Z): Apple iCloud+ 2TB
    // 9.99/mo monthly-only no annual, Dropbox Plus annual
    // equiv 9.99 restored from promo footnote (promo 7.99
    // excluded), Dropbox monthly 11.99 and Google AI Plus 2TB
    // 9.99/99.99 second-hand excluded. Closes cloud band low
    // end at 9.99; high end 12 second-hand, fully closed 0/4.
    // Notes first-hand check 2026-12-24 (official pages,
    // crawled 2026-12-23T18:17Z): Evernote Starter annual 99
    // (~8.25/mo), Advanced annual 249.99 (~20.83/mo), Personal
    // retired; Notion prices JS-unrendered, Plus 10/12 and
    // Evernote monthly 14.99 second-hand excluded. Closes
    // brain_notes annual low end 8.25, band low 10 -> 8.25,
    // stack low 41 -> 39.25, fully closed still 0/4.
    // Sixth-seventh-eighth checks 2026-12-24 (official pages
    // crawled 2026-12-23T20:09Z): Claude Pro annual 17/mo
    // ($200 up front, tax excluded) closes AI low 17 (Google
    // 16.67 below band low noted); Dropbox Plus monthly-billing
    // page 11.99 closes cloud high 12; Evernote official FAQ
    // Starter monthly 14.99 closes notes high 15. Bands and
    // price unchanged (price=null); mixed annual/monthly bases
    // keep fully closed 0/4.
    expect(r.first_hand_checks).toEqual([{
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
    }, {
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
    }, {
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
    }, {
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
    }, {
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
    }, {
      vendor: "Anthropic", category: "ai_subscription", plan: "Claude Pro",
      annual_usd_monthly: 17,
      annual_billed_upfront_usd: 200,
      monthly_usd: 20,
      tax_basis: "tax_excluded",
      google_annual_equiv_below_band_low_usd: 16.67,
      source: "official_page",
      checked_at: "2026-12-23T20:09:00Z",
      closes: "ai_band_low_end",
    }, {
      vendor: "Dropbox", category: "cloud_storage", plan: "Plus 2TB",
      monthly_usd: 11.99,
      annual_monthly_equiv_usd: 9.99,
      storage_tb: 2,
      source: "official_page_monthly_billing",
      checked_at: "2026-12-23T20:09:00Z",
      closes: "cloud_storage_band_high_end",
    }, {
      vendor: "Evernote", category: "brain_notes", plan: "Starter/Advanced",
      starter_monthly_usd: 14.99,
      starter_yearly_usd: 99,
      advanced_monthly_usd: 24.99,
      advanced_yearly_usd: 249.99,
      notion_prices_rendered_first_hand: false,
      source: "official_help_faq",
      checked_at: "2026-12-23T20:09:00Z",
      closes: "brain_notes_band_high_end",
    }, {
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
    }]);
    expect(r.basis_unification).toEqual({
      mixed_stack_band_usd_monthly: { low: 39.25, high: 55.75 },
      annual_entry_stack_usd_monthly: 38.91,
      annual_comparable_stack_usd_monthly: 44.24,
      monthly_stack_usd_monthly: 52.73,
      pricing_basis_verdict: "annual_basis_monthly_as_ceiling",
      fully_closed_blockers: [
        "teams_monthly_unrendered", "notion_web_tiles_unrendered",
        "chatgpt_no_annual_plan", "tax_basis_differs_by_vendor",
      ],
    });
    expect(r.first_hand_coverage).toEqual({
      checked_entries: 9, categories_total: 4, categories_fully_closed: 0,
    });
    expect(r.competitive_rule).toBe("at_or_below_comparable_stack_more_generous");
    expect(r.region_basis).toBe("billing_country");
  });

  it("candidate price judged vs comparable stack, garbage rejected", () => {
    const ok = evaluateAgainstBigFactory({ candidate_usd_monthly: 25 }) as any;
    expect(ok.competitive).toBe(true);
    expect(ok.price).toBeNull();
    const high = evaluateAgainstBigFactory({ candidate_usd_monthly: 999 }) as any;
    expect(high.competitive).toBe(false);
    expect(() => evaluateAgainstBigFactory({ candidate_usd_monthly: -1 })).toThrow();
    expect(() => evaluateAgainstBigFactory({ candidate_usd_monthly: "25" as never })).toThrow();
  });

  it("backend face whitelisted, price null", async () => {
    expect(UI_WHITELIST["membership-switch"]).toContain("big_factory_price_reference");
    const b = buildCockpitBackendsBatch10(fakeEnv())["membership-switch"]!;
    const r = (await b.big_factory_price_reference({ session: member })) as any;
    expect(r.ok).toBe(true);
    expect(r.price).toBeNull();
    expect(r.references).toHaveLength(4);
  });

  it("frontend validates fail-closed and renders reference anchors", () => {
    const r = planBigFactoryPriceReference() as any;
    const html = client.renderBigFactoryPriceReference(r);
    expect(html).toContain("大厂");
    expect(html).toContain("参考锚");
    expect(html).toContain("价格待定");
    for (const bad of [
      { ...r, price: 25 },
      { ...r, purchasable: true },
      { ...r, reference_is_final_price: true },
      { ...r, verification_required_before_pricing: false },
      { ...r, references: r.references.slice(0, 3) },
      { ...r, first_hand_checks: [] },
      { ...r, first_hand_checks: [{ ...r.first_hand_checks[0], monthly_usd_per_person: 4.38 }, r.first_hand_checks[1], r.first_hand_checks[2], r.first_hand_checks[3], r.first_hand_checks[4], r.first_hand_checks[5], r.first_hand_checks[6], r.first_hand_checks[7]] },
      { ...r, first_hand_checks: [r.first_hand_checks[0], { ...r.first_hand_checks[1], annual_usd_per_person_monthly: 4.8 }, r.first_hand_checks[2], r.first_hand_checks[3], r.first_hand_checks[4], r.first_hand_checks[5], r.first_hand_checks[6], r.first_hand_checks[7]] },
      { ...r, first_hand_checks: [r.first_hand_checks[0], r.first_hand_checks[1], { ...r.first_hand_checks[2], chatgpt_plus_monthly_usd: 25 }, r.first_hand_checks[3], r.first_hand_checks[4], r.first_hand_checks[5], r.first_hand_checks[6], r.first_hand_checks[7]] },
      { ...r, first_hand_checks: [r.first_hand_checks[0], r.first_hand_checks[1], r.first_hand_checks[2], { ...r.first_hand_checks[3], apple_icloud_plus_2tb_monthly_usd: 7.99 }, r.first_hand_checks[4]] },
      { ...r, first_hand_checks: [r.first_hand_checks[0], r.first_hand_checks[1], r.first_hand_checks[2], r.first_hand_checks[3], { ...r.first_hand_checks[4], evernote_starter_annual_monthly_equiv_usd: 14.99 }] },
      { ...r, first_hand_checks: r.first_hand_checks.slice(0, 7) },
      { ...r, first_hand_checks: [...r.first_hand_checks.slice(0, 5), { ...r.first_hand_checks[5], annual_usd_monthly: 16.67 }, r.first_hand_checks[6], r.first_hand_checks[7]] },
      { ...r, first_hand_checks: [...r.first_hand_checks.slice(0, 6), { ...r.first_hand_checks[6], monthly_usd: 7.99 }, r.first_hand_checks[7]] },
      { ...r, first_hand_checks: [...r.first_hand_checks.slice(0, 7), { ...r.first_hand_checks[7], starter_monthly_usd: 12 }] },
      { ...r, first_hand_checks: [...r.first_hand_checks.slice(0, 8), { ...r.first_hand_checks[8], plus_monthly_usd_app_channel: 12 }] },
      { ...r, basis_unification: { ...r.basis_unification, monthly_stack_usd_monthly: 55.75 } },
      { ...r, first_hand_coverage: { checked_entries: 9, categories_total: 4, categories_fully_closed: 1 } },
      null,
    ]) expect(() => client.validateBigFactoryPriceReference(bad)).toThrow("bad_big_factory_price_reference_response");
    const page = readFileSync("public/index.html", "utf8");
    expect(page).toContain('id="cockpit-membership-big-factory-price-reference"');
    expect(page).toContain('<script src="js/membership-big-factory-price-reference.js" defer></script>');
  });
});

describe("strict validation: price恒null拒写死/严类型", () => {
  const good = () => JSON.parse(JSON.stringify(planBigFactoryPriceReference()));
  it("baseline passes, any hardcoded/non-null price rejected", () => {
    expect(validateBigFactoryPriceReferencePlan(good())).toBeTruthy();
    for (const p of [25, 0, false, "", "null", undefined, NaN])
      expect(() => validateBigFactoryPriceReferencePlan({ ...good(), price: p })).toThrow("bad_big_factory_price_reference_plan");
    const missing = good(); delete missing.price;
    expect(() => validateBigFactoryPriceReferencePlan(missing)).toThrow();
    expect(() => validateBigFactoryPriceReferencePlan({ ...good(), price_usd: 25 })).toThrow();
    expect(() => validateBigFactoryPriceReferencePlan({ ...good(), extra: false })).toThrow();
  });
  it("strict types and flags, no coercion false-green", () => {
    for (const bad of [
      { ...good(), ok: 1 }, { ...good(), purchasable: 0 },
      { ...good(), reference_is_final_price: 0 },
      { ...good(), verification_required_before_pricing: 1 },
      { ...good(), ip_alone_sufficient: 0 },
      { ...good(), state: "priced" }, { ...good(), currency: "CNY" },
      null, [], "x", 42,
    ]) expect(() => validateBigFactoryPriceReferencePlan(bad)).toThrow();
  });
  it("bands/stack/anchors tamper rejected", () => {
    const a = good(); a.references[0].candidate_band_usd_monthly.low = "20";
    const b = good(); b.comparable_stack_band_usd_monthly.high += 1;
    const c = good(); c.our_anchor_band_usd_monthly.mid = 24;
    const d = good(); d.references.reverse();
    const e = good(); e.references[1].price = 10;
    for (const bad of [a, b, c, d, e])
      expect(() => validateBigFactoryPriceReferencePlan(bad)).toThrow();
  });
  it("evaluate rejects extra/smuggled price and bad types", () => {
    for (const bad of [
      { candidate_usd_monthly: 25, price: 25 },
      { candidate_usd_monthly: true }, { candidate_usd_monthly: NaN },
      { candidate_usd_monthly: Infinity }, { candidate_usd_monthly: 0 },
      {}, null, [],
    ]) expect(() => evaluateAgainstBigFactory(bad as never)).toThrow("bad_big_factory_candidate");
  });
});
