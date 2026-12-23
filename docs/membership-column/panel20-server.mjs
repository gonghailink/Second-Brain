// 面板线：20节点真数据接会员后端（本地半枝，未部署）。
// GET /cockpit/api/panel 的每节点 state 由会员后端 can_use 真算
// (entitlement_grants 真表)，不再用 fixture 静态 ui 状态冒充亮灯。
// 节点注册表源 mother-panel/panel-data.json（20节点 A17/B3）；
// ui 口径按 UI 后端注入 20/20 入仓口径覆盖并明标 ui_source。
// POST /cockpit/api/call 透传会员后端（grant/revoke 后面板即变）。
// 本地 session 头模拟母体 session；生产须真 session+gw票，price=null。
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { createBackend } from './membership-backend.mjs';

const registry = JSON.parse(readFileSync(new URL('./panel-data.json', import.meta.url), 'utf8'));

// 节点 -> 会员门映射。basic 免费 / advanced 开关 / team_only 团队面 /
// platform_off 平台总关（含管理员，OFF_RESERVED）。
export const NODE_GATES = {
  'admin-superset': { gate: 'team_only' },
  'audit': { gate: 'team_only' },
  'auth': { gate: 'basic' },
  'backup': { gate: 'team_only' },
  'brain-article': { gate: 'basic', feature: 'brain_navigate' },
  'call-placeholder': { gate: 'platform_off' },
  'chart': { gate: 'basic', feature: 'chart_basic', advanced_feature: 'advanced_charts' },
  'collab-chat': { gate: 'basic' },
  'collection': { gate: 'team_only' },
  'data-sale': { gate: 'advanced', feature: 'data_sale' },
  'developer-ecosystem': { gate: 'team_only' },
  'erp': { gate: 'team_only' },
  'guanshi': { gate: 'team_only' },
  'health': { gate: 'team_only' },
  'junshi': { gate: 'team_only' },
  'matrix-social': { gate: 'advanced', feature: 'matrix_social' },
  'membership-switch': { gate: 'basic' },
  'notification': { gate: 'basic' },
  'semantic-column': { gate: 'basic' },
  'user-data-sovereignty': { gate: 'basic' },
};

export function nodeState(backend, session, node) {
  const g = NODE_GATES[node.id];
  if (!g) return { state: 'unknown_gate', reason: 'gate_not_registered' };
  if (g.gate === 'platform_off') return { state: 'platform_off', reason: 'OFF_RESERVED' };
  if (g.gate === 'team_only') {
    return session.role === 'admin' || session.role === 'team'
      ? { state: 'lit', reason: session.role === 'admin' ? 'admin_superset' : 'team' }
      : { state: 'team_only', reason: 'team_admin_only' };
  }
  if (g.feature) {
    const r = backend.methods.can_use(session, g.feature);
    const out = { state: r.allowed ? 'lit' : 'locked', reason: r.reason || r.tier, feature: g.feature, membership_tier: r.tier || null };
    if (g.advanced_feature) {
      const a = backend.methods.can_use(session, g.advanced_feature);
      out.advanced = { feature: g.advanced_feature, state: a.allowed ? 'lit' : 'locked', reason: a.reason || a.tier };
    }
    return out;
  }
  return { state: 'lit', reason: 'basic_free' };
}

