// Console-zero client: first cockpit script. Captures
// uncaught errors + unhandled rejections from every layer
// into named state (window.__cockpitNamedErrors + event),
// so the facade console stays clean while failures stay
// named, never silent. No console output. price=null.
(function () {
  if (typeof window === "undefined" || window.__consoleZero) return;
  window.__consoleZero = true;
  var named = window.__cockpitNamedErrors =
    window.__cockpitNamedErrors || [];
  function record(kind, message) {
    var entry = kind + ":" + String(message || "unknown").slice(0, 200);
    if (named.indexOf(entry) < 0) named.push(entry);
    try {
      window.dispatchEvent(new CustomEvent("cockpit:console-zero",
        { detail: { kind: kind, named: entry, count: named.length } }));
    } catch (e) { /* state already named */ }
    var room = document.getElementById("cockpit-control-room");
    if (room) room.setAttribute("data-console-zero",
      named.length ? "named:" + named.length : "clean");
  }
  window.__cockpitNameError = record;
  window.addEventListener("error", function (ev) {
    record("uncaught", ev && (ev.message ||
      (ev.error && ev.error.message)));
    if (ev && ev.preventDefault) ev.preventDefault();
  }, true);
  window.addEventListener("unhandledrejection", function (ev) {
    var r = ev && ev.reason;
    record("unhandled_rejection", r && (r.message || r));
    if (ev && ev.preventDefault) ev.preventDefault();
  });
  window.CockpitConsoleZero = {
    status: function () {
      return { console_zero: true, named_failures: named.slice(),
        named_count: named.length, silent: false };
    },
  };
})();
