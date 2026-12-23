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
  function update() {
    var lang = (document.documentElement.lang || "en").slice(0, 2);
    banner.textContent = lang === "zh" ? TEXT.zh : TEXT.en;
    banner.hidden = navigator.onLine !== false;
    banner.dataset.placement = "bottom_above_buttons";
    banner.dataset.titleClear = "true";
  }
  window.addEventListener("offline", update);
  window.addEventListener("online", update);
  if (window.MutationObserver) {
    new MutationObserver(update).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["lang"],
    });
  }
  update();
})();
