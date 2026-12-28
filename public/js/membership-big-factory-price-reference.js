// Big-factory price reference client: renders reference anchors
// with 价格待定. Bad payload (price not null / purchasable /
// reference claimed final / verification waived / category count
// wrong) throws fail-closed — reference bands are never shown as
// verified current prices or our final price.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function validateBigFactoryPriceReference(r) {
    if (!r || r.ok !== true || r.price !== null || r.sellable !== 0 || r.purchasable !== false)
      throw new Error("bad_big_factory_price_reference_response");
    if (r.reference_is_final_price !== false || r.verification_required_before_pricing !== true)
      throw new Error("bad_big_factory_price_reference_response");
    if (!Array.isArray(r.references) || r.references.length !== 4)
      throw new Error("bad_big_factory_price_reference_response");
    var want = ["ai_subscription", "cloud_storage", "brain_notes", "team_chat"];
    for (var i = 0; i < want.length; i++) {
      var x = r.references[i];
      if (!x || x.category !== want[i] || x.verification_status !== "needs_first_hand_check")
        throw new Error("bad_big_factory_price_reference_response");
      var b = x.candidate_band_usd_monthly;
      if (!b || !(b.low > 0) || !(b.high > b.low))
        throw new Error("bad_big_factory_price_reference_response");
    }
    var fh = r.first_hand_checks;
    if (!Array.isArray(fh) || fh.length !== 9 || !fh[0] || !fh[1] || !fh[2] || !fh[3] || !fh[4] || !fh[5] || !fh[6] || !fh[7] || !fh[8] ||
        fh[0].vendor !== "Slack" || fh[0].category !== "team_chat" ||
        fh[0].monthly_usd_per_person !== 8.75 ||
        fh[0].annual_usd_per_person_monthly !== 7.25 ||
        fh[0].source !== "official_pricing_page" ||
        fh[1].vendor !== "Microsoft" || fh[1].category !== "team_chat" ||
        fh[1].plan !== "Teams Essentials" ||
        fh[1].annual_usd_per_person_monthly !== 4 ||
        fh[1].source !== "official_pricing_page" ||
        fh[2].vendor !== "OpenAI/Anthropic/Google" || fh[2].category !== "ai_subscription" ||
        fh[2].chatgpt_plus_monthly_usd !== 20 ||
        fh[2].claude_pro_monthly_usd !== 20 ||
        fh[2].google_ai_pro_monthly_usd !== 19.99 ||
        fh[2].google_ai_pro_annual_usd !== 199.99 ||
        fh[2].source !== "official_pages" ||
        fh[2].closes !== "ai_band_high_end" ||
        fh[3].vendor !== "Apple/Dropbox/Google" || fh[3].category !== "cloud_storage" ||
        fh[3].apple_icloud_plus_2tb_monthly_usd !== 9.99 ||
        fh[3].dropbox_plus_annual_monthly_equiv_usd !== 9.99 ||
        fh[3].source !== "official_pages" ||
        fh[3].closes !== "cloud_storage_band_low_end" ||
        fh[4].vendor !== "Evernote/Notion" || fh[4].category !== "brain_notes" ||
        fh[4].evernote_starter_annual_usd !== 99 ||
        fh[4].evernote_starter_annual_monthly_equiv_usd !== 8.25 ||
        fh[4].evernote_advanced_annual_usd !== 249.99 ||
        fh[4].notion_prices_rendered_first_hand !== false ||
        fh[4].source !== "official_pages" ||
        fh[4].closes !== "brain_notes_annual_low_end" ||
        fh[5].vendor !== "Anthropic" || fh[5].category !== "ai_subscription" ||
        fh[5].annual_usd_monthly !== 17 ||
        fh[5].annual_billed_upfront_usd !== 200 ||
        fh[5].monthly_usd !== 20 ||
        fh[5].source !== "official_page" ||
        fh[5].closes !== "ai_band_low_end" ||
        fh[6].vendor !== "Dropbox" || fh[6].category !== "cloud_storage" ||
        fh[6].monthly_usd !== 11.99 ||
        fh[6].annual_monthly_equiv_usd !== 9.99 ||
        fh[6].source !== "official_page_monthly_billing" ||
        fh[6].closes !== "cloud_storage_band_high_end" ||
        fh[7].vendor !== "Evernote" || fh[7].category !== "brain_notes" ||
        fh[7].starter_monthly_usd !== 14.99 ||
        fh[7].starter_yearly_usd !== 99 ||
        fh[7].advanced_monthly_usd !== 24.99 ||
        fh[7].notion_prices_rendered_first_hand !== false ||
        fh[7].source !== "official_help_faq" ||
        fh[7].closes !== "brain_notes_band_high_end" ||
        fh[8].vendor !== "Notion" || fh[8].category !== "brain_notes" ||
        fh[8].plus_monthly_usd_app_channel !== 11.99 ||
        fh[8].plus_yearly_usd_app_channel !== 119.99 ||
        fh[8].web_pricing_tiles_rendered_first_hand !== false ||
        fh[8].source !== "official_app_store_listing_and_pricing_page" ||
        fh[8].closes !== "notion_vendor_corroboration" ||
        !r.basis_unification ||
        r.basis_unification.annual_entry_stack_usd_monthly !== 38.91 ||
        r.basis_unification.annual_comparable_stack_usd_monthly !== 44.24 ||
        r.basis_unification.monthly_stack_usd_monthly !== 52.73 ||
        r.basis_unification.pricing_basis_verdict !== "annual_basis_monthly_as_ceiling" ||
        !r.first_hand_coverage ||
        r.first_hand_coverage.checked_entries !== 9 ||
        r.first_hand_coverage.categories_total !== 4 ||
        r.first_hand_coverage.categories_fully_closed !== 0)
      throw new Error("bad_big_factory_price_reference_response");
    return r;
  }
  function renderBigFactoryPriceReference(r) {
    validateBigFactoryPriceReference(r);
    var rows = r.references.map(function (x) {
      return '<div class="row"><span>' + esc(x.label_zh) + " · " + esc(x.note_zh) +
        '</span><span>参考锚 $' + esc(x.candidate_band_usd_monthly.low) + "–$" +
        esc(x.candidate_band_usd_monthly.high) + "</span></div>";
    }).join("");
    return '<div class="big-factory-price-reference"><h3>大厂价格参考锚</h3>' +
      "<p>参考大厂价格定竞争力价, 参考锚不是最终价, 定价前须一手核实; 我们的价格待定</p>" + rows + "</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "big_factory_price_reference", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderBigFactoryPriceReference(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "大厂价格参考锚暂不可用";
    }
  }
  var api = { validateBigFactoryPriceReference: validateBigFactoryPriceReference, renderBigFactoryPriceReference: renderBigFactoryPriceReference , mount: mount};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipBigFactoryPriceReference = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-big-factory-price-reference");
      if (el) mount(el, document.getElementById("cockpit-membership-big-factory-price-reference-msg"));
    });
  }
})();
