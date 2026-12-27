// Internal two-groups message render. Same-origin only; honest empty on failure.
(function () {
  function routeGroup(msg) {
    if (msg && (msg.group === 'daily' || msg.group === 'dev')) return msg.group;
    var text = String((msg && (msg.title || msg.body)) || '');
    if (text.indexOf('【日常群】') === 0) return 'daily';
    if (text.indexOf('【开发群】') === 0) return 'dev';
    return /开发|交付|施工|代码|验收/.test(text) ? 'dev' : 'daily';
  }
  function dedup(list) {
    var seen = {}, out = [];
    (list || []).forEach(function (m) {
      var id = m && m.id;
      if (!id || seen[id]) return;
      seen[id] = 1; out.push(m);
    });
    return out;
  }
  function renderInto(el, msgs) {
    if (!el) return 0;
    el.textContent = '';
    if (!msgs.length) { el.textContent = '暂无消息'; return 0; }
    msgs.forEach(function (m) {
      var row = document.createElement('div');
      row.textContent = String(m.from || '') + '：' + String(m.title || m.body || '');
      el.appendChild(row);
    });
    return msgs.length;
  }
  function loadGroups(fetchFn, doc) {
    fetchFn = fetchFn || fetch; doc = doc || document;
    return fetchFn('/cockpit/api/groups/messages', { credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error('bad'); return r.json(); })
      .then(function (data) {
        var msgs = dedup(data && data.messages);
        var daily = msgs.filter(function (m) { return routeGroup(m) === 'daily'; });
        var dev = msgs.filter(function (m) { return routeGroup(m) === 'dev'; });
        return {
          daily: renderInto(doc.getElementById('daily-group-msgs'), daily),
          dev: renderInto(doc.getElementById('dev-group-msgs'), dev),
        };
      })
      .catch(function () {
        renderInto(doc.getElementById('daily-group-msgs'), []);
        renderInto(doc.getElementById('dev-group-msgs'), []);
        return { daily: 0, dev: 0, honestEmpty: true };
      });
  }
  if (typeof module !== 'undefined') module.exports = { routeGroup, dedup, loadGroups };
  if (typeof document !== 'undefined' && document.getElementById('daily-group-msgs')) loadGroups();
})();
