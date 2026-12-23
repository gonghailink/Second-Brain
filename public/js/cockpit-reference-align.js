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
    if (!r.constellation || r.constellation.edges_into_brain !== true) return false;
    if (!(r.constellation.left.nodes >= 10) || !(r.constellation.right.nodes >= 10)) return false;
    if (r.constellation.left.color === r.constellation.right.color) return false;
    // Wings colorful in themselves, curved gradient edges
    // with pulses into the brain — monochrome spokes reject.
    if (r.constellation.edge_style !== "curved_gradient") return false;
    if (r.constellation.pulses_into_brain !== true) return false;
    if (r.constellation.monochrome_wings !== false) return false;
    // Wings mount guarantee: fallback on config failure,
    // synchronous first frame, edges visible in-frame —
    // tampered mount spec rejects whole.
    // Wing shape fan from brain sides, landing spread
    // along the brain edge — single-point spokes reject.
    var ws = r.constellation.wing_shape;
    if (!ws || ws.fan !== true || ws.root_at_brain_side !== true) return false;
    if (ws.density_taper !== "near_brain") return false;
    if (!(ws.landing_spread >= 0.2) || !(ws.outer_reach >= 0.3)) return false;
    if (!(ws.vertical_fan >= 0.25) || !(ws.hub_every >= 5)) return false;
    // Fan must clear the columns, never land under them.
    if (ws.column_clearance !== true || ws.nodes_under_columns !== 0) return false;
    if (!(ws.clearance_margin_px >= 8 && ws.clearance_margin_px <= 40)) return false;
    if (ws.mobile_lift_above_columns !== true) return false;
    if (!(ws.hub_radius_scale >= 1.5)) return false;
    if (ws.single_point_convergence !== false) return false;
    var wm = r.constellation.mount;
    if (!wm || wm.fallback_on_config_failure !== true) return false;
    if (wm.first_frame_static !== true || wm.edges_visible_in_frame !== true) return false;
    if (!(wm.canvas_z_index >= 3) || !(wm.edge_alpha_min >= 0.3)) return false;
    var lp = r.constellation.left.palette, rp = r.constellation.right.palette;
    if (!Array.isArray(lp) || lp.length < 3 || new Set(lp).size !== lp.length) return false;
    if (!Array.isArray(rp) || rp.length < 3 || new Set(rp).size !== rp.length) return false;
    if (!Array.isArray(r.left_panels) || r.left_panels.length !== 2) return false;
    if (!Array.isArray(r.right_panels) || r.right_panels.length !== 2) return false;
    if (!r.background || r.background.monochrome !== false) return false;
    if (!Array.isArray(r.background.palette) || r.background.palette.length < 4) return false;
    if (!r.panel_style || r.panel_style.glass !== true || r.panel_style.solid_fill !== false) return false;
    if (!r.glass_panels || r.glass_panels.always_visible !== true ||
        r.glass_panels.real_data !== true || r.glass_panels.fake_data !== false) return false;
    // Glass columns always in frame: both sides, two
    // panels each, above glow layers, never hidden.
    if (r.glass_panels.columns_always_visible !== true) return false;
    if (!Array.isArray(r.glass_panels.column_sides) ||
        r.glass_panels.column_sides.join(",") !== "left,right") return false;
    if (r.glass_panels.panels_per_side !== 2) return false;
    if (r.glass_panels.column_z_index !== 40) return false;
    if (r.glass_panels.column_display !== "flex" ||
        r.glass_panels.column_visibility !== "visible" ||
        r.glass_panels.column_opacity !== 1 ||
        r.glass_panels.hidden_behind_buttons !== false) return false;
    if (r.glass_panels.data_state_marking !== true || r.glass_panels.retry_once !== true) return false;
    // Glass never blocks the brain wings: translucent
    // tint + light blur only, wings readable through the
    // four panels — heavy fill/blur tamper rejects whole.
    if (r.glass_panels.wings_visible_through !== true) return false;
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
  // Deterministic node field per wing (same seed, same sky).
  function wingNodes(seed, count, side) {
    var s = seed + (side === "left" ? 11 : 97), out = [];
    function rnd() { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }
    for (var i = 0; i < count; i++) {
      // Fan from the brain side: distance tapered so
      // nodes cluster near the brain and thin outward;
      // vertical spread widens with distance (reference
      // wings), hub nodes every 9th read bigger.
      var dist = Math.pow(rnd(), 1.35);
      var spread = 0.09 + dist * 0.3;
      var y = 0.54 + (rnd() * 2 - 1) * spread;
      var hub = i % 9 === 0;
      out.push({
        x: side === "left" ? 0.44 - dist * 0.36 : 0.56 + dist * 0.36,
        d: dist,
        y: Math.max(0.14, Math.min(0.88, y)),
        r: (1.2 + rnd() * 2.8) * (hub ? 1.9 : 1),
        tw: rnd() * 6.28, tint: i, hub: hub,
      });
    }
    return out;
  }
  // Pixel point for a wing node that never lands under a
  // glass column. Desktop: fan outer reach stops at the
  // column inner edge (14px inset + column width) plus
  // margin, recomputed per width so narrow desktops keep
  // the fan in the open gap. Mobile: columns stack at the
  // bottom, so nodes that would fall in that band fold
  // upward above it (spread preserved, no flat clamp line).
  function wingPoint(n, side, w, h, columnWidthPx, marginPx) {
    var d = typeof n.d === "number" ? n.d
      : Math.min(1, Math.abs(n.x - (side === "left" ? 0.44 : 0.56)) / 0.36);
    var y = n.y * h;
    if (w >= 768) {
      var clear = 14 + (columnWidthPx || 232) + (marginPx || 18);
      var root = (side === "left" ? 0.44 : 0.56) * w;
      var outer = side === "left" ? clear : w - clear;
      return { x: root + (outer - root) * d, y: y };
    }
    var bandTop = h - 188 - h * 0.36;
    if (y > bandTop - 14) y = bandTop - 14 - (y - (bandTop - 14)) * 0.35;
    return { x: n.x * w, y: Math.max(70, y) };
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
    // Constellation wings canvas under the chrome.
    var canvas = doc.createElement("canvas");
    canvas.setAttribute("data-constellation-wings",
      cfg.constellation.left.nodes + ":" + cfg.constellation.right.nodes);
    canvas.setAttribute("aria-hidden", "true");
    canvas.setAttribute("data-edges-into-brain", "visible");
    canvas.setAttribute("data-wing-column-clearance", "clear");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;" +
      "display:block;visibility:visible;opacity:1;z-index:" +
      cfg.constellation.mount.canvas_z_index;
    wrap.appendChild(canvas);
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
      el.setAttribute("data-wings-through", "visible");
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
    function sideColumn(panels, side) {
      var col = doc.createElement("div");
      col.setAttribute("data-glass-column", side);
      col.style.cssText = narrow
        ? "position:absolute;bottom:188px;" + side + ":8px;width:46%;display:flex;" +
          "flex-direction:column;gap:8px;max-height:36%;overflow:auto;pointer-events:none;" +
          "z-index:40;pointer-events:none;visibility:visible;opacity:1"
        : "position:absolute;top:118px;bottom:76px;" + side + ":14px;width:" +
          cfg.glass_panels.width_px + "px;display:flex;flex-direction:column;" +
          "justify-content:space-between;gap:12px;pointer-events:none;" +
          "z-index:40;pointer-events:none;visibility:visible;opacity:1";
      panels.forEach(function (panel) {
        var el = glassPanel(panel, side);
        bodies[panel.id] = el.querySelector("[data-glass-body]");
        col.appendChild(el);
      });
      room.appendChild(col); // z40 own layer, not trapped in z3 wings wrap
    }
    sideColumn(cfg.left_panels, "left");
    sideColumn(cfg.right_panels, "right");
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
    var ctx = canvas.getContext("2d");
    var left = wingNodes(cfg.constellation.deterministic_seed, cfg.constellation.left.nodes, "left");
    var right = wingNodes(cfg.constellation.deterministic_seed, cfg.constellation.right.nodes, "right");
    var raf = 0;
    function draw(now) {
      var w = room.clientWidth, h = room.clientHeight;
      if (!w || !h) { raf = requestAnimationFrame(draw); return; }
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      ctx.clearRect(0, 0, w, h);
      var cx = cfg.center_brain.x * w, cy = cfg.center_brain.y * h;
      // Colorful wings: curved gradient edges flowing into
      // the brain, light pulses travelling inward along
      // them, nearest-neighbour weave inside each wing.
      ctx.globalCompositeOperation = "lighter";
      function wing(nodes, palette, side) {
        var pts = nodes.map(function (n) {
          var pt = wingPoint(n, side, w, h,
            cfg.glass_panels.width_px,
            cfg.constellation.wing_shape.clearance_margin_px);
          return { x: pt.x, y: pt.y, r: n.r, tw: n.tw,
            tint: palette[n.tint % palette.length] };
        });
        pts.forEach(function (p, i) {
          // Nearest-neighbour weave (not random chain).
          var near = pts.map(function (q, j) {
            return { q: q, d: (q.x - p.x) * (q.x - p.x) + (q.y - p.y) * (q.y - p.y), j: j };
          }).filter(function (e) { return e.j !== i; })
            .sort(function (a, b) { return a.d - b.d; })
            .slice(0, cfg.constellation.neighbor_edges || 2);
          near.forEach(function (e) {
            var g = ctx.createLinearGradient(p.x, p.y, e.q.x, e.q.y);
            g.addColorStop(0, p.tint); g.addColorStop(1, e.q.tint);
            ctx.strokeStyle = g; ctx.globalAlpha = 0.16; ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(e.q.x, e.q.y); ctx.stroke();
          });
          // Curved gradient edge into the brain: control
          // point pulled toward the center line so lines
          // sweep in like the reference, not straight spokes.
          // Land spread along the brain side edge, not
          // one convergence point (reference wings).
          var lx = cx + (side === "left" ? -1 : 1) * w * 0.1;
          var ly = cy + Math.max(-h * 0.17, Math.min(h * 0.17, (p.y - cy) * 0.45));
          var mx = (p.x + lx) / 2, my = (p.y + ly) / 2 + (p.y - ly) * 0.18;
          var grad = ctx.createLinearGradient(p.x, p.y, lx, ly);
          grad.addColorStop(0, p.tint);
          grad.addColorStop(0.65, palette[(i + 2) % palette.length]);
          grad.addColorStop(1, cfg.center_brain.glow);
          var dist = Math.min(1, Math.abs(p.x - cx) / (w * 0.42));
          ctx.strokeStyle = grad;
          // Edge alpha floor 0.3: lines into the brain read
          // in-frame, never fade to invisible spokes.
          ctx.globalAlpha = Math.max(cfg.constellation.mount.edge_alpha_min,
            0.5 - dist * 0.2);
          ctx.lineWidth = 1.6 - dist * 0.5;
          ctx.beginPath(); ctx.moveTo(p.x, p.y);
          ctx.quadraticCurveTo(mx, my, lx, ly); ctx.stroke();
          // Pulse travelling into the brain along the curve.
          if (cfg.motion_enabled && i % (cfg.constellation.pulse_every || 3) === 0) {
            var t = ((now / 2600) + i * 0.173) % 1;
            var u = 1 - t;
            var px = u * u * p.x + 2 * u * t * mx + t * t * lx;
            var py = u * u * p.y + 2 * u * t * my + t * t * ly;
            ctx.globalAlpha = 0.25 + t * 0.75;
            ctx.fillStyle = t > 0.8 ? holoVar("--holo-yellow-pale") : p.tint;
            ctx.shadowColor = p.tint; ctx.shadowBlur = 10;
            ctx.beginPath(); ctx.arc(px, py, 1.6 + t * 1.4, 0, 6.29); ctx.fill();
            ctx.shadowBlur = 0;
          }
          var tw = cfg.motion_enabled ? 0.7 + 0.3 * Math.sin(now / 700 + p.tw) : 1;
          ctx.globalAlpha = tw; ctx.fillStyle = p.tint;
          ctx.shadowColor = p.tint; ctx.shadowBlur = 12;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
          ctx.shadowBlur = 0;
          ctx.globalAlpha = tw * 0.5; ctx.fillStyle = holoVar("--holo-white");
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.38, 0, 6.29); ctx.fill();
        });
      }
      wing(left, cfg.constellation.left.palette, "left");
      wing(right, cfg.constellation.right.palette, "right");
      // Convergence glow where every edge lands in the
      // brain — the into-brain endpoint reads in-frame.
      ctx.globalAlpha = 0.85; ctx.fillStyle = cfg.center_brain.glow;
      ctx.shadowColor = cfg.center_brain.glow; ctx.shadowBlur = 18;
      [-1, 1].forEach(function (sgn) {
        ctx.beginPath(); ctx.arc(cx + sgn * w * 0.1, cy, 3.2, 0, 6.29); ctx.fill();
      });
      ctx.shadowBlur = 0;
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      if (cfg.motion_enabled && !doc.hidden) raf = requestAnimationFrame(draw);
    }
    // Static first frame synchronously: wings + edges into
    // the brain in frame on first paint / still capture /
    // reduced motion; rAF continues when motion enabled.
    draw(typeof performance !== "undefined" ? performance.now() : 0);
    doc.addEventListener("visibilitychange", function () {
      if (!doc.hidden && cfg.motion_enabled) { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); }
    });
    return wrap;
  }

  // 标题搜索入镜兜底：取数失败/401/载荷无效时本地常显
  // Knowledge Brain AI 顶中标题+搜索胶囊（镜像核默认），
  // 玻璃栏目明名不可用，绝不假数据、绝不静默消失。
  function fallbackCfg(reduced, width) {
    var narrow = width < 768;
    function panel(id, header, rows, keys, src, anchor) {
      return { id: id, header_en: header, rows_en: rows, metric_keys: keys,
        data_source: src, anchor: narrow ? "stacked" : anchor };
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
        left: { color: holoVar("--holo-cyan"), nodes: 46, anchor: "left_wing",
          palette: [holoVar("--holo-cyan"), holoVar("--holo-sky"), holoVar("--holo-teal"), holoVar("--holo-indigo"), holoVar("--holo-gold")] },
        right: { color: holoVar("--holo-purple"), accent: holoVar("--holo-pink"), nodes: 46, anchor: "right_wing",
          palette: [holoVar("--holo-purple"), holoVar("--holo-pink"), holoVar("--holo-fuchsia"), holoVar("--holo-indigo"), holoVar("--holo-gold")] },
        edges_into_brain: true, deterministic_seed: 20261223,
        edge_style: "curved_gradient", pulses_into_brain: true,
        pulse_every: 3, neighbor_edges: 2, monochrome_wings: false,
        wing_shape: { fan: true, root_at_brain_side: true,
          density_taper: "near_brain", landing_spread: 0.34,
          outer_reach: 0.42, vertical_fan: 0.38, hub_every: 9,
          hub_radius_scale: 1.9, single_point_convergence: false,
          column_clearance: true, clearance_margin_px: 18,
          nodes_under_columns: 0,
          mobile_lift_above_columns: true },
        mount: { fallback_on_config_failure: true, first_frame_static: true,
          edges_visible_in_frame: true, canvas_z_index: 3, edge_alpha_min: 0.3 } },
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
        columns_always_visible: true, column_sides: ["left", "right"],
        panels_per_side: 2, column_z_index: 40, column_display: "flex",
        column_visibility: "visible", column_opacity: 1,
        hidden_behind_buttons: false,
        width_px: narrow ? 0 : 232, narrow_mode: "stacked_compact",
        unavailable_label_en: "Live data unavailable", empty_label_en: "No data yet",
        sources: ["cockpit_left_column", "cockpit_right_market"],
        data_state_marking: true, retry_once: true,
        wings_visible_through: true, wing_occlusion: "none",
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
  if (typeof module !== "undefined") module.exports = { validAlign: validAlign, mount: mount, wingNodes: wingNodes, wingPoint: wingPoint, fallbackCfg: fallbackCfg };
})();
