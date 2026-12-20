// 数据代理售卖样机切片（本地样机，未部署/未接总线/未支付/未定价，productionReady=false）
// 图纸落位：大计划第六层「对外数据服务」主节点下数据代理器官；指针第五层管理开关面、第十层资金收入线、第十二层生态厂商面。
// 定版口径 CMD068-073 + 掌舵人2026-12-20 18:40-18:49：两档开关（自用/代理背书）、代理商=厂商或开发者+一定用户群体数据、
// 分发三档、许可82源合格25 fail-closed、配额池子Key、哈希链审计、关停级联、引流牌/分发牌分开、默认一级分发。
// 金额/分成/施工时点保留域：price=null、rate=null 待填，不接支付。分成下限掌舵人2026-12-20 18:55亲定：平台≥60%、代理商≤40%。

export const DRAWING = { layer: 6, node: '对外数据服务/数据代理', pointers: [5, 10, 12], price: null, productionReady: false };

// 许可闸：82源合格25（CMD073），其余57不分发；conditional未落地不可分发，no永不分发，unknown fail-closed。
// 样机以合格名单集合判定；真实名单待82源许可审计登记表接入（待补，不冒充）。
export function licenceGate(source, qualifiedSet) {
  if (!source || typeof source !== 'object') return { verdict: 'pending', distribute: false, reason: 'bad-source' };
  const st = source.licence_status;
  if (st === 'no') return { verdict: 'fail', distribute: false, reason: 'licence-no' };
  if (st === 'conditional' && source.conditional_landed !== true)
    return { verdict: 'pending', distribute: false, reason: 'conditional-not-landed' };
  if (st !== 'qualified' && st !== 'conditional') return { verdict: 'pending', distribute: false, reason: 'unknown-fail-closed' };
  if (qualifiedSet && !qualifiedSet.has(source.id)) return { verdict: 'pending', distribute: false, reason: 'not-in-qualified-25' };
  return { verdict: 'pass', distribute: true, reason: 'qualified', attribution: source.attribution ?? null };
}
// 多源按最严组件：任一不可分发则整包不可分发。
export function licenceGateMulti(sources, qualifiedSet) {
  const parts = (sources || []).map(s => licenceGate(s, qualifiedSet));
  const distribute = parts.length > 0 && parts.every(p => p.distribute);
  const verdict = parts.some(p => p.verdict === 'fail') ? 'fail' : distribute ? 'pass' : 'pending';
  return { verdict, distribute, parts };
}
// 分发三档：衍生指标默认 / 归一化接口 / 原始再分发仅许可明许。
export function distributionTier(source, requested) {
  const tiers = ['derived', 'normalized', 'raw'];
  if (!tiers.includes(requested)) return { verdict: 'pending', allowed: false, reason: 'bad-tier' };
  if (requested === 'raw' && source?.raw_redistribution !== true)
    return { verdict: 'fail', allowed: false, reason: 'raw-not-explicitly-licensed' };
  return { verdict: 'pass', allowed: true, tier: requested };
}

// 代理商资格审核：主体厂商/开发者 + 用户群体数据三档证据任一过初审；只验聚合不收个人原始。
// 三档：A 平台内真实下游调用聚合 / B 第三方审计或公开运营数据 / C 自报聚合+抽查。
export function distributorQualification(app) {
  if (!app || typeof app !== 'object') return { verdict: 'pending', stage: 'intake', reason: 'bad-application' };
  if (app.contains_personal_raw === true) return { verdict: 'fail', stage: 'intake', reason: 'personal-raw-rejected' };
  if (!['vendor', 'developer'].includes(app.entity_type))
    return { verdict: 'fail', stage: 'entity', reason: 'entity-not-vendor-or-developer' };
  const ev = app.user_group_evidence || {};
  const tiers = ['platform_aggregate', 'third_party_audit', 'self_report_aggregate'];
  const passed = tiers.filter(t => ev[t]?.present === true && ev[t]?.aggregate_only === true);
  if (passed.length === 0) return { verdict: 'pending', stage: 'evidence', reason: 'no-user-group-evidence-tier-passed', tiers };
  if (app.compliance_review !== 'pass') return { verdict: 'pending', stage: 'compliance', reason: 'vendor-circle-review-pending', evidence_tier: passed[0] };
  return { verdict: 'pass', stage: 'qualified', evidence_tier: passed[0], initial_pool: 'small-trial' };
}

