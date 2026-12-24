'use strict';
/** membership_trial_check.js — 会员试用判定判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管试用：一人一次、试用档位子集、到期不自动扣费、转正只认付款确认、防重复试用哈希。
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
    price:null, sellable:0, trialDelivered:false,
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
  sellable:0, trialDelivered:false, flipsTrueNumber:false,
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

const DEFAULT_TRIAL_MS=14*24*3600*1000;
function validateTrialPolicy(p={}){
  const errors=[];
  if(p.autoChargeAfterTrial) errors.push('trial_must_not_auto_charge');
  if(p.repeatTrialAllowed) errors.push('trial_once_per_user');
  if(p.reservedMayReadOn) errors.push('platform_reserved_must_read_off');
  const cfg={trialMs:DEFAULT_TRIAL_MS};
  if(p.trialMs!==undefined){
    if(!Number.isInteger(p.trialMs)||p.trialMs<24*3600*1000||p.trialMs>90*24*3600*1000)
      errors.push('trialMs_out_of_config_range'); else cfg.trialMs=p.trialMs;
  }
  return {ok:errors.length===0,errors,...cfg,configIsDraft:true,
    price:null,sellable:0,trialDelivered:false,matrixSocial:'OFF_RESERVED'};
}
function checkTrial(input={}){
  const g=gate(input); if(g) return g;
  const policy=validateTrialPolicy(input.policy);
  if(!policy.ok) return stop('policy_invalid',{errors:policy.errors});
  const now=parseTime(input.now); if(now===null) return stop('invalid_now');
  const base=baseOf(input);
  if(typeof input.identityHash!=='string'||!/^[0-9a-f]{64}$/.test(input.identityHash))
    return stop('identity_hash_must_be_64hex');
  if(Array.isArray(input.priorTrialIdentityHashes)&&
     input.priorTrialIdentityHashes.includes(input.identityHash))
    return {ok:true,decision:'trial_already_used_logic_only',derived:{},...base};
  const startedAt=parseTime(input.startedAt);
  if(startedAt===null||startedAt>now) return stop('invalid_trial_start');
  const endsAt=startedAt+policy.trialMs;
  const derived={trialEndsAt:new Date(endsAt).toISOString(),
    autoCharge:false,switchesDuringTrial:'trial_subset'};
  if(input.paymentConfirmed===true)
    return {ok:true,decision:'trial_converted_paid_logic_only',derived,...base};
  if(now<=endsAt)
    return {ok:true,decision:'trial_active_logic_only',derived,...base};
  return {ok:true,decision:'trial_expired_no_charge_logic_only',derived,...base};
}
module.exports={validateTrialPolicy,checkTrial,DEFAULT_TRIAL_MS};
