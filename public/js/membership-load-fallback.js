// Membership chip-wall dedupe + load-failure fallback.
// Visual acceptance 2026-12-23: chip wall rendered twice and dozens
// of sub-faces showed 加载失败 at once (empty brain / API down).
// Markup is now single-wall, but this guard keeps it that way at
// runtime: extra nav walls and duplicate chips are removed, and
// when >=3 sub-faces fail together they collapse into one summary
// with a retry instead of a wall of failure rows. Headings stay so
// nav anchors still land. price=null / undeployed unchanged.
(function () {
  "use strict";
  var FAIL_RE = /加载失败|暂(时)?不可用|已拦截显示/;
  var COLLAPSE_AT = 3;

  function isFailureText(text) {
    return FAIL_RE.test(String(text == null ? "" : text));
  }
  function dedupeHrefs(hrefs) {
    var seen = {}, out = [];
    (hrefs || []).forEach(function (h) {
      if (!seen[h]) { seen[h] = 1; out.push(h); }
    });
    return out;
  }
  function shouldCollapse(failedCount) {
    return failedCount >= COLLAPSE_AT;
  }

  function dedupeNav(doc) {
    var navs = doc.querySelectorAll(".cockpit-package-nav");
    var removed = 0;
    navs.forEach(function (nav, i) {
      if (i > 0) { nav.remove(); removed++; return; }
      var seen = {};
      nav.querySelectorAll("a[href]").forEach(function (a) {
        var href = a.getAttribute("href");
        if (seen[href]) { a.remove(); removed++; }
        else seen[href] = 1;
      });
    });
    return removed;
  }

  function collapseFailures(doc) {
    var wrap = doc.getElementById("cockpit-membership-packages-wrap");
    if (!wrap) return 0;
    var failed = [];
    wrap.querySelectorAll('div[id^="cockpit-membership-"]').forEach(function (div) {
      if (div.id === "membership-load-fallback-summary") return;
      if (isFailureText(div.textContent)) failed.push(div);
    });
    if (!shouldCollapse(failed.length)) return 0;
    failed.forEach(function (div) {
      div.style.display = "none";
      div.setAttribute("data-load-failed", "1");
      var msg = doc.getElementById(div.id + "-msg");
      if (msg) msg.style.display = "none";
    });
    var summary = doc.getElementById("membership-load-fallback-summary");
    if (!summary) {
      summary = doc.createElement("div");
      summary.id = "membership-load-fallback-summary";
      summary.setAttribute("role", "status");
      summary.setAttribute("aria-live", "polite");
      var nav = wrap.querySelector(".cockpit-package-nav");
      if (nav && nav.nextSibling) wrap.insertBefore(summary, nav.nextSibling);
      else wrap.insertBefore(summary, wrap.firstChild);
    }
    summary.innerHTML =
      '<div class="row"><span>会员区有 ' + failed.length +
      ' 个子面暂时加载失败，已收起不刷屏，稍后重试</span>' +
      '<button type="button" data-load-retry="1">重试</button></div>';
    var btn = summary.querySelector("[data-load-retry]");
    if (btn) btn.addEventListener("click", function () { location.reload(); });
    return failed.length;
  }

  function run(doc) {
    dedupeNav(doc);
    return collapseFailures(doc);
  }

  var api = {
    isFailureText: isFailureText,
    dedupeHrefs: dedupeHrefs,
    shouldCollapse: shouldCollapse,
    dedupeNav: dedupeNav,
    collapseFailures: collapseFailures,
    run: run,
    COLLAPSE_AT: COLLAPSE_AT,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.MembershipLoadFallback = api;
  if (typeof document !== "undefined") {
    var scheduled = false;
    var schedule = function () {
      if (scheduled) return;
      scheduled = true;
      setTimeout(function () { scheduled = false; run(document); }, 300);
    };
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", schedule);
    else schedule();
    var wrap = document.getElementById("cockpit-membership-packages-wrap");
    if (wrap && typeof MutationObserver !== "undefined")
      new MutationObserver(schedule).observe(wrap, {
        childList: true, subtree: true, characterData: true,
      });
  }
})();
