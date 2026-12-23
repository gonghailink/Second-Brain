// Shared cockpit config caller + one-page call coalescing/cache.
// A page load fires ~53 visual-layer POSTs; the 60/min brake then
// blocked the page itself (429). Fix: intercept POST
// /cockpit/api/call, coalesce calls arriving within 30ms into ONE
// /cockpit/api/batch, dedupe identical in-flight calls, and cache
// visual-config (cockpit_*) answers 60s. State-changing methods are
// never cached; batch order is preserved server-side. Batch failure
// falls back to individual calls so an old server still works.
(function () {
  if (typeof window === "undefined") return;
  if (window.__cockpitCoalesce) return;
  window.__cockpitCoalesce = true;
  var nativeFetch = window.fetch.bind(window);
  var WINDOW_MS = 30;
  var BATCH_MAX = 64; // server COCKPIT_BATCH_MAX_CALLS; page fires ~143
  var CACHE_TTL_MS = 60000;
  var cache = {};
  var inflight = {};
  var queue = [];
  var timer = null;
  function keyOf(call) {
    return call.column + "|" + call.method + "|" + JSON.stringify(call.args || []);
  }
  function cacheable(call) {
    return typeof call.method === "string" && call.method.indexOf("cockpit_") === 0;
  }
  function toResponse(out) {
    return new Response(JSON.stringify(out.body), {
      status: out.status,
      headers: { "content-type": "application/json" },
    });
  }
  function single(call) {
    return nativeFetch("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(call),
    }).then(function (res) {
      return res.json().catch(function () { return { ok: false }; })
        .then(function (body) { return { status: res.status, body: body }; });
    });
  }
  function flush() {
    timer = null;
    var batch = queue;
    queue = [];
    if (!batch.length) return;
    // Chunk: one page load queues ~143 calls; a single oversized
    // batch was refused 400 and fell back to ~143 singles, which
    // tripped the 60/min brake (429) and unmounted visual layers.
    for (var i = 0; i < batch.length; i += BATCH_MAX) {
      sendChunk(batch.slice(i, i + BATCH_MAX));
    }
  }
  function sendChunk(batch) {
    nativeFetch("/cockpit/api/batch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ calls: batch.map(function (e) { return e.call; }) }),
    }).then(function (res) {
      if (!res.ok) throw new Error("batch_" + res.status);
      return res.json();
    }).then(function (j) {
      if (!j || !Array.isArray(j.results) || j.results.length !== batch.length) {
        throw new Error("batch_shape");
      }
      batch.forEach(function (e, i) { e.resolve(j.results[i]); });
    }).catch(function (err) {
      // No single-call storm on failure (that re-creates the 429):
      // only tiny chunks fall back singly (old-server compat);
      // larger chunks resolve per-item so layers use local fallback.
      if (batch.length <= 4) {
        batch.forEach(function (e) { single(e.call).then(e.resolve, e.reject); });
      } else {
        batch.forEach(function (e) {
          e.resolve({ status: 503, body: { ok: false, error: "batch_failed" } });
        });
      }
    });
  }
  function callApi(call) {
    var key = keyOf(call);
    if (cacheable(call)) {
      var hit = cache[key];
      if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
        return Promise.resolve({ status: hit.status, body: hit.body });
      }
      if (inflight[key]) return inflight[key];
    }
    var p = new Promise(function (resolve, reject) {
      queue.push({ call: call, resolve: resolve, reject: reject });
      if (!timer) timer = setTimeout(flush, WINDOW_MS);
    });
    if (cacheable(call)) {
      inflight[key] = p;
      p.then(function (out) {
        delete inflight[key];
        if (out.status === 200) {
          cache[key] = { at: Date.now(), status: out.status, body: out.body };
        }
      }, function () { delete inflight[key]; });
    }
    return p;
  }
  window.fetch = function (input, init) {
    try {
      var url = typeof input === "string" ? input : input && input.url;
      var method = (init && init.method) ||
        (typeof input !== "string" && input && input.method) || "GET";
      var body = init && init.body;
      if (url && url.indexOf("/cockpit/api/call") !== -1 &&
          String(method).toUpperCase() === "POST" &&
          typeof body === "string") {
        var call = JSON.parse(body);
        if (call && typeof call.method === "string") {
          return callApi({
            column: call.column || "membership-switch",
            method: call.method,
            args: call.args || [],
          }).then(toResponse);
        }
      }
    } catch (e) { /* fall through to native */ }
    return nativeFetch(input, init);
  };
  if (typeof window.cockpitCall !== "function") {
    window.cockpitCall = function (method, args) {
      return callApi({
        column: "membership-switch",
        method: method,
        args: args || [],
      }).then(function (out) {
        if (out.status < 200 || out.status >= 300) {
          throw new Error("cockpit_call_" + out.status);
        }
        var j = out.body;
        return j && typeof j === "object" && "result" in j ? j.result : j;
      });
    };
  }
})();
