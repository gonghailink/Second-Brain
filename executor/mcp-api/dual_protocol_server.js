'use strict';
/** dual_protocol_server.js — MCP/API双协议真跑一格(本地)
 * 掌舵人定版:MCP+API双协议插座——MCP给AI agent,API给程序/厂商;
 * 功能建一次多门面。本格:同一核心服务(会员执行器真账本)双门面真跑:
 *  ① MCP门面:JSON-RPC 2.0 over stdio(initialize/tools/list/tools/call)
 *  ② REST门面:HTTP 127.0.0.1(/api/users /api/activate /api/tools)
 * 两门面共用同一dispatch与同一账本,跨协议读写一致即证据。
 * 只本地:不联网外网、不部署、不接gw总线;凭证字段递归拒绝只报字段名;
 * matrix_social保留关由执行器开关派生压顶,双门面都开不了。 */
const http = require('http');
const path = require('path');
const executor = require('../membership_executor.js');

const LEDGER = process.env.DUAL_LEDGER ||
  path.join(__dirname, 'dual-ledger.json');

const TOOLS = [
  { name: 'brain_register_user', description: '注册免费档用户,基础开关真开落账本',
    inputSchema: { type: 'object', properties: {
      userId: { type: 'string' }, data: { type: 'object' } },
      required: ['userId'] } },
  { name: 'brain_activate_membership', description: '支付确认激活会员档,开关真开落账本',
    inputSchema: { type: 'object', properties: {
      userId: { type: 'string' }, tier: { type: 'string' },
      activationId: { type: 'string' }, orderId: { type: 'string' },
      startsAt: { type: 'string' }, expiresAt: { type: 'string' } },
      required: ['userId', 'tier', 'activationId'] } },
  { name: 'brain_get_user', description: '读用户档位/开关/配额/数据(账本真读)',
    inputSchema: { type: 'object', properties: {
      userId: { type: 'string' } }, required: ['userId'] } },
];

const CRED_RE = /(api[_-]?key|secret|token|password|credential|private[_-]?key)/i;
function findCredField(v, trail) {
  if (!v || typeof v !== 'object') return null;
  for (const [k, val] of Object.entries(v)) {
    if (CRED_RE.test(k)) return trail ? trail + '.' + k : k;
    const hit = findCredField(val, trail ? trail + '.' + k : k);
    if (hit) return hit;
  }
  return null;
}

/** 核心dispatch:双门面唯一入口,判定/执行全复用会员执行器,不另造。 */
function dispatch(tool, args) {
  args = args || {};
  const cred = findCredField(args, '');
  if (cred) return { ok: false, decision: 'stop',
    reason: 'credential_field_rejected', field: cred };
  const now = new Date().toISOString();
  if (tool === 'brain_register_user') {
    if (!args.userId) return { ok: false, decision: 'stop', reason: 'userId_required' };
    return executor.registerFree(LEDGER, args.userId, args.data || {}, now);
  }
  if (tool === 'brain_activate_membership') {
    return executor.activate(LEDGER, {
      userId: args.userId, tier: args.tier,
      activationId: args.activationId, orderId: args.orderId,
      event: 'payment_confirmed',
      startsAt: args.startsAt || now, expiresAt: args.expiresAt || null });
  }
  if (tool === 'brain_get_user') {
    const ledger = executor.loadLedger(LEDGER);
    const u = ledger.users[args.userId];
    if (!u) return { ok: false, decision: 'stop', reason: 'user_not_found' };
    return { ok: true, decision: 'found', user: executor.snapshot(u),
      switches: u.switches, history: u.history.map((h) => h.event) };
  }
  return { ok: false, decision: 'stop', reason: 'unknown_tool', tool };
}

/* ---------- MCP门面:JSON-RPC 2.0 over stdio ---------- */
function mcpHandle(msg) {
  const reply = (result) => ({ jsonrpc: '2.0', id: msg.id, result });
  const fail = (code, message) =>
    ({ jsonrpc: '2.0', id: msg.id, error: { code, message } });
  if (msg.method === 'initialize') return reply({
    protocolVersion: '2024-11-05',
    capabilities: { tools: {} },
    serverInfo: { name: 'nexus-brain-dual', version: '0.1.0' } });
  if (msg.method === 'notifications/initialized') return null;
  if (msg.method === 'tools/list') return reply({ tools: TOOLS });
  if (msg.method === 'tools/call') {
    const { name, arguments: args } = msg.params || {};
    if (!TOOLS.some((t) => t.name === name))
      return fail(-32602, 'unknown tool: ' + name);
    const r = dispatch(name, args);
    return reply({ content: [{ type: 'text', text: JSON.stringify(r) }],
      isError: !r.ok });
  }
  return fail(-32601, 'method not found: ' + msg.method);
}
function serveMcpStdio() {
  let buf = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', (chunk) => {
    buf += chunk;
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line) continue;
      let msg;
      try { msg = JSON.parse(line); } catch {
        process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null,
          error: { code: -32700, message: 'parse error' } }) + '\n');
        continue;
      }
      const out = mcpHandle(msg);
      if (out) process.stdout.write(JSON.stringify(out) + '\n');
    }
  });
}

/* ---------- REST门面:HTTP 127.0.0.1 ---------- */
function serveRest(port) {
  const routes = [
    ['GET', /^\/api\/tools$/, () => ({ ok: true, tools: TOOLS })],
    ['POST', /^\/api\/users$/, (b) =>
      dispatch('brain_register_user', b)],
    ['POST', /^\/api\/activate$/, (b) =>
      dispatch('brain_activate_membership', b)],
    ['GET', /^\/api\/users\/([^/]+)$/, (b, m) =>
      dispatch('brain_get_user', { userId: decodeURIComponent(m[1]) })],
  ];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      const send = (code, obj) => {
        res.writeHead(code, { 'content-type': 'application/json' });
        res.end(JSON.stringify(obj));
      };
      const url = req.url.split('?')[0];
      for (const [method, re, fn] of routes) {
        const m = url.match(re);
        if (req.method === method && m) {
          let parsed = {};
          if (body) {
            try { parsed = JSON.parse(body); }
            catch { return send(400, { ok: false, reason: 'bad_json' }); }
          }
          const r = fn(parsed, m);
          return send(r.ok ? 200 : 422, r);
        }
      }
      return send(404, { ok: false, reason: 'route_not_found', url });
    });
  });
  return new Promise((resolve) =>
    server.listen(port, '127.0.0.1', () => resolve(server)));
}

if (require.main === module) {
  const mode = process.argv[2];
  if (mode === 'mcp') serveMcpStdio();
  else if (mode === 'rest') {
    serveRest(Number(process.argv[3] || 0)).then((s) =>
      console.log('REST_LISTENING ' + s.address().port));
  } else { console.error('usage: dual_protocol_server.js mcp|rest [port]'); process.exit(2); }
}
module.exports = { dispatch, mcpHandle, serveRest, TOOLS, LEDGER };
