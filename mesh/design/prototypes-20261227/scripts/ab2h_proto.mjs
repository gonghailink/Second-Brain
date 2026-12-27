#!/usr/bin/env node
// AB2H 多AI/真人群聊本地样机纯逻辑（无网络、无存储、不建真群、不接外部平台）
// 定版: James 2026-12-14 AB2H图纸; 2026-12-19 矩阵社交开关默认关、高级功能;
//       entitlement.js:46 matrix_social reservedOff=true 全关含管理员(开关面优先);
//       内部两群(日常/开发)与 AB2H 用户侧社交群账号面分离,不混群不串权限;
//       外部桥(微信等)只作入口,不露 gw 总线/内部账本/会员面。
// 本样机只验判定逻辑,不部署、不接总线、不收费 sellable=0 price=null。

export const MEMBER_KINDS = new Set(['human', 'team_ai', 'user_ai', 'third_ai', 'engine']);
export const FORBIDDEN_ACTIONS = new Set([
  'money', 'membership_write', 'credential', 'external_send', 'delete',
  'sell_strategist_api', 'expose_bus',
]);
// 出站白名单: 外部桥只许带这些字段, 其余一律 scrub
export const OUTBOUND_FIELDS = ['id', 'groupId', 'authorId', 'authorKind', 'isAI', 'text', 'ts', 'mentions'];
const INTERNAL_KEYS = new Set([
  'ledger', 'bus', 'gw', 'gateway', 'credential', 'credentials', 'token', 'key',
  'membership', 'tier', 'internalNote', 'systemPrompt', 'switchState', 'audit',
  'price', 'sellable', 'ownerInternalId',
]);

export function createGroup({ id, ownerId, memberCap = 50, msgQuotaPerMember = 100 } = {}) {
  if (!id || !ownerId) throw new Error('id/ownerId required');
  return {
    id, ownerId, kind: 'ab2h_social',
    switch: 'off',            // 默认关 fail-closed, 用户开才生效
    reservedOff: true,        // 矩阵社交 reservedOff: 全关含管理员/群主, 开关面优先
    members: new Map(),       // AB2H 账号面独立名单, 与内部两群不共享
    memberCap, msgQuotaPerMember,
    msgCount: new Map(),
    price: null, sellable: 0, charging: false,
  };
}

// 入群: 添加制申请确认。内部两群成员身份不自动入 AB2H, 必须显式申请+批准。
export function applyJoin(group, member) {
  if (!member?.id || !MEMBER_KINDS.has(member.kind)) return { ok: false, reason: 'unknown_kind' };
  if (group.members.has(member.id)) return { ok: false, reason: 'already_member' };
  if (group.members.size >= group.memberCap) return { ok: false, reason: 'member_cap_full' };
  group.members.set(member.id, {
    id: member.id, kind: member.kind,
    isAI: member.kind !== 'human',   // AI 必须标明是 AI, 不冒充真人
    status: 'pending',
    internalGroupMember: Boolean(member.internalGroupMember), // 仅记录, 不产生任何 AB2H 权限
  });
  return { ok: true, reason: 'pending_approval' };
}

export function approveJoin(group, memberId, approverId) {
  const m = group.members.get(memberId);
  if (!m) return { ok: false, reason: 'not_applied' }; // 未申请(哪怕内部群成员)不可直接批准入群
  if (approverId !== group.ownerId) return { ok: false, reason: 'not_owner' };
  m.status = 'approved';
  return { ok: true, reason: 'approved' };
}

// 发言判定: 闸序 reservedOff -> switch -> 成员/批准 -> 禁区 -> 第三方受限 -> @闸 -> 配额
export function canSpeak(group, memberId, { mentions = [], action = 'chat' } = {}) {
  if (group.reservedOff) return { ok: false, reason: 'reserved_off' }; // 含群主/管理员全拒
  if (group.switch !== 'on') return { ok: false, reason: 'switch_off' };
  const m = group.members.get(memberId);
  if (!m) return { ok: false, reason: 'not_member' }; // 内部群成员未入 AB2H 同样拒
  if (m.status !== 'approved') return { ok: false, reason: 'not_approved' };
  if (FORBIDDEN_ACTIONS.has(action)) return { ok: false, reason: 'forbidden' };
  if (m.kind === 'third_ai' && ['dispatch', 'read_kb_out_of_scope'].includes(action)) {
    return { ok: false, reason: 'third_ai_restricted' };
  }
  if (m.isAI && !mentions.includes(memberId) && !['report_p0', 'report_p1'].includes(action)) {
    return { ok: false, reason: 'not_mentioned_watch_only' };
  }
  if ((group.msgCount.get(memberId) || 0) >= group.msgQuotaPerMember) {
    return { ok: false, reason: 'msg_quota_exceeded' };
  }
  return { ok: true, reason: 'ok' };
}

export function postMessage(group, memberId, { id, text, ts, mentions = [], action = 'chat', ...internal } = {}) {
  const gate = canSpeak(group, memberId, { mentions, action });
  if (!gate.ok) return { ok: false, reason: gate.reason };
  if (!text) return { ok: false, reason: 'empty_text' };
  const m = group.members.get(memberId);
  group.msgCount.set(memberId, (group.msgCount.get(memberId) || 0) + 1);
  const msg = {
    id: id || `m${group.msgCount.get(memberId)}`, groupId: group.id,
    authorId: memberId, authorKind: m.kind, isAI: m.isAI,
    text, ts: ts || null, mentions: [...mentions], ...internal,
  };
  return { ok: true, reason: 'ok', message: msg, outbound: scrubOutbound(msg) };
}

