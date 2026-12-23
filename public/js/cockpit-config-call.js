// Shared cockpit config caller. Body layers (glow brain / bloom / neural
// signal / head parallax) boot via window.cockpitCall(method, args);
// nothing defined it, so those layers silently never mounted.
// Single source: POST /cockpit/api/call {column, method, args} -> cfg JSON.
(function () {
  if (typeof window === "undefined") return;
  if (typeof window.cockpitCall === "function") return;
  window.cockpitCall = function (method, args) {
    return fetch("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        column: "membership-switch",
        method: method,
        args: args || [],
      }),
    }).then(function (res) {
      if (!res.ok) throw new Error("cockpit_call_" + res.status);
      return res.json();
    }).then(function (j) {
      // Authed face wraps {result}; degraded face rides the
      // plan at top level. Visual clients mount the plan.
      return j && typeof j === "object" && "result" in j ? j.result : j;
    });
  };
})();
