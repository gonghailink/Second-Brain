// Reference-align client: mounts the computer reference
// image chrome inside the single face — top-center title +
// search pill, cyan-left / purple-right constellation wings
// feeding the central glowing brain, left/right in-face
// glass panel anchors. Backend config only
// (cockpit_reference_align); tampered payloads rejected
// whole. No fake search results. price=null, not deployed.
(function () {
  "use strict";
  // CSS var first; named-colour fallback when the sheet is
  // absent (node tests / CSS failed) so fallbackCfg still
  // passes validAlign (distinct palettes, left != right)
  // and canvas stops stay valid. No hex literals in JS.
  var HOLO_FALLBACK = {
    "--holo-cyan": "cyan", "--holo-sky": "deepskyblue",
    "--holo-teal": "mediumturquoise", "--holo-indigo": "mediumslateblue",
    "--holo-gold": "gold", "--holo-purple": "violet",
    "--holo-pink": "hotpink", "--holo-fuchsia": "orchid",
    "--holo-emerald": "mediumseagreen", "--holo-white": "white",
    "--holo-yellow-pale": "lightyellow"
  };
  function rgba(rgb, a) { return "rgba(" + rgb.join(",") + "," + a + ")"; }
  function holoHex(rgb) { return "#" + rgb.map(function (n) { return ("0" + n.toString(16)).slice(-2); }).join(""); }
  function holoVar(name){
    try {
      var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      if (v) return v;
    } catch (e) { /* fall through to named fallback */ }
    return HOLO_FALLBACK[name] || "cyan";
  }
  function validAlign(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (r.layer_name !== "reference_align" || r.target_id !== "cockpit-control-room") return false;
    if (r.mode !== "single_face" || r.side_columns !== 0) return false;
    if (!r.screen || r.screen.one_face !== true || r.screen.solid_border !== false) return false;
    if (!r.title || r.title.anchor !== "top_center" || !r.title.text_en) return false;
    if (r.title.always_visible !== true || r.search.always_visible !== true) return false;
    // 标题露出执法：永不被盖+独立顶层z>=30+避导航偏移，
    // 篡改降层/贴顶整拒。
    if (r.title.never_covered !== true || r.search.never_covered !== true) return false;
    if (!(r.title.z_index >= 30) || !(r.search.z_index >= 30)) return false;
    if (!(r.title.top_offset_px >= 48)) return false;
    if (!r.search || r.search.pill !== true || r.search.fake_results !== false) return false;
    var pd = r.search.predictive_dropdown;
    if (!pd || pd.shows_on_focus !== true || pd.shows_on_typing !== true) return false;
    if (pd.instant_state !== true || pd.real_results_only !== true) return false;
    if (pd.keyboard_nav !== true || pd.close_on_escape !== true) return false;
    if (pd.close_on_outside !== true || pd.role !== "listbox") return false;
    if (!(pd.max_height_px >= 160) || !(pd.z_index >= 60)) return false;
    if (!pd.hint_en || !pd.searching_en) return false;
    // 搜索文案缩短执法：窄屏短文案<=18字+加宽>=88%，
    // 长文案塞手机/关不截断整拒。
    if (r.search.mobile_no_truncate !== true) return false;
    if (!r.search.placeholder_en || !r.search.placeholder_short_en) return false;
    if (r.viewport_width < 768) {
      if (r.search.placeholder_en.length > 18) return false;
      if (!(r.search.head_width_pct >= 88)) return false;
      if (!(r.search.placeholder_max_chars <= 18)) return false;
    }
    // Capsule hologram texture enforcement: gradient
    // title/border, layered glass, focus glow, sheen —
    // flat solid pill or plain title rejects whole.
    var ch = r.search.capsule_holo;
    if (!ch || ch.title_gradient !== true || ch.gradient_border !== true) return false;
    if (ch.glass_fill !== true || ch.inner_highlight !== true) return false;
    if (ch.scanlines !== true || ch.sheen_sweep !== true) return false;
    if (ch.reduced_motion_static !== true) return false;
    if (!ch.border_from || !ch.border_via || !ch.border_to) return false;
    if (ch.border_from === ch.border_to) return false;
    if (!ch.title_from || !ch.title_to || ch.title_from === ch.title_to) return false;
    if (!(ch.title_glow_layers >= 2)) return false;
    if (!(ch.fill_top_alpha > 0 && ch.fill_top_alpha <= 0.3)) return false;
    if (!(ch.fill_bottom_alpha >= 0.3 && ch.fill_bottom_alpha <= 0.8)) return false;
    if (!(ch.scanline_alpha > 0 && ch.scanline_alpha <= 0.12)) return false;
    if (!(ch.backdrop_blur_px >= 8) || !(ch.saturate_pct >= 120)) return false;
    if (!(ch.outer_glow_px >= 8)) return false;
    if (!(ch.focus_glow_px > ch.outer_glow_px)) return false;
    if (!(ch.sheen_period_s >= 4 && ch.sheen_period_s <= 12)) return false;
    if (!r.center_brain || r.center_brain.earth !== false) return false;
    // Graph wings deleted (2026-12-24 02:57): any config
    // restoring wing nodes/edges/pulses/fan rejects whole.
    if (!r.constellation || r.constellation.visible !== false) return false;
    if (r.constellation.edges_into_brain !== false) return false;
    if (!r.constellation.left || r.constellation.left.nodes !== 0) return false;
    if (!r.constellation.right || r.constellation.right.nodes !== 0) return false;
    if (r.constellation.edge_style !== "none") return false;
    if (r.constellation.pulses_into_brain !== false) return false;
    if (r.constellation.neighbor_edges !== 0) return false;
    var ws = r.constellation.wing_shape;
    if (!ws || ws.fan !== false || ws.root_at_brain_side !== false) return false;
    if (ws.landing_spread !== 0 || ws.outer_reach !== 0) return false;
    if (ws.vertical_fan !== 0 || ws.nodes_under_columns !== 0) return false;
    var wm = r.constellation.mount;
    if (!wm || wm.fallback_on_config_failure !== true) return false;
    if (wm.edges_visible_in_frame !== false) return false;
    var lp = r.constellation.left.palette, rp = r.constellation.right.palette;
    if (!Array.isArray(lp) || lp.length !== 0) return false;
    if (!Array.isArray(rp) || rp.length !== 0) return false;
    if (!Array.isArray(r.left_panels) || r.left_panels.length !== 2) return false;
    if (!Array.isArray(r.right_panels) || r.right_panels.length !== 2) return false;
    if (!r.background || r.background.monochrome !== false) return false;
    if (!Array.isArray(r.background.palette) || r.background.palette.length < 4) return false;
    if (!r.panel_style || r.panel_style.glass !== true || r.panel_style.solid_fill !== false) return false;
    if (!r.glass_panels || r.glass_panels.always_visible !== true ||
        r.glass_panels.real_data !== true || r.glass_panels.fake_data !== false) return false;
    // Glass columns always in frame: both sides, two
    // panels each, above glow layers, never hidden.
    // Glass Sidebar: four-corner panels deleted; one left
    // sidebar, collapsed icon rail, click expands. Any
    // config restoring corner columns rejects whole.
    if (r.glass_panels.layout !== "glass_sidebar") return false;
    if (r.glass_panels.corner_panels !== false) return false;
    if (r.glass_panels.columns_always_visible !== false) return false;
    if (!Array.isArray(r.glass_panels.column_sides) ||
        r.glass_panels.column_sides.join(",") !== "left") return false;
    if (r.glass_panels.panels_per_side !== 4) return false;
    var sb = r.glass_panels.sidebar;
    if (!sb || sb.side !== "left" || sb.default_state !== "collapsed") return false;
    if (!(sb.collapsed_width_px >= 56 && sb.collapsed_width_px <= 76)) return false;
    if (!(sb.expanded_width_px >= 240 && sb.expanded_width_px <= 340)) return false;
    if (sb.toggle_on_click !== true || sb.smooth_transition !== true) return false;
    if (!(sb.transition_ms >= 250 && sb.transition_ms <= 700)) return false;
    if (sb.search_in_sidebar !== true || sb.bottom_user !== true) return false;
    if (sb.icon_rail !== true) return false;
    if (!Array.isArray(sb.menu_groups) ||
        sb.menu_groups.join(",") !== "MAIN,WORKSPACE") return false;
    if (!(sb.margin_px >= 8) || !(sb.bottom_clearance_px >= 64)) return false;
    if (r.glass_panels.column_z_index !== 40) return false;
    if (r.glass_panels.column_display !== "flex" ||
        r.glass_panels.column_visibility !== "visible" ||
        r.glass_panels.column_opacity !== 1 ||
        r.glass_panels.hidden_behind_buttons !== false) return false;
    if (r.glass_panels.data_state_marking !== true || r.glass_panels.retry_once !== true) return false;
    // Glass never blocks the brain wings: translucent
    // tint + light blur only, wings readable through the
    // four panels — heavy fill/blur tamper rejects whole.
    if (r.glass_panels.wings_visible_through !== false) return false;
    if (r.glass_panels.wing_occlusion !== "none") return false;
    if (!(r.glass_panels.panel_bg_alpha >= 0.12 && r.glass_panels.panel_bg_alpha <= 0.3)) return false;
    if (!(r.glass_panels.panel_blur_px >= 0 && r.glass_panels.panel_blur_px <= 6)) return false;
    if (r.glass_panels.panel_text_shadow !== true) return false;
    // Column text contrast guard: backdrop must dim
    // (brightness <= .8) and text never faded — a
    // washed-out column config rejects whole.
    if (r.glass_panels.text_contrast_guard !== true) return false;
    if (!(r.glass_panels.panel_backdrop_brightness >= 0.5 &&
          r.glass_panels.panel_backdrop_brightness <= 0.8)) return false;
    if (r.glass_panels.text_opacity_floor !== 1) return false;
    if (!(r.glass_panels.header_min_px >= 11)) return false;
    if (r.glass_panels.number_format !== "grouped" || r.glass_panels.labels_en !== true) return false;
    if (r.left_panels.some(function (p) { return p.data_source !== "cockpit_left_column"; })) return false;
    if (r.right_panels.some(function (p) { return p.data_source !== "cockpit_right_market"; })) return false;
    return Array.isArray(r.external_assets) && r.external_assets.length === 0;
  }
  function mount(doc, cfg) {
    if (!validAlign(cfg)) return null;
    var room = doc.getElementById(cfg.target_id);
    if (!room || room.querySelector("[data-cockpit-reference-align]")) return null;
    if (getComputedStyle(room).position === "static") room.style.position = "relative";
    room.style.borderRadius = cfg.screen.corner_radius_px + "px";
    var wrap = doc.createElement("div");
    wrap.setAttribute("data-cockpit-reference-align", cfg.density);
    wrap.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:3";
    // Top-center title + search pill (reference chrome).
    var head = doc.createElement("div");
    head.setAttribute("data-cockpit-title-search", "top_center_always_visible");
    head.style.cssText = "position:absolute;top:" + cfg.title.top_offset_px + "px;left:50%;" +
      "transform:translateX(-50%);text-align:center;pointer-events:auto;" +
      "width:min(520px," + cfg.search.head_width_pct + "%);z-index:" + cfg.title.z_index;
    var ch = cfg.search.capsule_holo;
    var title = doc.createElement("div");
    title.setAttribute("data-cockpit-title", cfg.title.text_en);
    title.setAttribute("data-title-holo", "gradient_glow");
    title.textContent = cfg.title.text_en;
    // Gradient-lit title: pale -> cyan -> purple clipped
    // into the glyphs, layered drop-shadow glow (text-
    // shadow would paint over the clipped gradient).
    title.style.cssText = "font-size:20px;font-weight:600;letter-spacing:.14em;" +
      "background:linear-gradient(90deg," + ch.title_from + "," +
      ch.title_via + " 55%," + ch.title_to + ");" +
      "-webkit-background-clip:text;background-clip:text;color:transparent;" +
      "filter:drop-shadow(0 0 6px " + ch.title_via + ")" +
      " drop-shadow(0 0 16px " + ch.border_via + ")" +
      " drop-shadow(0 0 30px " + ch.title_to + ")";
    var pill = doc.createElement("div");
    pill.setAttribute("data-cockpit-search-pill", "search");
    pill.setAttribute("data-capsule-holo", "gradient_glass_sheen");
    // Layered glass capsule: gradient border via padding/
    // border-box backgrounds, top-lit glass fill, faint
    // scanlines, inner highlight + outer glow. Focus
    // intensifies the glow (listeners below).
    var pillGlow = "0 0 " + ch.outer_glow_px + "px " + "color-mix(in srgb," + ch.border_from + " 33%,transparent)," +
      "0 6px 24px " + rgba([0,0,0], .45) + ",inset 0 1px 0 " + rgba([255,255,255], .28) + "," +
      "inset 0 -10px 18px " + rgba([2,12,24], .35) + "";
    var pillFocusGlow = "0 0 " + ch.focus_glow_px + "px " + "color-mix(in srgb," + ch.border_from + " 53%,transparent)," +
      "0 0 " + ch.focus_glow_px + "px " + "color-mix(in srgb," + ch.border_to + " 33%,transparent)," +
      "0 6px 24px " + rgba([0,0,0], .45) + ",inset 0 1px 0 " + rgba([255,255,255], .4) + "," +
      "inset 0 -10px 18px " + rgba([2,12,24], .35) + "";
    pill.style.cssText = "position:relative;overflow:hidden;margin-top:10px;" +
      "display:flex;align-items:center;gap:8px;border:1px solid transparent;" +
      "border-radius:999px;padding:0 16px;min-height:44px;" +
      "background:repeating-linear-gradient(0deg," + rgba([255,255,255], ch.scanline_alpha) +
      " 0 1px,transparent 1px 3px) padding-box," +
      "linear-gradient(180deg," + rgba([56,189,248], ch.fill_top_alpha) + "," +
      "" + rgba([2,12,24], ch.fill_bottom_alpha) + ") padding-box," +
      "linear-gradient(90deg," + ch.border_from + "," + ch.border_via +
      " 55%," + ch.border_to + ") border-box;" +
      "backdrop-filter:blur(" + ch.backdrop_blur_px + "px) saturate(" +
      ch.saturate_pct + "%);-webkit-backdrop-filter:blur(" +
      ch.backdrop_blur_px + "px) saturate(" + ch.saturate_pct + "%);" +
      "box-shadow:" + pillGlow + ";transition:box-shadow .35s ease";
    // Sheen sweep: a skewed light band crossing the glass
    // on a slow period; static (parked off-capsule) when
    // motion is off / reduced motion.
    var sheen = doc.createElement("div");
    sheen.setAttribute("aria-hidden", "true");
    sheen.setAttribute("data-capsule-sheen", cfg.motion_enabled ? "sweep" : "static");
    sheen.style.cssText = "position:absolute;top:0;bottom:0;left:0;width:38%;" +
      "pointer-events:none;background:linear-gradient(100deg,transparent," +
      "" + rgba([255,255,255], .16) + " 45%," + rgba([255,255,255], .30) + " 50%," +
      "" + rgba([255,255,255], .16) + " 55%,transparent);" +
      "transform:translateX(-160%) skewX(-18deg)";
    pill.appendChild(sheen);
    if (cfg.motion_enabled && typeof sheen.animate === "function") {
      sheen.animate([
        { transform: "translateX(-160%) skewX(-18deg)" },
        { transform: "translateX(340%) skewX(-18deg)" },
      ], { duration: ch.sheen_period_s * 1000, iterations: Infinity,
        easing: "ease-in-out" });
    }
    var input = doc.createElement("input");
    input.type = "search"; input.placeholder = cfg.search.placeholder_en;
    input.setAttribute("aria-label", cfg.search.placeholder_en);
    input.style.cssText = "position:relative;z-index:1;flex:1;background:transparent;" +
      "border:0;outline:0;color:var(--holo-sky-pale);" +
      "font-size:13px;letter-spacing:.08em;min-height:44px";
    input.addEventListener("focus", function () {
      pill.setAttribute("data-capsule-focused", "true");
      pill.style.boxShadow = pillFocusGlow;
    });
    input.addEventListener("blur", function () {
      pill.removeAttribute("data-capsule-focused");
      pill.style.boxShadow = pillGlow;
    });
    var predictive = doc.createElement("div");
    predictive.setAttribute("data-predictive-dropdown", "closed");
    predictive.setAttribute("role", cfg.search.predictive_dropdown.role);
    predictive.setAttribute("aria-label", cfg.search.predictive_label_en);
    predictive.style.cssText = "display:none;position:relative;margin-top:6px;text-align:left;" +
      "border:1px solid transparent;border-radius:14px;" +
      "padding:10px 14px;color:var(--holo-sky-200);font-size:12px;" +
      "background:linear-gradient(180deg," + rgba([56,189,248], .10) + "," + rgba([2,12,24], .88) + ") padding-box," +
      "linear-gradient(90deg," + ch.border_from + "," + ch.border_via + " 55%," +
      ch.border_to + ") border-box;" +
      "backdrop-filter:blur(" + ch.backdrop_blur_px + "px) saturate(" + ch.saturate_pct + "%);" +
      "box-shadow:0 0 " + ch.outer_glow_px + "px color-mix(in srgb," +
      ch.border_via + " 33%,transparent),inset 0 1px 0 " + rgba([255,255,255], .22) + ";" +
      "max-height:" + cfg.search.predictive_dropdown.max_height_px + "px;overflow:auto;" +
      "visibility:visible;opacity:1;z-index:" + cfg.search.predictive_dropdown.z_index;
    predictive.textContent = cfg.search.predictive_label_en;
    // Real search: debounced call to cockpit_knowledge_search
    // (own knowledge entries, ranked title>tag>body). Results
    // render in the predictive box; click opens that entry
    // (same knowledge-star-open as touching its star). No
    // fake results: no-hit / failure are named honest states.
    var searchTimer = 0, searchSeq = 0;
    function showPredictive(state, text) {
      predictive.style.display = "block";
      predictive.setAttribute("data-predictive-dropdown", state);
      input.setAttribute("aria-expanded", "true");
      if (text !== undefined) {
        predictive.textContent = "";
        var h = doc.createElement("div");
        h.textContent = cfg.search.predictive_label_en;
        h.style.cssText = "opacity:.75;letter-spacing:.1em;margin-bottom:4px";
        var b = doc.createElement("div"); b.textContent = text;
        predictive.appendChild(h); predictive.appendChild(b);
      }
    }
    function hidePredictive() {
      predictive.style.display = "none";
      predictive.setAttribute("data-predictive-dropdown", "closed");
      input.setAttribute("aria-expanded", "false");
    }
    function renderSearch(res, q) {
      predictive.textContent = "";
      var head2 = doc.createElement("div");
      head2.textContent = cfg.search.predictive_label_en;
      head2.style.cssText = "opacity:.75;letter-spacing:.1em;margin-bottom:4px";
      predictive.appendChild(head2);
      if (!res || res.ok !== true) {
        var fail = doc.createElement("div");
        fail.textContent = "Search unavailable — try again";
        predictive.appendChild(fail);
        predictive.setAttribute("data-predictive-dropdown", "unavailable"); return;
      }
      if (!res.results || !res.results.length) {
        var none = doc.createElement("div");
        none.textContent = res.hint_en || "No knowledge matched";
        predictive.appendChild(none);
        predictive.setAttribute("data-predictive-dropdown", "no_hits"); return;
      }
      res.results.forEach(function (r) {
        var row = doc.createElement("button");
        row.type = "button"; row.setAttribute("role", "option");
        row.style.cssText = "display:block;width:100%;text-align:left;background:transparent;" +
          "border:0;border-top:1px solid " + rgba([103,232,249], .18) + ";color:var(--holo-sky-pale);cursor:pointer;" +
          "padding:8px 2px;min-height:44px;font-size:12px";
        var t = doc.createElement("div"); t.textContent = r.title;
        t.style.cssText = "font-size:13px;color:var(--holo-cyan-50)";
        var sn = doc.createElement("div"); sn.textContent = r.snippet || "";
        sn.style.cssText = "opacity:.75;margin-top:2px";
        row.appendChild(t); row.appendChild(sn);
        row.addEventListener("click", function () {
          room.dispatchEvent(new CustomEvent("knowledge-star-open",
            { detail: { entry_id: r.entry_id, title: r.title } }));
        });
        predictive.appendChild(row);
      });
      predictive.setAttribute("data-predictive-dropdown", "hits");
    }
    input.setAttribute("aria-expanded", "false");
    input.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape") { input.value = ""; hidePredictive(); return; }
      var rows = predictive.querySelectorAll("button");
      if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
        if (!rows.length) return;
        ev.preventDefault();
        var idx = Array.prototype.indexOf.call(rows, doc.activeElement);
        var next = ev.key === "ArrowDown"
          ? Math.min(rows.length - 1, idx + 1) : Math.max(0, idx - 1);
        rows[next].focus(); return;
      }
      if (ev.key === "Enter") {
        var first = predictive.querySelector("button");
        if (first) { ev.preventDefault(); first.click(); }
      }
    });
    input.addEventListener("focus", function () {
      if (!input.value.trim())
        showPredictive("hint", cfg.search.predictive_dropdown.hint_en);
      else showPredictive(predictive.getAttribute("data-predictive-dropdown") === "closed"
        ? "searching" : predictive.getAttribute("data-predictive-dropdown"));
    });
    doc.addEventListener("pointerdown", function (ev) {
      if (!head.contains(ev.target)) hidePredictive();
    });
    input.addEventListener("input", function () {
      var q = input.value.trim();
      if (q) showPredictive("searching", cfg.search.predictive_dropdown.searching_en);
      else showPredictive("hint", cfg.search.predictive_dropdown.hint_en);
      room.dispatchEvent(new CustomEvent("cockpit-knowledge-search", { detail: { query: q } }));
      if (!q) return;
      var seq = ++searchSeq;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        if (typeof window.cockpitCall !== "function") { renderSearch(null, q); return; }
        window.cockpitCall("cockpit_knowledge_search", [q]).then(function (res) {
          if (seq === searchSeq) renderSearch(res, q);
        }).catch(function () { if (seq === searchSeq) renderSearch(null, q); });
      }, 250);
    });
    pill.appendChild(input);
    head.appendChild(title); head.appendChild(pill); head.appendChild(predictive);
    room.appendChild(head); // 独立顶层，不困z3容器
    // Left/right glass panels with REAL data in-frame
    // （指标市场入镜）: metrics/graph from
    // cockpit_left_column, districts/stores from
    // cockpit_right_market. Always visible; unavailable
    // or empty states named, never fake numbers.
    function callData(method) {
      if (typeof window !== "undefined" && typeof window.cockpitCall === "function")
        return window.cockpitCall(method, []);
      return fetch("/cockpit/api/call", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: method, args: [] }),
      }).then(function (r) { return r.json(); });
    }
    function glassPanel(panel, side) {
      var el = doc.createElement("section");
      el.setAttribute("data-glass-panel", panel.id);
      el.setAttribute("data-panel-anchor", panel.id);
      el.setAttribute("data-panel-state", "loading");
      el.setAttribute("data-wings-through", "none");
      el.setAttribute("data-text-readable", "contrast");
      el.setAttribute("aria-label", panel.header_en);
      el.style.cssText = "border:1px solid " + cfg.panel_style.border_color +
        ";border-radius:" + cfg.panel_style.corner_radius_px + "px;" +
        "background:" + rgba([2,12,24], cfg.glass_panels.panel_bg_alpha) + ";" +
        "backdrop-filter:blur(" + cfg.glass_panels.panel_blur_px + "px) " +
        "brightness(" + cfg.glass_panels.panel_backdrop_brightness + ") saturate(1.15);" +
        "-webkit-backdrop-filter:blur(" + cfg.glass_panels.panel_blur_px + "px) " +
        "brightness(" + cfg.glass_panels.panel_backdrop_brightness + ") saturate(1.15);" +
        "padding:10px 12px;" +
        "text-shadow:0 1px 2px var(--holo-void),0 0 8px var(--holo-void),0 0 2px var(--holo-void);" +
        "color:var(--holo-cyan-50);pointer-events:auto;flex:none;visibility:visible;opacity:1;" +
        "box-shadow:0 0 18px " + rgba([34,211,238], .18) + " inset";
      var head3 = doc.createElement("div");
      head3.textContent = panel.header_en;
      head3.style.cssText = "font-size:" + cfg.glass_panels.header_min_px +
        "px;font-weight:600;letter-spacing:.16em;color:" +
        (side === "left" ? "var(--holo-cyan-soft)" : "var(--holo-purple-pale)") + ";margin-bottom:8px";
      el.appendChild(head3);
      var body = doc.createElement("div");
      body.setAttribute("data-glass-body", panel.id);
      body.textContent = cfg.glass_panels.unavailable_label_en;
      body.style.cssText = "font-size:12px;opacity:1;line-height:1.45";
      el.appendChild(body);
      return el;
    }
    function row(label, value) {
      var d = doc.createElement("div");
      d.style.cssText = "display:flex;justify-content:space-between;gap:8px;padding:3px 0";
      var a = doc.createElement("span"); a.textContent = label;
      a.style.cssText = "opacity:1;color:var(--holo-sky-pale)";
      var b = doc.createElement("strong"); b.textContent = String(value);
      b.style.cssText = "font-variant-numeric:tabular-nums;color:var(--holo-cyan-50)";
      d.appendChild(a); d.appendChild(b); return d;
    }
    function fmt(v) {
      return typeof v === "number" && isFinite(v)
        ? v.toLocaleString("en-US") : v;
    }
    function fill(body, rows, state) {
      body.textContent = ""; body.style.opacity = "1";
      var panelEl = body.parentElement;
      if (panelEl) panelEl.setAttribute("data-panel-state", state || "live");
      if (!rows.length) { body.textContent = cfg.glass_panels.empty_label_en; return; }
      rows.forEach(function (r) { body.appendChild(row(r[0], fmt(r[1]))); });
    }
    function markUnavailable(ids) {
      ids.forEach(function (id) {
        var b = bodies[id];
        if (b && b.parentElement)
          b.parentElement.setAttribute("data-panel-state", "unavailable");
      });
    }
    function callDataRetry(method) {
      return callData(method).catch(function () { return callData(method); });
    }
    var narrow = cfg.viewport_width < 768;
    var bodies = {};
    // Glass Sidebar: collapsed = narrow glass icon rail;
    // click toggle (or any icon) expands to wide glass
    // panel: brand + search + grouped menu + the four
    // content panels + bottom user. Main face keeps only
    // brain + knowledge stars + bottom buttons.
    var SB = cfg.glass_panels.sidebar;
    var sbIcons = {
      agent_metrics: "M3 12h4l3-8 4 16 3-8h4",
      graph_connections: "M6 6h.01M18 8h.01M9 18h.01M6 6l12 2M6 6l3 12M18 8l-9 10",
      marketplace_districts: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
      virtual_stores: "M5 8h14l-1.5 12h-11zM8 8a4 4 0 0 1 8 0",
    };
    var sbLabels = {
      agent_metrics: "Agents", graph_connections: "Graph",
      marketplace_districts: "Districts", virtual_stores: "Stores",
    };
    function sbIcon(id) {
      var makeSvg = typeof doc.createElementNS === "function"
        ? function (tag) { return doc.createElementNS("http://www.w3.org/2000/svg", tag); }
        : function (tag) { return doc.createElement(tag); };
      var svg = makeSvg("svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("width", "20"); svg.setAttribute("height", "20");
      svg.setAttribute("fill", "none"); svg.setAttribute("stroke", "currentColor");
      svg.setAttribute("stroke-width", "1.7"); svg.setAttribute("stroke-linecap", "round");
      svg.setAttribute("stroke-linejoin", "round"); svg.setAttribute("aria-hidden", "true");
      var path = makeSvg("path");
      path.setAttribute("d", sbIcons[id] || sbIcons.agent_metrics);
      svg.appendChild(path);
      return svg;
    }
    var allPanels = cfg.left_panels.concat(cfg.right_panels);
    var bar = doc.createElement("aside");
    bar.setAttribute("data-glass-sidebar", "left");
    bar.setAttribute("data-sidebar-state", "collapsed");
    bar.setAttribute("aria-label", "Glass sidebar");
    var trans = cfg.motion_enabled
      ? "width " + SB.transition_ms + "ms cubic-bezier(.22,1,.36,1)"
      : "none";
    bar.style.cssText = "position:absolute;left:" + SB.margin_px + "px;" +
      (narrow ? "top:168px;bottom:188px;" : "top:118px;bottom:76px;") +
      "width:" + SB.collapsed_width_px + "px;z-index:40;display:flex;" +
      "flex-direction:column;pointer-events:auto;visibility:visible;opacity:1;" +
      "border:1px solid " + rgba([103,232,249], .35) + ";border-radius:24px;" +
      "background:linear-gradient(180deg," + rgba([56,189,248], .10) + "," +
      rgba([2,12,24], .62) + ");" +
      "backdrop-filter:blur(18px) saturate(1.5) brightness(.82);" +
      "-webkit-backdrop-filter:blur(18px) saturate(1.5) brightness(.82);" +
      "box-shadow:0 18px 50px " + rgba([0,0,0], .45) + ",inset 0 1px 0 " +
      rgba([255,255,255], .22) + ";color:var(--holo-cyan-50);" +
      "transition:" + trans + ";overflow:visible";
    var fadeEls = [];
    var hideEls = [];
    function fadeEl(el) {
      el.style.transition = cfg.motion_enabled ? "opacity .3s ease" : "none";
      fadeEls.push(el); return el;
    }
    // Brand row: brain mark + name (name fades collapsed).
    var brand = doc.createElement("div");
    brand.style.cssText = "display:flex;align-items:center;gap:10px;padding:14px 12px 10px;min-height:64px";
    var mark = doc.createElement("img");
    mark.src = "nexus-prime-mark.svg"; mark.alt = "";
    mark.style.cssText = "width:38px;height:38px;flex:none;border-radius:50%;" +
      "box-shadow:0 0 16px " + rgba([34,211,238], .55);
    var brandText = fadeEl(doc.createElement("div"));
    brandText.style.cssText = "white-space:nowrap;overflow:hidden";
    var bn = doc.createElement("div"); bn.textContent = "Nexus Prime";
    bn.style.cssText = "font-size:15px;font-weight:700;letter-spacing:.04em";
    var bs = doc.createElement("div"); bs.textContent = "Knowledge workspace";
    bs.style.cssText = "font-size:11px;opacity:.75;margin-top:1px";
    brandText.appendChild(bn); brandText.appendChild(bs);
    hideEls.push(brandText); brand.appendChild(mark); brand.appendChild(brandText);
    bar.appendChild(brand);
    // Toggle chevron on the edge, like the reference.
    var toggle = doc.createElement("button");
    toggle.type = "button";
    toggle.setAttribute("data-sidebar-toggle", "true");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-label", "Expand sidebar");
    toggle.textContent = "›";
    toggle.style.cssText = "position:absolute;top:22px;right:-14px;width:28px;height:28px;" +
      "border-radius:50%;border:1px solid " + rgba([103,232,249], .5) + ";" +
      "background:" + rgba([4,16,34], .92) + ";color:var(--holo-cyan-soft);" +
      "font-size:17px;line-height:1;cursor:pointer;z-index:2;padding:0;" +
      "box-shadow:0 4px 14px " + rgba([0,0,0], .5) + ";" +
      "transition:transform .45s cubic-bezier(.22,1,.36,1)";
    bar.appendChild(toggle);
    // Search (expanded only): filters sidebar sections.
    var searchWrap = fadeEl(doc.createElement("div"));
    searchWrap.style.cssText = "padding:2px 12px 8px";
    var sbSearch = doc.createElement("input");
    sbSearch.type = "search"; sbSearch.placeholder = "Search tools";
    sbSearch.setAttribute("aria-label", "Search sidebar");
    sbSearch.setAttribute("data-sidebar-search", "true");
    sbSearch.style.cssText = "width:100%;box-sizing:border-box;min-height:40px;" +
      "border-radius:12px;border:1px solid " + rgba([103,232,249], .3) + ";" +
      "background:" + rgba([2,12,24], .45) + ";color:var(--holo-cyan-50);" +
      "padding:0 12px;font-size:13px;outline:0";
    searchWrap.appendChild(sbSearch);
    hideEls.push(searchWrap); bar.appendChild(searchWrap);
    // Icon menu: always visible; labels fade in expanded.
    var menu = doc.createElement("nav");
    menu.setAttribute("aria-label", "Sidebar menu");
    menu.style.cssText = "display:flex;flex-direction:column;gap:2px;padding:2px 10px";
    var menuBtns = {};
    allPanels.forEach(function (panel, i) {
      if (i === 0 || i === 2) {
        var g = fadeEl(doc.createElement("div"));
        g.textContent = SB.menu_groups[i === 0 ? 0 : 1];
        g.style.cssText = "font-size:10px;letter-spacing:.22em;opacity:.6;" +
          "padding:" + (i === 0 ? "4px" : "12px") + " 6px 4px;white-space:nowrap";
        hideEls.push(g); menu.appendChild(g);
      }
      var b = doc.createElement("button");
      b.type = "button";
      b.setAttribute("data-sidebar-item", panel.id);
      b.setAttribute("aria-label", panel.header_en);
      b.style.cssText = "display:flex;align-items:center;gap:12px;min-height:44px;" +
        "padding:0 10px;border:0;border-radius:14px;background:transparent;" +
        "color:var(--holo-sky-pale);cursor:pointer;font-size:13px;text-align:left;" +
        "transition:background .25s ease";
      b.appendChild(sbIcon(panel.id));
      var lab = fadeEl(doc.createElement("span"));
      lab.textContent = sbLabels[panel.id] || panel.header_en;
      lab.style.cssText = "white-space:nowrap;overflow:hidden";
      hideEls.push(lab); b.appendChild(lab);
      b.addEventListener("mouseenter", function () {
        b.style.background = rgba([56,189,248], .14);
      });
      b.addEventListener("mouseleave", function () {
        b.style.background = "transparent";
      });
      b.addEventListener("click", function () {
        setSidebar(true);
        var target = bar.querySelector("[data-glass-panel='" + panel.id + "']");
        if (target && target.scrollIntoView)
          setTimeout(function () {
            target.scrollIntoView({ behavior: cfg.motion_enabled ? "smooth" : "auto", block: "nearest" });
          }, cfg.motion_enabled ? SB.transition_ms : 0);
      });
      menuBtns[panel.id] = b;
      menu.appendChild(b);
    });
    bar.appendChild(menu);
    // Content panels live inside the sidebar (expanded).
    var content = fadeEl(doc.createElement("div"));
    content.setAttribute("data-sidebar-content", "true");
    content.style.cssText = "flex:1;min-height:0;overflow:auto;padding:10px 12px;" +
      "display:flex;flex-direction:column;gap:10px;scrollbar-width:none";
    allPanels.forEach(function (panel, i) {
      var el = glassPanel(panel, i < 2 ? "left" : "right");
      bodies[panel.id] = el.querySelector("[data-glass-body]");
      content.appendChild(el);
    });
    bar.appendChild(content);
    sbSearch.addEventListener("input", function () {
      var q = sbSearch.value.trim().toLowerCase();
      allPanels.forEach(function (panel) {
        var hit = !q || panel.header_en.toLowerCase().indexOf(q) >= 0 ||
          (sbLabels[panel.id] || "").toLowerCase().indexOf(q) >= 0;
        var el = bar.querySelector("[data-glass-panel='" + panel.id + "']");
        if (el) el.style.display = hit ? "" : "none";
        if (menuBtns[panel.id]) menuBtns[panel.id].style.display = hit ? "flex" : "none";
      });
    });
    // Bottom user row (spacer pins it to the bottom in
    // collapsed state when content is display:none).
    var spacer = doc.createElement("div");
    spacer.style.cssText = "flex:1;min-height:0";
    bar.appendChild(spacer);
    var user = doc.createElement("div");
    user.setAttribute("data-sidebar-user", "true");
    user.style.cssText = "display:flex;align-items:center;gap:10px;padding:12px;" +
      "border-top:1px solid " + rgba([103,232,249], .18);
    var avatar = doc.createElement("div");
    avatar.textContent = "N";
    avatar.style.cssText = "width:36px;height:36px;flex:none;border-radius:50%;" +
      "display:flex;align-items:center;justify-content:center;font-weight:700;" +
      "background:linear-gradient(135deg," + rgba([34,211,238], .5) + "," +
      rgba([168,85,247], .5) + ");border:1px solid " + rgba([103,232,249], .5);
    var userText = fadeEl(doc.createElement("div"));
    userText.style.cssText = "white-space:nowrap;overflow:hidden";
    var un = doc.createElement("div"); un.textContent = "Nexus Prime";
    un.style.cssText = "font-size:13px;font-weight:600";
    var us = doc.createElement("div"); us.textContent = "Admin workspace";
    us.style.cssText = "font-size:11px;opacity:.7";
    userText.appendChild(un); userText.appendChild(us);
    hideEls.push(userText); user.appendChild(avatar); user.appendChild(userText);
    bar.appendChild(user);
    var sbTimer = 0;
    function setSidebar(open) {
      bar.setAttribute("data-sidebar-state", open ? "expanded" : "collapsed");
      var targetW = (open ? SB.expanded_width_px : SB.collapsed_width_px) + "px";
      bar.style.transition = trans;
      bar.style.width = targetW;
      // End-state guarantee: if the compositor starves the
      // width transition (heavy brain canvas), snap to the
      // target after the transition window instead of
      // staying squeezed in the wrong state forever.
      clearTimeout(sbTimer);
      sbTimer = setTimeout(function () {
        if (bar.style.width !== targetW) return;
        bar.style.transition = "none";
        bar.style.width = targetW;
        void bar.offsetWidth;
        // transition stays off until next toggle re-arms it;
        // restoring here can restart a starved transition.
      }, SB.transition_ms + 200);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "Collapse sidebar" : "Expand sidebar");
      toggle.style.transform = open ? "rotate(180deg)" : "rotate(0deg)";
      fadeEls.forEach(function (el) {
        el.style.opacity = open ? "1" : "0";
        el.style.pointerEvents = open ? "" : "none";
      });
      content.style.display = open ? "flex" : "none";
      hideEls.forEach(function (el) {
        el.style.display = open ? "" : "none";
      });
      brand.style.justifyContent = open ? "flex-start" : "center";
      user.style.justifyContent = open ? "flex-start" : "center";
      Object.keys(menuBtns).forEach(function (k) {
        menuBtns[k].style.justifyContent = open ? "flex-start" : "center";
        menuBtns[k].style.padding = open ? "0 10px" : "0";
      });
    }
    toggle.addEventListener("click", function () {
      setSidebar(bar.getAttribute("data-sidebar-state") !== "expanded");
    });
    setSidebar(false);
    room.appendChild(bar); // z40 own layer above frame z0
    function metricVal(left, key) {
      if (key === "mini_nodes") return left.mini_graph.node_count;
      if (key === "mini_edges") return left.mini_graph.edge_count;
      var m = (left.metrics || []).filter(function (x) { return x.key === key; })[0];
      if (!m) return cfg.glass_panels.unavailable_label_en;
      return m.data_state === "unavailable" ? cfg.glass_panels.unavailable_label_en : m.value;
    }
    callDataRetry("cockpit_left_column").then(function (left) {
      if (!left || left.ok !== true || left.price !== null || !left.mini_graph) {
        markUnavailable(cfg.left_panels.map(function (p) { return p.id; })); return;
      }
      cfg.left_panels.forEach(function (panel) {
        fill(bodies[panel.id], panel.rows_en.map(function (label, i) {
          return [label, metricVal(left, panel.metric_keys[i])];
        }), left.empty ? "empty" : "live");
      });
    }).catch(function () {
      markUnavailable(cfg.left_panels.map(function (p) { return p.id; }));
    });
    callDataRetry("cockpit_right_market").then(function (mkt) {
      if (!mkt || mkt.ok !== true || mkt.price !== null || !Array.isArray(mkt.zones)) {
        markUnavailable(cfg.right_panels.map(function (p) { return p.id; })); return;
      }
      var districts = mkt.zones.map(function (z) {
        return [z.label_en || z.id,
          mkt.state === "not_connected" ? cfg.glass_panels.unavailable_label_en
            : mkt.state === "live" ? "Open" : "Empty"];
      });
      fill(bodies.marketplace_districts, districts,
        mkt.state === "not_connected" ? "unavailable" : mkt.state);
      fill(bodies.virtual_stores, [
        ["My Stores", mkt.shop_count], ["My Ads", mkt.ad_count],
        ["Open Shop", mkt.can_open_shop ? "Enabled" : "Locked"],
        ["Place Ad", mkt.can_place_ad ? "Enabled" : "Locked"],
      ], mkt.state === "not_connected" ? "unavailable" : mkt.state);
    }).catch(function () {
      markUnavailable(cfg.right_panels.map(function (p) { return p.id; }));
    });
    room.appendChild(wrap);
    return wrap;
  }

  // 标题搜索入镜兜底：取数失败/401/载荷无效时本地常显
  // Knowledge Brain AI 顶中标题+搜索胶囊（镜像核默认），
  // 玻璃栏目明名不可用，绝不假数据、绝不静默消失。
  function fallbackCfg(reduced, width) {
    var narrow = width < 768;
    function panel(id, header, rows, keys, src, anchor) {
      return { id: id, header_en: header, rows_en: rows, metric_keys: keys,
        data_source: src, anchor: "glass_sidebar" };
    }
    return {
      ok: true, price: null, purchasable: false, degraded: true,
      layer_name: "reference_align", target_id: "cockpit-control-room",
      mode: "single_face", side_columns: 0, density: "luxury",
      viewport_width: width, motion_enabled: !reduced,
      screen: { one_face: true, corner_radius_px: 22, frame_glow: holoVar("--holo-cyan"),
        frame_width_px: 1, solid_border: false, solid_fill: false },
      title: { text_en: "Knowledge Brain AI", anchor: "top_center", always_visible: true,
        never_covered: true, z_index: 30, top_offset_px: narrow ? 56 : 64 },
      search: { anchor: "top_center_below_title", pill: true,
        placeholder_en: narrow ? "SEARCH BRAIN..." : "SEARCH THE KNOWLEDGE BRAIN...",
        placeholder_short_en: "SEARCH BRAIN...", mobile_no_truncate: true,
        placeholder_max_chars: narrow ? 18 : 32, head_width_pct: narrow ? 92 : 72,
        predictive_box: true,
        predictive_label_en: "Predictive results", fake_results: false,
        predictive_dropdown: {
          shows_on_focus: true, shows_on_typing: true,
          instant_state: true, real_results_only: true,
          keyboard_nav: true, close_on_escape: true,
          close_on_outside: true, max_height_px: 320,
          z_index: 65, role: "listbox",
          hint_en: "Type to search your knowledge brain",
          searching_en: "Searching your knowledge…",
        },
        capsule_holo: {
          title_gradient: true, title_from: holoVar("--holo-white"),
          title_via: holoVar("--holo-cyan"), title_to: holoVar("--holo-purple"),
          title_glow_layers: 3,
          gradient_border: true, border_from: holoVar("--holo-cyan"),
          border_via: holoVar("--holo-indigo"), border_to: holoVar("--holo-purple"),
          glass_fill: true, fill_top_alpha: 0.16, fill_bottom_alpha: 0.55,
          inner_highlight: true, scanlines: true, scanline_alpha: 0.05,
          backdrop_blur_px: 14, saturate_pct: 160,
          outer_glow_px: 18, focus_glow_px: 30,
          sheen_sweep: true, sheen_period_s: 7,
          reduced_motion_static: true },
        always_visible: true, never_covered: true, z_index: 30 },
      center_brain: { x: 0.5, y: 0.54, profile: "side", earth: false,
        glow: holoVar("--holo-cyan"), particle_model: "glow_brain_core" },
      constellation: {
        visible: false,
        left: { color: holoVar("--holo-cyan"), nodes: 0, anchor: "left_wing", palette: [] },
        right: { color: holoVar("--holo-purple"), accent: holoVar("--holo-pink"), nodes: 0, anchor: "right_wing", palette: [] },
        edges_into_brain: false, deterministic_seed: 20261223,
        edge_style: "none", pulses_into_brain: false,
        pulse_every: 0, neighbor_edges: 0, monochrome_wings: false,
        wing_shape: { fan: false, root_at_brain_side: false,
          density_taper: "none", landing_spread: 0,
          outer_reach: 0, vertical_fan: 0, hub_every: 0,
          hub_radius_scale: 0, single_point_convergence: false,
          column_clearance: true, clearance_margin_px: 18,
          nodes_under_columns: 0,
          mobile_lift_above_columns: true },
        mount: { fallback_on_config_failure: true, first_frame_static: true,
          edges_visible_in_frame: false, canvas_z_index: 3, edge_alpha_min: 0 } },
      left_panels: [
        panel("agent_metrics", "ACTIVE AI AGENT METRICS",
          ["Knowledge Nodes", "Knowledge Links", "New (24h)", "Data Sources"],
          ["knowledge_nodes", "knowledge_links", "fresh_24h", "sources"],
          "cockpit_left_column", "left_top"),
        panel("graph_connections", "KNOWLEDGE GRAPH CONNECTIONS",
          ["Graph Nodes", "Graph Edges", "Skills Registered", "Work Orders"],
          ["mini_nodes", "mini_edges", "skills_registered", "erp_open_signals"],
          "cockpit_left_column", "left_bottom")],
      right_panels: [
        panel("marketplace_districts", "VIRTUAL MARKETPLACE DISTRICTS",
          ["Central Plaza", "Tech Hub", "Creator Zone"], [],
          "cockpit_right_market", "right_top"),
        panel("virtual_stores", "AI VIRTUAL STORES",
          ["My Stores", "My Ads", "Open Shop", "Place Ad"], [],
          "cockpit_right_market", "right_bottom")],
      panel_style: { glass: true, border_color: holoVar("--holo-cyan"), border_width_px: 1,
        corner_radius_px: 10, header_caps: true, solid_fill: false },
      background: { hologram: true, monochrome: false,
        palette: [holoVar("--holo-cyan"), holoVar("--holo-indigo"), holoVar("--holo-purple"), holoVar("--holo-pink"), holoVar("--holo-gold"), holoVar("--holo-emerald")],
        solid_fill: false },
      glass_panels: { always_visible: true, real_data: true, fake_data: false,
        layout: "glass_sidebar", corner_panels: false,
        columns_always_visible: false, column_sides: ["left"],
        panels_per_side: 4, column_z_index: 40, column_display: "flex",
        column_visibility: "visible", column_opacity: 1,
        hidden_behind_buttons: false,
        width_px: narrow ? 272 : 300, narrow_mode: "glass_sidebar",
        sidebar: { side: "left", default_state: "collapsed",
          collapsed_width_px: 64,
          expanded_width_px: narrow ? 272 : 300,
          toggle_on_click: true, smooth_transition: true,
          transition_ms: 450, search_in_sidebar: true,
          menu_groups: ["MAIN", "WORKSPACE"],
          bottom_user: true, icon_rail: true,
          margin_px: narrow ? 12 : 14,
          bottom_clearance_px: narrow ? 188 : 76 },
        unavailable_label_en: "Live data unavailable", empty_label_en: "No data yet",
        sources: ["cockpit_left_column", "cockpit_right_market"],
        data_state_marking: true, retry_once: true,
        wings_visible_through: false, wing_occlusion: "none",
        panel_bg_alpha: 0.26, panel_blur_px: 5,
        panel_text_shadow: true,
        text_contrast_guard: true,
        panel_backdrop_brightness: 0.72,
        text_opacity_floor: 1, header_min_px: 11,
        number_format: "grouped", labels_en: true },
      external_assets: [],
    };
  }
  function load() {
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var args = ["luxury", true, !!reduced, window.innerWidth || 1440];
    // Shared cockpitCall unwraps the authed {result} face
    // and passes the degraded top-level plan through.
    // Raw fetch here left logged-in wings unmounted:
    // mount() rejected the wrapped payload whole.
    var call = typeof window.cockpitCall === "function"
      ? window.cockpitCall("cockpit_reference_align", args)
      : fetch("/cockpit/api/call", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ column: "membership-switch",
            method: "cockpit_reference_align", args: args }),
        }).then(function (r) { return r.json(); })
          .then(function (j) {
            return j && typeof j === "object" && "result" in j ? j.result : j;
          });
    function mountFallback(why) {
      var room = document.getElementById("cockpit-control-room");
      if (room && room.querySelector("[data-cockpit-reference-align]")) return;
      var el = mount(document, fallbackCfg(!!reduced, window.innerWidth || 1440));
      if (window.CockpitMountGuard)
        window.CockpitMountGuard.report("reference_align", !!el,
          el ? "fallback_mounted" : (why || "mount_rejected"));
    }
    call.then(function (cfg) {
        var room = document.getElementById("cockpit-control-room");
        var already = room && room.querySelector("[data-cockpit-reference-align]");
        if (already) return;
        if (mount(document, cfg)) {
          if (window.CockpitMountGuard)
            window.CockpitMountGuard.report("reference_align", true, "");
        } else mountFallback("mount_rejected");
      })
      .catch(function (e) { mountFallback(e && e.message); });
  }
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", load);
    else load();
  }
  if (typeof module !== "undefined") module.exports = { validAlign: validAlign, mount: mount, fallbackCfg: fallbackCfg };
})();