// 外部桥出站 scrub: 白名单字段 + 递归剔内部键, 内部面永不外露
export function scrubOutbound(msg) {
  const out = {};
  let scrubbed = 0;
  for (const [k, v] of Object.entries(msg || {})) {
    if (!OUTBOUND_FIELDS.includes(k) || INTERNAL_KEYS.has(k)) { scrubbed++; continue; }
    out[k] = v;
  }
  return { ...out, _scrubbed: scrubbed };
}

export function quotaState(group) {
  return {
    members: group.members.size, memberCap: group.memberCap,
    approved: [...group.members.values()].filter((m) => m.status === 'approved').length,
    msgQuotaPerMember: group.msgQuotaPerMember,
    price: group.price, sellable: group.sellable, charging: group.charging,
  };
}

function selftest() {
  let pass = 0; const fails = [];
  const eq = (name, got, want) => {
    if (JSON.stringify(got) === JSON.stringify(want)) pass++;
    else fails.push(`${name}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
  };
  const g = createGroup({ id: 'g1', ownerId: 'owner', memberCap: 3, msgQuotaPerMember: 2 });
  eq('default switch off', g.switch, 'off');
  eq('default reservedOff', g.reservedOff, true);
  eq('price null sellable0', [g.price, g.sellable, g.charging], [null, 0, false]);
  // 账号面分离: 内部群成员不自动入 AB2H
  eq('internal member not auto member', canSpeak(g, 'liudi', {}).reason, 'reserved_off');
  g.reservedOff = false;
  eq('switch off rejects owner', canSpeak(g, 'owner', {}).reason, 'switch_off');
  g.switch = 'on';
  eq('internal member still not member', canSpeak(g, 'liudi', {}).reason, 'not_member');
  eq('approve without apply rejected', approveJoin(g, 'liudi', 'owner').reason, 'not_applied');
  eq('apply human', applyJoin(g, { id: 'owner', kind: 'human' }).reason, 'pending_approval');
  eq('apply team_ai internal', applyJoin(g, { id: 'liudi', kind: 'team_ai', internalGroupMember: true }).ok, true);
  eq('apply third_ai', applyJoin(g, { id: 'ext1', kind: 'third_ai' }).ok, true);
  eq('member cap full', applyJoin(g, { id: 'extra', kind: 'human' }).reason, 'member_cap_full');
  eq('unknown kind rejected', applyJoin(g, { id: 'x', kind: 'bot' }).reason, 'unknown_kind');
  eq('pending cannot speak', canSpeak(g, 'liudi', { mentions: ['liudi'] }).reason, 'not_approved');
  eq('non-owner cannot approve', approveJoin(g, 'liudi', 'ext1').reason, 'not_owner');
  approveJoin(g, 'owner', 'owner'); approveJoin(g, 'liudi', 'owner'); approveJoin(g, 'ext1', 'owner');
  eq('ai labelled', g.members.get('liudi').isAI, true);
  eq('human speaks', canSpeak(g, 'owner', {}).ok, true);
  eq('ai not mentioned watch only', canSpeak(g, 'liudi', {}).reason, 'not_mentioned_watch_only');
  eq('ai mentioned speaks', canSpeak(g, 'liudi', { mentions: ['liudi'] }).ok, true);
  eq('ai P0 proactive', canSpeak(g, 'liudi', { action: 'report_p0' }).ok, true);
  eq('third_ai dispatch restricted', canSpeak(g, 'ext1', { mentions: ['ext1'], action: 'dispatch' }).reason, 'third_ai_restricted');
  eq('money forbidden', canSpeak(g, 'owner', { action: 'money' }).reason, 'forbidden');
  eq('expose_bus forbidden', canSpeak(g, 'owner', { action: 'expose_bus' }).reason, 'forbidden');
  // reservedOff 全拒含群主
  g.reservedOff = true;
  eq('reservedOff rejects owner', canSpeak(g, 'owner', {}).reason, 'reserved_off');
  eq('reservedOff rejects ai mentioned', canSpeak(g, 'liudi', { mentions: ['liudi'] }).reason, 'reserved_off');
  g.reservedOff = false;
  // 出站 scrub
  const posted = postMessage(g, 'owner', {
    id: 'm1', text: 'hi', ts: '2026-12-27T07:50:00+08:00',
    ledger: 'secret-ledger', gw: 'bus-host', credential: 'nope', internalNote: 'x', tier: 'advanced',
  });
  eq('post ok', posted.ok, true);
  eq('outbound scrubbed count', posted.outbound._scrubbed, 5);
  eq('outbound no internal keys', Object.keys(posted.outbound).filter((k) => INTERNAL_KEYS.has(k)), []);
  eq('outbound keeps text', posted.outbound.text, 'hi');
  // 配额
  postMessage(g, 'owner', { text: 'second' });
  eq('msg quota exceeded', postMessage(g, 'owner', { text: 'third' }).reason, 'msg_quota_exceeded');
  eq('quota state', quotaState(g).approved, 3);
  console.log(`selftest ${fails.length ? 'FAIL' : 'ok'} pass=${pass} fail=${fails.length} switchDefault=off reservedOffDefault=true sellable=0 price=null`);
  if (fails.length) { console.error(fails.join('\n')); process.exit(1); }
}

if (process.argv.includes('--selftest')) selftest();
