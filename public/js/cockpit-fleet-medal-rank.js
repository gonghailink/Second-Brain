// Cockpit fleet medal & rank client: rank insignia +
// medal wall from backend config only (fleet_medal_rank);
// tampered payloads rejected whole. price=null, not deployed.
(function () {
  "use strict";
  function validFleetMedal(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      return false;
    if (!r.rank || typeof r.rank.name_zh !== "string" || !r.rank.name_zh)
      return false;
    if (!Number.isInteger(r.rank.stars) || r.rank.stars < 1 || r.rank.stars > 5)
      return false;
    if (!Number.isInteger(r.score) || r.score < 0) return false;
    if (!Array.isArray(r.medals) || r.medals.length !== r.medal_count)
      return false;
    if (r.medals.filter(function (m) { return m.earned; }).length
        !== r.earned_medal_count) return false;
    return r.medals.every(function (m) {
      return m && typeof m.name_zh === "string" &&
        typeof m.earned === "boolean" &&
        m.progress >= 0 && m.progress <= m.target && m.target > 0;
    });
  }
  function mount(el, cfg) {
    if (!validFleetMedal(cfg)) throw new Error("bad_fleet_medal_response");
    var stars = "";
    for (var i = 0; i < cfg.rank.stars; i++) stars += "★";
    var bars = "";
    for (var j = 0; j < cfg.rank.bars; j++) bars += "▬";
    var medals = cfg.medals.map(function (m) {
      var lit = m.earned ? "opacity:1" : "opacity:.35;filter:grayscale(1)";
      return '<span title="' + m.desc_zh + " " + m.progress + "/" + m.target +
        '" style="display:inline-block;margin:4px;padding:6px 10px;' +
        "border:1px solid rgba(148,163,184,.4);border-radius:999px;" + lit +
        '">' + (m.earned ? "🏅" : "☆") + " " + m.name_zh + "</span>";
    }).join("");
    el.innerHTML =
      '<div style="padding:18px;color:var(--holo-slate-pale)">' +
      '<div style="font-size:28px;color:' + cfg.rank.color + '">' + stars +
      ' <span style="font-size:16px">' + bars + "</span></div>" +
      '<div style="font-size:22px;letter-spacing:.2em">' + cfg.rank.name_zh +
      "</div>" +
      '<div style="opacity:.8">' + cfg.summary_zh + "</div>" +
      (cfg.next_rank
        ? '<div style="opacity:.65">' + cfg.next_rank.guide_zh + "</div>" : "") +
      '<div style="margin-top:10px">' + medals + "</div></div>";
    return { shown: true, rank: cfg.rank.key };
  }
  var api = { validFleetMedal: validFleetMedal, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitFleetMedalRank = api;
})();
