// Body opening layer 4 client: login three-phase ceremony
// overlay inside #cockpit-control-room (first screen).
// Renders backend config only (cockpit_body_opening) via
// the existing CockpitOpeningCeremony client (single
// source); tampered payloads rejected whole, fetch
// failure leaves the control room usable (no fake
// ceremony, no blocking overlay). Hatch-open fades the
// overlay out; skip always present; once per session.
// price=null prototype, not deployed.
(function () {
  "use strict";
  function validBodyOpening(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (r.layer !== 4 || r.target_id !== "cockpit-control-room") return false;
    if (r.solid_fill !== false || r.solid_border !== false) return false;
    if (!(r.z_index > r.frame_z_index && r.frame_z_index > r.column_z_index)) return false;
    if (r.fullscreen !== true || r.position !== "fixed" || r.edge_to_edge !== true) return false;
    if (r.width !== "100dvw" || r.height !== "100dvh") return false;
    if (!(r.z_index > r.nav_z_index)) return false;
    if (!r.hologram || r.hologram.transparent !== true || r.hologram.colorful !== true ||
        r.hologram.hatch_doors !== 2 || r.hologram.safe_area !== true) return false;
    if (!r.reveal || r.reveal.uncovers !== "fullscreen_single_face") return false;
    if (!Array.isArray(r.column_ids) || r.column_ids.length !== 3) return false;
    if (!r.reveal || r.reveal.on !== "hatch_open" || r.reveal.remove_after !== true) return false;
    if (r.pointer_events_after !== "none" || !(r.skip_target_px >= 44)) return false;
    if (r.once_per_session !== true || typeof r.session_key !== "string") return false;
    var c = r.ceremony;
    return !!c && c.ok === true && c.price === null && c.purchasable === false &&
      c.skip_allowed === true && Array.isArray(c.phases) && c.phase_count === 3 &&
      Array.isArray(c.stars) && c.star_count === c.stars.length;
  }
  function mount(doc, cfg, ceremonyApi) {
    if (!validBodyOpening(cfg)) throw new Error("bad_body_opening_response");
    var wrap = doc.getElementById(cfg.target_id);
    if (!wrap) return null;
    if (getComputedStyle(wrap).position === "static") wrap.style.position = "relative";
    var old = doc.querySelector("." + cfg.overlay_class);
    if (old) old.remove();
    var overlay = doc.createElement("div");
    overlay.className = cfg.overlay_class;
    overlay.setAttribute("aria-label", "Opening ceremony");
    overlay.setAttribute("data-fullscreen-ceremony", "true");
    overlay.style.cssText = "position:fixed;inset:0;width:100dvw;height:100dvh;overflow:hidden;" +
      "z-index:" + cfg.z_index + ";border-radius:0;" +
      "background:radial-gradient(90% 70% at 50% 42%,rgba(34,211,238,.16),transparent 60%)," +
      "radial-gradient(70% 60% at 18% 80%,rgba(167,139,250,.14),transparent 65%)," +
      "radial-gradient(70% 60% at 84% 16%,rgba(251,191,36,.10),transparent 65%);" +
      "backdrop-filter:blur(" + cfg.hologram.backdrop_blur_px + "px);" +
      "-webkit-backdrop-filter:blur(" + cfg.hologram.backdrop_blur_px + "px);" +
      "transition:opacity " + cfg.reveal.fade_ms + "ms ease,transform " + cfg.reveal.fade_ms + "ms ease";
    (doc.body || wrap).appendChild(overlay);
    var handle = ceremonyApi.mount(overlay, cfg.ceremony);
    var skip = overlay.querySelector("button");
    if (skip) {
      skip.textContent = cfg.skip_label_en || "Skip";
      skip.style.cssText = "position:absolute;right:calc(16px + env(safe-area-inset-right));" +
        "bottom:calc(92px + env(safe-area-inset-bottom));z-index:1;" +
        "min-width:" + cfg.skip_target_px + "px;min-height:" + cfg.skip_target_px + "px";
    }
    var label = overlay.querySelector(".cockpit-opening-ceremony-greeting");
    if (label) { label.textContent = cfg.greeting_en || label.textContent;
      label.style.cssText = "position:absolute;left:0;right:0;" +
        "bottom:calc(24px + env(safe-area-inset-bottom));text-align:center"; }
    var canvas = overlay.querySelector("canvas");
    if (canvas) canvas.style.cssText = "position:absolute;inset:0";
    var revealed = false;
    function reveal() {
      if (revealed) return; revealed = true;
      overlay.style.pointerEvents = cfg.pointer_events_after;
      overlay.style.opacity = "0";
      overlay.style.transform = "scale(" + cfg.reveal.scale_from + ")";
      overlay.setAttribute("data-ceremony", "revealed");
      setTimeout(function () { overlay.remove(); }, cfg.reveal.fade_ms);
    }
    var poll = setInterval(function () {
      if (handle.isDone()) { clearInterval(poll); reveal(); }
    }, 60);
    return { overlay: overlay, reveal: reveal,
      isRevealed: function () { return revealed; } };
  }
  async function load(doc, ceremonyApi, storage) {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch",
        method: "cockpit_body_opening",
        args: ["free", false, false, true, reduced] }),
    });
    var result = await res.json();
    result = result && result.ok === true && "result" in result ? result.result : result;
    if (!res.ok || !validBodyOpening(result)) throw new Error("bad_body_opening_response");
    if (storage && storage.getItem(result.session_key)) return null;
    var handle = mount(doc, result, ceremonyApi);
    if (handle && storage) storage.setItem(result.session_key, "1");
    return handle;
  }
  var api = { validBodyOpening: validBodyOpening, mount: mount, load: load };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.CockpitBodyOpening = api;
    document.addEventListener("DOMContentLoaded", function () {
      if (!window.CockpitOpeningCeremony) return;
      load(document, window.CockpitOpeningCeremony,
        window.sessionStorage).catch(function () {
        /* honest: control room stays usable, no fake ceremony */
      });
    });
  }
})();
