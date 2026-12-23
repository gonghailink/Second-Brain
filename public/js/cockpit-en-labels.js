// English label unification client: main interface defaults
// to English; hardcoded Chinese cockpit labels are translated
// in place (text + aria-label/title/placeholder/alt) whenever
// locale is not zh. Glossary comes from backend
// cockpit_en_labels, tampered payloads rejected whole.
// Native language names in the selector stay native.
// price=null, not deployed.
(function () {
  "use strict";
  var ATTRS = ["aria-label", "title", "placeholder", "alt"];
  function validEnLabels(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (r.layer_name !== "en_labels" || r.target_id !== "cockpit-control-room") return false;
    if (r.apply_when_locale_not_zh !== true || r.observe_mutations !== true) return false;
    if (!Array.isArray(r.entries) || r.entry_count !== r.entries.length) return false;
    if (r.entry_count < 200) return false;
    for (var i = 0; i < r.entries.length; i++) {
      var e = r.entries[i];
      if (!Array.isArray(e) || e.length !== 2) return false;
      if (typeof e[0] !== "string" || typeof e[1] !== "string") return false;
      if (!/[\u4e00-\u9fff]/.test(e[0])) return false;
      if (/[\u4e00-\u9fff]/.test(e[1])) return false;
      if (i > 0 && r.entries[i - 1][0].length < e[0].length) return false;
    }
    return true;
  }
  function makeTranslator(entries) {
    return function translate(text) {
      if (!text || !/[\u4e00-\u9fff]/.test(text)) return text;
      var out = text;
      for (var i = 0; i < entries.length; i++) {
        if (out.indexOf(entries[i][0]) >= 0)
          out = out.split(entries[i][0]).join(" " + entries[i][1] + " ");
      }
      return out
        .replace(/，/g, ", ").replace(/。/g, ". ")
        .replace(/：/g, ": ").replace(/；/g, "; ")
        .replace(/、/g, ", ").replace(/（/g, " (").replace(/）/g, ")")
        .replace(/\s+/g, " ").replace(/\s+([,.:;)])/g, "$1")
        .trim();
    };
  }
  function inLanguageSelector(node) {
    var el = node.nodeType === 1 ? node : node.parentElement;
    return !!(el && el.closest && el.closest(
      "#locale-toggle, #setting-ui-language, [data-locale-val]"));
  }
  function applyTo(root, translate) {
    if (!root || inLanguageSelector(root)) return 0;
    var changed = 0;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentElement;
        if (!p || /^(SCRIPT|STYLE|TEXTAREA)$/.test(p.tagName))
          return NodeFilter.FILTER_REJECT;
        if (inLanguageSelector(n)) return NodeFilter.FILTER_REJECT;
        return /[\u4e00-\u9fff]/.test(n.nodeValue)
          ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      },
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (n) {
      var next = translate(n.nodeValue);
      if (next !== n.nodeValue) { n.nodeValue = next; changed++; }
    });
    var scope = root.nodeType === 1 ? root : document.body;
    if (scope && scope.querySelectorAll) {
      ATTRS.forEach(function (attr) {
        scope.querySelectorAll("[" + attr + "]").forEach(function (el) {
          if (inLanguageSelector(el)) return;
          var v = el.getAttribute(attr);
          if (v && /[\u4e00-\u9fff]/.test(v)) {
            var next = translate(v);
            if (next !== v) { el.setAttribute(attr, next); changed++; }
          }
        });
      });
    }
    return changed;
  }
  function locale() {
    try {
      if (typeof getLocale === "function") return getLocale();
    } catch (_) { /* fall through */ }
    return (document.documentElement.lang || "en").slice(0, 2);
  }
  function mount(doc, cfg) {
    if (!validEnLabels(cfg)) return null;
    if (locale() === "zh") return "zh-kept";
    var translate = makeTranslator(cfg.entries);
    var changed = applyTo(doc.body, translate);
    var pending = false;
    var observer = new MutationObserver(function () {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () {
        pending = false;
        observer.disconnect();
        applyTo(doc.body, translate);
        observer.observe(doc.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
      });
    });
    observer.observe(doc.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    doc.body.setAttribute("data-cockpit-en-labels", "on");
    return changed;
  }
  function load() {
    fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch",
        method: "cockpit_en_labels", args: [locale()] }),
    }).then(function (r) { return r.json(); })
      .then(function (cfg) { cfg = cfg && cfg.ok === true && "result" in cfg ? cfg.result : cfg; mount(document, cfg); })
      .catch(function () { /* labels keep organ defaults, never fake */ });
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { validEnLabels: validEnLabels, makeTranslator: makeTranslator };
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", load);
  } else { load(); }
})();