// 开关状态机：off -> pending_review -> on_selfuse -> on_distributor；freeze/grace/revoked。
// 关代理背书只停分发不误伤自用；关开关自用+分发一并切断并级联吊销子Key。
const TRANSITIONS = {
  off: ['pending_review'],
  pending_review: ['on_selfuse', 'off'],
  on_selfuse: ['on_distributor', 'grace', 'freeze', 'off', 'revoked'],
  on_distributor: ['on_selfuse', 'grace', 'freeze', 'off', 'revoked'],
  grace: ['on_selfuse', 'on_distributor', 'freeze', 'off', 'revoked'],
  freeze: ['on_selfuse', 'off', 'revoked'],
  revoked: [], // 终态，恢复须重新审核建新开关
};
export function transition(state, next, ctx = {}) {
  if (!TRANSITIONS[state]) return { verdict: 'pending', ok: false, reason: 'bad-state' };
  if (!TRANSITIONS[state].includes(next)) return { verdict: 'fail', ok: false, reason: `illegal-${state}-to-${next}` };
  if (next === 'on_selfuse' && state === 'pending_review' && ctx.paid !== true)
    return { verdict: 'pending', ok: false, reason: 'paid-required' };
  if (next === 'on_distributor' && ctx.distributor_qualified !== true)
    return { verdict: 'pending', ok: false, reason: 'distributor-endorsement-required' };
  const cascade = (next === 'off' || next === 'revoked' || next === 'freeze')
    ? { revoke_sub_keys: true, stop_selfuse: next !== 'freeze' ? true : true, stop_distribution: true }
    : next === 'on_selfuse' && state === 'on_distributor'
      ? { revoke_sub_keys: true, stop_selfuse: false, stop_distribution: true }
      : { revoke_sub_keys: false, stop_selfuse: false, stop_distribution: false };
  return { verdict: 'pass', ok: true, from: state, to: next, cascade };
}
// 引流牌/分发牌分开审核关停，互不冒充。
export function badges(account) {
  return {
    referral: account?.referral_badge === 'on' ? 'on' : 'off',
    distribution: account?.distribution_badge === 'on' && account?.switch_state === 'on_distributor' ? 'on' : 'off',
  };
}
// 默认一级分发，多级逐级背书另裁。
export function distributionLevel(level, endorsedLevels = [1]) {
  return endorsedLevels.includes(level)
    ? { verdict: 'pass', allowed: true, level }
    : { verdict: 'pending', allowed: false, reason: 'multi-level-needs-separate-endorsement' };
}

// 配额池子Key划拨：总和不超池、scope子集、独立限速；小配额池试分发随真实下游长大（增长须真实下游聚合证据）。
export function allocateSubKey(pool, req) {
  if (!pool || !req || typeof req.quota !== 'number' || !(req.quota > 0))
    return { verdict: 'pending', ok: false, reason: 'bad-request' };
  if (pool.state !== 'on_distributor') return { verdict: 'fail', ok: false, reason: 'distributor-switch-not-on' };
  const used = (pool.sub_keys || []).filter(k => k.status === 'active').reduce((a, k) => a + k.quota, 0);
  if (used + req.quota > pool.total_quota) return { verdict: 'fail', ok: false, reason: 'pool-exceeded', used, total: pool.total_quota };
  const scopes = req.scopes || [];
  if (!scopes.every(s => (pool.scopes || []).includes(s))) return { verdict: 'fail', ok: false, reason: 'scope-not-subset' };
  return { verdict: 'pass', ok: true, sub_key: { quota: req.quota, scopes, rate_limit: req.rate_limit ?? null, status: 'active' }, used_after: used + req.quota };
}
export function poolGrowth(pool, downstreamAggregate) {
  if (!downstreamAggregate || downstreamAggregate.aggregate_only !== true || !(downstreamAggregate.active_downstream > 0))
    return { verdict: 'pending', grow: false, reason: 'no-real-downstream-aggregate' };
  return { verdict: 'pass', grow: true, basis: 'real-downstream-aggregate', note: 'growth-step-size-pending-ruling' };
}
// 哈希链审计（样机形状：链式摘要占位，真哈希算法生产接线待裁；只出计数/摘要不露原文）。
export function auditAppend(chain, event) {
  const prev = chain.length ? chain[chain.length - 1].digest : 'GENESIS';
  let h = 0; const s = prev + JSON.stringify(event?.kind ?? '') + String(event?.count ?? 0);
  for (let i = 0; i < s.length; i++) h = ((h << 5) - h + s.charCodeAt(i)) | 0;
  const entry = { seq: chain.length + 1, kind: event?.kind ?? 'unknown', count: event?.count ?? 0, prev, digest: 'd' + (h >>> 0).toString(16) };
  return [...chain, entry];
}
export function auditVerify(chain) {
  for (let i = 1; i < chain.length; i++) if (chain[i].prev !== chain[i - 1].digest) return { verdict: 'fail', ok: false, at: i + 1 };
  return { verdict: 'pass', ok: true, length: chain.length };
}
// 分成校验：平台份额 rate 硬下限 0.6（掌舵人2026-12-20 18:55亲定最少收60%以上），代理商份额=1-rate≤0.4。
// rate=null 待填（档位按用户群体规模/销量分档，最终报掌舵人）；rate<0.6 或 >1 或非数一律拒绝，不破下限。
export const PLATFORM_RATE_FLOOR = 0.6;
export function revenueShare(rate) {
  if (rate === null || rate === undefined) return { verdict: 'pending', ok: false, rate: null, reason: 'rate-pending-helmsman-ruling', floor: PLATFORM_RATE_FLOOR };
  if (typeof rate !== 'number' || Number.isNaN(rate) || rate < PLATFORM_RATE_FLOOR || rate > 1)
    return { verdict: 'fail', ok: false, rate, reason: 'platform-rate-below-60-floor', floor: PLATFORM_RATE_FLOOR };
  return { verdict: 'pass', ok: true, platform_rate: rate, distributor_rate: +(1 - rate).toFixed(6), floor: PLATFORM_RATE_FLOOR };
}
export function productionReady() { return false; }
