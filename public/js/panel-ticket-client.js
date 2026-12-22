// Panel frontend ticket client (2026-12-22, panel + membership + bus).
// POST /cockpit/api/gw-ticket (mother session cookie + membership can_use
// lighting) mints a 5-min HMAC capability ticket server-side; this client
// keeps it in memory only (never localStorage/sessionStorage/cookie),
// refreshes 30s before expiry, single-flights parallel fetches, and calls
// gw {gw_base}/{id}/{method} with the header named by the ticket response.
// Fail-closed: no ticket = no engine call; locked nodes are refused in the
// UI without a request (gw still 403s if forced); 503 ticket_channel_closed
// (secret not injected) renders as an error, never as success.
// The panel holds no secret; gw calls send no cookies (ticket header only).
(function (global) {
  'use strict';
  var TICKET_ENDPOINT = '/cockpit/api/gw-ticket';
  var REFRESH_MARGIN_MS = 30000;

  function TicketError(code, status) {
    var e = new Error(code);
    e.name = 'TicketError'; e.code = code; e.status = status;
    return e;
  }

  function createTicketClient(opts) {
    opts = opts || {};
    var fetchImpl = opts.fetchImpl || global.fetch.bind(global);
    var now = opts.now || function () { return Date.now(); };
    var ticketEndpoint = opts.ticketEndpoint || TICKET_ENDPOINT;
    var cached = null; // {ticket,exp,role,lit:Set,withheld:Map,gwBase,header}
    var inflight = null;

    function fetchTicket() {
      return fetchImpl(ticketEndpoint, {
        method: 'POST', credentials: 'same-origin',
        headers: { accept: 'application/json', 'content-type': 'application/json' },
        body: '{}',
      }).then(function (res) {
        return res.json().catch(function () { return null; }).then(function (data) {
          if (!res.ok || !data || data.ok !== true ||
              typeof data.ticket !== 'string' || typeof data.exp !== 'number' ||
              typeof data.gw_base !== 'string' || !/^https:\/\//.test(data.gw_base)) {
            cached = null;
            throw TicketError((data && data.error) || ('ticket_http_' + res.status), res.status);
          }
          cached = {
            ticket: data.ticket, exp: data.exp, role: data.role,
            lit: new Set(data.lit || []),
            withheld: new Map((data.withheld || []).map(function (w) { return [w.id, w.reason]; })),
            gwBase: data.gw_base.replace(/\/+$/, ''),
            header: data.header || 'x-capability-ticket',
          };
          return cached;
        });
      });
    }

    function ensureTicket(force) {
      if (!force && cached && cached.exp - now() > REFRESH_MARGIN_MS) {
        return Promise.resolve(cached);
      }
      if (!inflight) {
        inflight = fetchTicket().then(
          function (t) { inflight = null; return t; },
          function (e) { inflight = null; throw e; });
      }
      return inflight;
    }

    function nodeState(id) {
      if (!cached) return { state: 'unknown' };
      if (cached.lit.has(id)) return { state: 'lit' };
      return { state: 'locked', reason: cached.withheld.get(id) || 'not_lit' };
    }

    function callEngine(id, method, args) {
      function doCall(t) {
        var headers = { 'content-type': 'application/json' };
        headers[t.header] = t.ticket;
        return fetchImpl(t.gwBase + '/' + id + '/' + method, {
          method: 'POST', credentials: 'omit', headers: headers,
          body: JSON.stringify(args || {}),
        });
      }
      function locked(t) {
        return TicketError('node_locked:' + (t.withheld.get(id) || 'not_lit'), 403);
      }
      return ensureTicket(false).then(function (t) {
        if (!t.lit.has(id)) throw locked(t);
        return doCall(t).then(function (res) {
          if (res.status !== 401) return res;
          // Expired mid-flight: refetch once, retry once, never loop.
          return ensureTicket(true).then(function (t2) {
            if (!t2.lit.has(id)) throw locked(t2);
            return doCall(t2);
          });
        });
      }).then(function (res) {
        return res.json().catch(function () { return null; }).then(function (data) {
          if (!res.ok || !data || data.ok !== true) {
            throw TicketError((data && data.error) || ('engine_http_' + res.status), res.status);
          }
          return data;
        });
      });
    }

    return {
      ensureTicket: ensureTicket, callEngine: callEngine, nodeState: nodeState,
      peek: function () { return cached; },
      clear: function () { cached = null; },
    };
  }

  global.PanelTicketClient = {
    createTicketClient: createTicketClient,
    TicketError: TicketError,
    TICKET_ENDPOINT: TICKET_ENDPOINT,
    REFRESH_MARGIN_MS: REFRESH_MARGIN_MS,
  };
})(typeof window !== 'undefined' ? window : globalThis);
