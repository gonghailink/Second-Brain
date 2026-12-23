// Endpoint guard client: wraps fetch once. A wrong known
// address is rewritten to the real route and NAMED in
// named state + cockpit:endpoint-guard event; an unknown
// same-origin /api path is named, never silent.
(function () {
  if (typeof window === "undefined" || window.__endpointGuard) return;
  window.__endpointGuard = true;
  var BANNED = {}; BANNED["/api/" + "cockpit-ui"] = "/cockpit/api/call"; BANNED["/api/ui"] = "/cockpit/api/call"; BANNED["/cockpit-ui"] = "/cockpit/api/call";
  var base = window.fetch || (typeof fetch !== "undefined" ? fetch : null);
  if (!base) { window.__endpointGuard = false; return; }
  var orig = base.bind(window);
  function name(kind, path) {
    if (window.__cockpitNameError)
      window.__cockpitNameError("endpoint_guard", kind + ":" + path);
    try { window.dispatchEvent(new CustomEvent("cockpit:endpoint-guard", { detail: { kind: kind, path: path } })); } catch (e) {}
  }
  var wrapped = function (input, init) {
    try {
      var url = typeof input === "string" ? input : (input && input.url) || "";
      var path = url.split("?")[0];
      if (BANNED[path]) {
        name("endpoint_wrong_rewritten", path);
        var fixed = BANNED[path] + (url.indexOf("?") >= 0 ? url.slice(url.indexOf("?")) : "");
        return orig(fixed, init);
      }
      if (/^\/api\//.test(path)) name("endpoint_unknown", path);
    } catch (e) { /* guard never blocks the cockpit */ }
    return orig(input, init);
  };
  window.fetch = wrapped;
  try { if (typeof globalThis !== "undefined" && globalThis.fetch === base) globalThis.fetch = wrapped; } catch (e) {}
})();
