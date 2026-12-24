'use strict';
/** membership_cancellation_check.js — 会员取消订阅判定判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管取消订阅：默认期末生效、期内权益保留、显式确认、自动续费关、数据保留。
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
    price:null, sellable:0, cancellationDelivered:false,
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
  sellable:0, cancellationDelivered:false, flipsTrueNumber:false,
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

function validateCancellationPolicy(p={}){
  const errors=[];
  if(p.immediateByDefault) errors.push('cancellation_must_default_to_period_end');
  if(p.cancelDeletesData) errors.push('cancellation_must_retain_data');
  if(p.darkPatternRetention) errors.push('no_dark_pattern_retention');
  if(p.reservedMayReadOn) errors.push('platform_reserved_must_read_off');
  return {ok:errors.length===0,errors,configIsDraft:true,
    price:null,sellable:0,cancellationDelivered:false,matrixSocial:'OFF_RESERVED'};
}
function checkCancellation(input={}){
  const g=gate(input); if(g) return g;
  const policy=validateCancellationPolicy(input.policy);
  if(!policy.ok) return stop('policy_invalid',{errors:policy.errors});
  const now=parseTime(input.now); if(now===null) return stop('invalid_now');
  const base=baseOf(input);
  if(input.tier==='free')
    return {ok:true,decision:'free_nothing_to_cancel_logic_only',derived:{},...base};
  if(input.explicitConfirm!==true) return stop('explicit_confirm_required');
  if(input.alreadyCancelled===true)
    return {ok:true,decision:'already_cancelled_logic_only',derived:{autoRenew:false},...base};
  const expiresAt=parseTime(input.expiresAt);
  if(expiresAt===null||expiresAt<=now) return stop('invalid_expiry_for_cancellation');
  const derived={effectiveAt:input.expiresAt,autoRenew:false,
    accessUntilExpiry:true,reasonGiven:isRealText(input.reason)};
  if(input.immediate===true){
    if(input.refundSettled!==true)
      return stop('immediate_cancellation_requires_refund_settled');
    return {ok:true,decision:'immediate_cancellation_logic_only',
      derived:{...derived,effectiveAt:input.now,accessUntilExpiry:false},...base};
  }
  return {ok:true,decision:'cancellation_scheduled_period_end_logic_only',derived,...base};
}
module.exports={validateCancellationPolicy,checkCancellation};
