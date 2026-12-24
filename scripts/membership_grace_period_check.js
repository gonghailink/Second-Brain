'use strict';
/** membership_grace_period_check.js — 会员到期宽限期判定判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管到期宽限：宽限期内只读数据留、期内付款恢复不罚、期满降免费数据仍留。
 * 铁律：
 *  - 计数/金额/时长只认派生，自报对不上即停；
 *  - 草案配置可配置，configIsDraft 不冒充承诺；
 *  - 平台保留开关 matrix_social 出现即升级停，
 *    含管理员，矩阵社交仍 OFF_RESERVED；
 *  - 凭证字段递归拒绝只报字段名不回显；
 *  - 纯逻辑只判定，不真执行不落库不收费，
 *    price=null、sellable=0，真数仍会员0/15，
 *    对版≠已真接线≠宿主已真执行。 */
const RESERVED_FEATURES = ['matrix_social'];
const PLACEHOLDERS = ['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS = ['apiKey','api_key','keyValue','password',
  'secret','token','authorization','bearer','credential',
  'privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv'];
function findForbidden(v, seen = new Set()) {
  if (!v || typeof v !== 'object' || seen.has(v)) return null;
  seen.add(v);
  for (const [k, val] of Object.entries(v)) {
    if (FORBIDDEN_FIELDS.includes(k)) return k;
    const hit = findForbidden(val, seen);
    if (hit) return hit;
  }
  return null;
}
function stop(reason, extra) {
  return { ok:false, decision:'stop', reason, charge:0,
    price:null, sellable:0, gracePeriodDelivered:false,
    flipsTrueNumber:false, dataRetained:true,
    matrixSocial:'OFF_RESERVED', ...(extra||{}) };
}
function parseTime(v){ if(typeof v!=='string') return null;
  const t=Date.parse(v); return Number.isNaN(t)?null:t; }
function isRealText(v){ return typeof v==='string' &&
  v.trim().length>=4 &&
  !PLACEHOLDERS.includes(v.trim().toLowerCase()); }
function baseOf(input){ return { userId:input.userId,
  tier:input.tier, configIsDraft:true, charge:0, price:null,
  sellable:0, gracePeriodDelivered:false, flipsTrueNumber:false,
  dataRetained:true, matrixSocial:'OFF_RESERVED' }; }
function gate(input){
  const forbidden=findForbidden(input);
  if(forbidden) return stop('forbidden_field_present',{field:forbidden});
  if(typeof input.userId!=='string'||!input.userId.trim())
    return stop('user_id_required');
  if(RESERVED_FEATURES.includes(input.feature))
    return stop('platform_reserved_escalate',{feature:input.feature});
  return null;
}

const DEFAULT_GRACE_MS=7*24*3600*1000;
function validateGracePolicy(p={}){
  const errors=[];
  if(p.graceDeletesData) errors.push('grace_must_retain_data');
  if(p.graceKeepsFullSwitches) errors.push('grace_must_be_read_only');
  if(p.reservedMayReadOn) errors.push('platform_reserved_must_read_off');
  const cfg={graceMs:DEFAULT_GRACE_MS};
  if(p.graceMs!==undefined){
    if(!Number.isInteger(p.graceMs)||p.graceMs<0||p.graceMs>30*24*3600*1000)
      errors.push('graceMs_out_of_config_range'); else cfg.graceMs=p.graceMs;
  }
  return {ok:errors.length===0,errors,...cfg,configIsDraft:true,
    price:null,sellable:0,gracePeriodDelivered:false,matrixSocial:'OFF_RESERVED'};
}
function checkGracePeriod(input={}){
  const g=gate(input); if(g) return g;
  const policy=validateGracePolicy(input.policy);
  if(!policy.ok) return stop('policy_invalid',{errors:policy.errors});
  const now=parseTime(input.now); if(now===null) return stop('invalid_now');
  const base=baseOf(input);
  const expiredAt=parseTime(input.expiredAt);
  if(expiredAt===null) return stop('invalid_expired_at');
  if(now<expiredAt)
    return {ok:true,decision:'not_expired_logic_only',
      derived:{graceEndsAt:new Date(expiredAt+policy.graceMs).toISOString()},...base};
  const graceEndsAt=expiredAt+policy.graceMs;
  const derived={graceEndsAt:new Date(graceEndsAt).toISOString(),
    accessDuringGrace:'read_only_data_retained',
    daysIntoGrace:Math.round((now-expiredAt)/864000)/100};
  if(input.paymentConfirmed===true&&now<=graceEndsAt)
    return {ok:true,decision:'restored_within_grace_logic_only',derived,...base};
  if(now<=graceEndsAt)
    return {ok:true,decision:'in_grace_period_logic_only',derived,...base};
  return {ok:true,decision:'grace_expired_downgrade_free_logic_only',derived,...base};
}
module.exports={validateGracePolicy,checkGracePeriod,DEFAULT_GRACE_MS};
