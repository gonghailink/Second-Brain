// Cockpit offline banner: SW deliberately does not cache
// (stale-shell guard), so offline only shows an honest
// banner; it clears itself when the connection returns.
// Main interface defaults to English; Chinese text only
// when locale is zh. No caching, no polling, no storage.
(function () {
  var banner = document.getElementById("cockpit-offline");
  if (!banner) return;
  var TEXT = {
    en: "Offline · Data may not be up to date; this banner clears when the connection returns",
    zh: "离线中 · 数据可能不是最新，恢复连接后自动收起",
  };
  // Dock above the real button row, measured live: the row
  // wraps (mobile bottom:76 + two 44px rows = top at 172px),
  // so any fixed CSS offset can sink into the buttons.
  function dock() {
    var row = document.querySelector(".cockpit-panel-buttons");
    if (!row || !window.innerHeight) return;
    var rect = row.getBoundingClientRect();
    if (!rect || rect.height === 0) return;
    var gap = 12;
    var bottom = Math.round(window.innerHeight - rect.top + gap);
    if (bottom > 0) {
      banner.style.bottom = bottom + "px";
      banner.dataset.buttonsClear = "true";
      banner.dataset.buttonsGap = String(gap);
    }
  }
  function update() {
    var lang = (document.documentElement.lang || "en").slice(0, 2);
    banner.textContent = lang === "zh" ? TEXT.zh : TEXT.en;
    banner.hidden = navigator.onLine !== false;
    banner.dataset.placement = "bottom_above_buttons";
    banner.dataset.titleClear = "true";
    dock();
  }
  window.addEventListener("offline", update);
  window.addEventListener("online", update);
  window.addEventListener("resize", dock);
  window.addEventListener("orientationchange", dock);
  if (window.MutationObserver) {
    new MutationObserver(update).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["lang"],
    });
  }
  update();
})();
