// Cockpit five-face overview client (五面总览导航渲染).
// One entry over skill/data/creation/task/member faces;
// counts come from each face's backend single source, this
// client renders only. Malformed payload (non-null price,
// face count disagreeing, unknown face) refused whole.
(function () {
  "use strict";
  var FACES = ["skill", "data", "creation", "task", "member"];
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function validFace(f, i) {
    return f && f.face === FACES[i] && typeof f.label_zh === "string" &&
      typeof f.anchor === "string" && typeof f.available === "boolean" &&
      (f.available
        ? Number.isInteger(f.count) && f.count >= 0
        : f.count === null) &&
      Number.isInteger(f.attention) && f.attention >= 0;
  }
  function validOverview(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      return false;
    if (!Array.isArray(r.faces) || r.faces.length !== 5) return false;
    if (!r.faces.every(validFace)) return false;
    var avail = r.faces.filter(function (f) { return f.available; }).length;
    var attn = r.faces.reduce(function (a, f) { return a + f.attention; }, 0);
    return r.available_count === avail && r.attention_total === attn;
  }
  async function callFiveFaceOverview(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        column: "membership-switch", method: "five_face_overview", args: [],
      }),
    });
    var data = await res.json();
    var result = data && data.result;
    if (!res.ok || !validOverview(result))
      throw new Error("bad_five_face_overview_response");
    return result;
  }
  function renderFiveFaceOverview(r) {
    var rows = r.faces.map(function (f) {
      var count = f.available
        ? esc(f.count) + esc(f.count_zh) : "暂未接通";
      var attn = f.attention ? " · " + f.attention + "件待留意" : "";
      return "<li><a href=\"#" + esc(f.anchor) + "\">" + esc(f.label_zh) +
        "</a>：" + count + attn + "</li>";
    }).join("");
    return "<ul class=\"five-face-overview\"><li>" + esc(r.summary_zh) +
      "</li>" + rows + "</ul>";
  }
  function mount(host, msg) {
    callFiveFaceOverview(window.fetch.bind(window)).then(function (r) {
      host.innerHTML = renderFiveFaceOverview(r);
    }).catch(function () {
      if (msg) msg.textContent = "五面总览数据异常，已拦截显示，请稍后重试";
    });
  }
  var api = { callFiveFaceOverview: callFiveFaceOverview,
    renderFiveFaceOverview: renderFiveFaceOverview };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.FiveFaceOverview = api;
    var host = document.getElementById("cockpit-five-face-overview");
    if (host) mount(host, document.getElementById("cockpit-five-face-overview-msg"));
  }
})();
