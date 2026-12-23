// Cockpit lightup moment client （点亮时刻光效仪式渲染）.
// Renders backend fields only; malformed payload (non-null
// price, pending count disagreeing with moments, glow
// color not a hex literal) refused whole. Sound never
// auto-plays; reduced-motion renders a static glow.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function validFace(r) {
    if (!r || r.ok !== true || r.price !== null ||
        r.purchasable !== false) return false;
    if (typeof r.summary_zh !== "string" || !r.summary_zh)
      return false;
    if (!Array.isArray(r.pending) ||
        r.pending_count !== r.pending.length) return false;
    return r.pending.every(function (m) {
      return m && typeof m.moment_id === "string" && m.moment_id &&
        typeof m.headline_zh === "string" && m.headline_zh &&
        m.glow && /^#[0-9a-f]{6}$/i.test(m.glow.color || "") &&
        typeof m.glow.duration_ms === "number" &&
        m.glow.duration_ms > 0 && m.glow.sound === false;
    });
  }
  async function callFace(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({
        column: "membership-switch", method: "lightup_moment_face",
        args: [],
      }),
    });
    var r = await res.json();
    r = r && r.ok === true && "result" in r ? r.result : r;
    if (!validFace(r)) throw new Error("bad_lightup_response");
    return r;
  }
  function render(r) {
    var items = r.pending.map(function (m) {
      return "<li style=\"box-shadow:0 0 18px " + m.glow.color +
        ";border:1px solid " + m.glow.color +
        ";border-radius:12px;padding:10px;margin:6px 0\">" +
        esc(m.headline_zh) + "</li>";
    }).join("");
    return "<p>" + esc(r.summary_zh) + "</p>" +
      (items ? "<ul style=\"list-style:none;padding:0\">" +
        items + "</ul>" : "");
  }
  async function mount() {
    var host = document.getElementById("cockpit-membership-lightup");
    if (!host) return;
    try { host.innerHTML = render(await callFace(fetch)); }
    catch (e) { host.textContent = "点亮时刻暂不可用"; }
  }
  if (typeof document !== "undefined" &&
      document.readyState !== "loading") mount();
  else if (typeof document !== "undefined")
    document.addEventListener("DOMContentLoaded", mount);
  if (typeof module !== "undefined" && module.exports)
    module.exports = { validFace: validFace, render: render };
})();
