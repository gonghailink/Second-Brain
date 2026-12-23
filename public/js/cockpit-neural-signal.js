// Neural signal chain client — DELETED (helmsman
// 2026-12-24 03:11: 金圈知识点也删). The flashing neuron
// rings beside the brain are gone; this client mounts
// nothing and rejects any payload that restores neurons,
// chains or rings. Knowledge points + association lines
// live in cockpit-knowledge-starmap. price=null.
(function () {
  "use strict";
  function valid(p) {
    return !!p && p.ok === true && p.price === null &&
      p.kind === "neural_signal_chain" &&
      p.deleted === true && p.rings === false &&
      Array.isArray(p.neurons) && p.neurons.length === 0 && p.neuron_count === 0 &&
      Array.isArray(p.synapses) && p.synapses.length === 0 &&
      Array.isArray(p.chains) && p.chains.length === 0 && p.chain_count === 0;
  }
  function mount(plan) {
    if (!valid(plan)) return null;
    return null; // deleted layer: no canvas, no rings
  }
  function boot() {
    var call = window.cockpitCall || window.__cockpitCall;
    if (typeof call !== "function") return;
    call("cockpit_neural_signal", ["luxury", true, false]).then(mount).catch(function () {});
  }
  if (typeof document !== "undefined" && document.addEventListener) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
    else boot();
  }
  if (typeof module !== "undefined") module.exports = { valid, mount };
})();
