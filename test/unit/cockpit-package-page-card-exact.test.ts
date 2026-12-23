import { describe, expect, it } from "vitest";
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// Card/top exact shape: addons already pin exact keys, but
// tier cards and the page envelope only check named fields —
// ghost keys (sellable/free/discount on a card, cta.href,
// checklist extras, band/annual extras, envelope sellable
// overrides riding beside price=null) pass silently and could
// read as purchasable. Pin exact keys frontend fail-closed;
// numeric values stay admin-configurable, never pinned.
const TOP_KEYS = ["ok","state","state_zh","config_invalid_reason","config_invalid_reason_zh","summary_zh","current_tier","current_tier_zh","recommended_tier","recommended_tier_zh","recommended_tiers_above","recommended_tiers_above_zh","next_tier","next_tier_zh","tiers_above_current","tiers_above_current_zh","tiers_below_current","tiers_below_current_zh","cards","annual","billing_terms","billing_terms_zh","addons_heading_zh","addon_count","addons_summary_zh","addons","data_packs_heading_zh","data_pack_count","data_packs_summary_zh","data_packs","region_tier","region_tier_zh","region_basis","billing_country","region_needs_classification","pricing_config_version","pricing_valid","config_version","config_version_zh","config_valid","price","purchasable","sellable"];
const CARD_KEYS = ["tier","label_zh","audience_zh","audience_line_zh","capacity_label","storage_quota_bytes","iot_device_quota","group_quota","data_source_quota","data_mode","data_line_zh","quota_line_zh","candidate_anchor_band_usd_monthly","anchor_line_zh","anchor_is_final_price","configured_monthly_cents","configured_monthly_price_zh","checklist","checklist_line_zh","recommended","is_current","relation_zh","vs_current_line_zh","monthly_price_cents","term_prices","price_line_zh","cta","trial","order_sku","price","purchasable"];
describe("cockpit package page card exact shape", () => {
  it("envelope/cards carry exact keys, price=null sellable=0", () => {
    const p: any = planPackagePage();
    expect(Object.keys(p)).toEqual(TOP_KEYS);
    for (const c of p.cards) {
      expect(Object.keys(c)).toEqual(CARD_KEYS);
      expect(Object.keys(c.cta)).toEqual(["label_zh","disabled"]);
      for (const x of c.checklist)
        expect(Object.keys(x)).toEqual(["key","label_zh","included"]);
      if (c.candidate_anchor_band_usd_monthly)
        expect(Object.keys(c.candidate_anchor_band_usd_monthly)).toEqual(["low","high"]);
      expect(c.price).toBeNull();
      expect(c.purchasable).toBe(false);
    }
    expect(Object.keys(p.annual)).toEqual(["months_paid","months_used"]);
    expect(client.renderPackagePage(p)).toContain("套餐");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });
  it("ghost envelope/card/cta/checklist/band/annual keys fail closed", () => {
    for (const mutate of [
      (p: any) => { p.free_trial = true; },
      (p: any) => { p.cards[1].sellable = 1; },
      (p: any) => { p.cards[2].free = true; },
      (p: any) => { p.cards[3].discount = 0.5; },
      (p: any) => { p.cards[1].cta.href = "/buy"; },
      (p: any) => { p.cards[1].cta.enabled = true; },
      (p: any) => { p.cards[0].checklist[0].extra = true; },
      (p: any) => { p.cards[1].candidate_anchor_band_usd_monthly.currency = "USD"; },
      (p: any) => { p.annual.discount = 0.8; },
      (p: any) => { delete p.cards[0].recommended; },
      (p: any) => { delete p.addon_count; },
    ]) {
      const p: any = JSON.parse(JSON.stringify(planPackagePage()));
      mutate(p);
      expect(() => client.renderPackagePage(p)).toThrow();
    }
  });
  it("invalid config envelope/cards still exact, no numbers leak", () => {
    const p: any = planPackagePage({ config: null });
    expect(Object.keys(p)).toEqual(TOP_KEYS);
    for (const c of p.cards) expect(Object.keys(c)).toEqual(CARD_KEYS);
    expect(p.annual).toBeNull();
    expect(client.renderPackagePage(p)).toContain("数值配置无效");
    const q: any = JSON.parse(JSON.stringify(p));
    q.cards[0].sellable = 1;
    expect(() => client.renderPackagePage(q)).toThrow();
  });
});