export function buildPanel(backend, session) {
  const nodes = registry.nodes.map((n) => ({
    id: n.id, kind: n.kind, tier: n.tier, route: n.route,
    ui: 'injected', ui_source: 'ui_backend_injected_20_of_20_repo_calibre',
    gate: NODE_GATES[n.id]?.gate ?? 'unknown',
    ...nodeState(backend, session, n),
  }));
  const count = (s) => nodes.filter((n) => n.state === s).length;
  return {
    ok: true, panel: 'mother_20_nodes', role: session.role, user_id: session.userId,
    summary: {
      modules: nodes.length,
      a_bus: nodes.filter((n) => n.tier === 'A_bus').length,
      b_isolated: nodes.filter((n) => n.tier === 'B_isolated_execution').length,
      ui_injected: nodes.filter((n) => n.ui === 'injected').length, ui_503: 0,
      lit: count('lit'), locked: count('locked'),
      team_only: count('team_only'), platform_off: count('platform_off'),
      deployed: 0, gw_production: '0/20', price: null,
    },
    membership: backend.methods.panel(session),
    nodes,
    contract: 'panel_no_direct_db_no_keys_membership_backend_can_use',
  };
}

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const STATE_ZH = { lit: '已点亮', locked: '未开通', team_only: '团队面', platform_off: '平台总关' };

export function renderPanel20(data) {
  if (!data || data.ok !== true || !Array.isArray(data.nodes) || data.nodes.length !== 20) {
    return '<section class="panel-error" role="alert">母体面板数据不可用（fail-closed）</section>';
  }
  const s = data.summary;
  const cards = data.nodes.map((n) => `
    <article class="organ ${n.tier === 'A_bus' ? 'tier-a' : 'tier-b'} state-${esc(n.state)}" data-id="${esc(n.id)}" data-state="${esc(n.state)}">
      <header><h3>${esc(n.id)}</h3><span class="state">${esc(STATE_ZH[n.state] || n.state)}</span></header>
      <p>${esc(n.kind)} · ${esc(n.tier)} · ${esc(n.gate)}${n.feature ? ` · ${esc(n.feature)}` : ''}</p>
      <code>${esc(n.route)}</code>
    </article>`).join('');
  return `<section class="mother-panel"><h2>母体面板 · 引擎器官图</h2>
    <p class="summary">器官 ${s.modules} · A总线内 ${s.a_bus} · B防爆舱 ${s.b_isolated} · UI已注入 ${s.ui_injected} · UI 503 ${s.ui_503} · 已点亮 ${s.lit} · 未开通 ${s.locked} · 团队面 ${s.team_only} · 平台总关 ${s.platform_off}</p>
    <p class="contract">节点亮/锁由会员后端 can_use 真算 · 面板不直连DB · 面板不持钥匙 · price null</p>
    <nav class="panel-nav"><a href="#membership" data-entry="membership-management">会员管理</a></nav>
    <div class="organ-grid">${cards}</div></section>`;
}

export function createServer(backend = createBackend()) {
  return http.createServer(async (req, res) => {
    const send = (code, obj, type = 'application/json') => {
      res.writeHead(code, { 'content-type': type });
      res.end(type === 'application/json' ? JSON.stringify(obj) : obj);
    };
    const session = { userId: req.headers['x-session-user'] || '', role: req.headers['x-session-role'] || 'public' };
    if (!session.userId) return send(401, { ok: false, reason: 'no_session' });
    if (req.method === 'GET' && req.url === '/cockpit/api/panel') return send(200, buildPanel(backend, session));
    if (req.method === 'GET' && req.url === '/cockpit/panel.html') {
      return send(200, `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>母体面板</title>${renderPanel20(buildPanel(backend, session))}`, 'text/html; charset=utf-8');
    }
    if (req.method === 'POST' && req.url === '/cockpit/api/call') {
      let raw = ''; for await (const c of req) raw += c;
      let body; try { body = JSON.parse(raw); } catch { return send(400, { ok: false, reason: 'bad_json' }); }
      if (body.column !== 'membership-switch' || !backend.methods[body.method]) return send(404, { ok: false, reason: 'unknown_method' });
      try { return send(200, { ok: true, result: backend.methods[body.method](session, ...(body.args || [])) }); }
      catch (e) { return send(500, { ok: false, reason: String(e.message || e) }); }
    }
    return send(404, { ok: false, reason: 'not_found' });
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT || 8792);
  createServer().listen(port, () => console.log(`panel-20nodes membership local on :${port}`));
}
