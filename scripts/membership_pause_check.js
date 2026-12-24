'use strict';
/** membership_pause_check.js — 会员暂停判定判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管暂停会员：付费档可暂停、单次与年次数上限草案、暂停期开关关数据留、到期自动恢复。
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
    price:null, sellable:0, pauseDelivered:false,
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
  sellable:0, pauseDelivered:false, flipsTrueNumber:false,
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

const DEFAULT_MAX_PAUSE_MS=90*24*3600*1000;
const DEFAULT_MAX_PAUSES_PER_YEAR=2;
function validatePausePolicy(p={}){
  const errors=[];
  if(p.pauseDeletesData) errors.push('pause_must_retain_data');
  if(p.pauseKeepsSwitchesOn) errors.push('pause_must_close_paid_switches');
  if(p.reservedMayReadOn) errors.push('platform_reserved_must_read_off');
  const cfg={maxPauseMs:DEFAULT_MAX_PAUSE_MS,maxPausesPerYear:DEFAULT_MAX_PAUSES_PER_YEAR};
  if(p.maxPauseMs!==undefined){
    if(!Number.isInteger(p.maxPauseMs)||p.maxPauseMs<24*3600*1000||p.maxPauseMs>365*24*3600*1000)
      errors.push('maxPauseMs_out_of_config_range'); else cfg.maxPauseMs=p.maxPauseMs;
  }
  if(p.maxPausesPerYear!==undefined){
    if(!Number.isInteger(p.maxPausesPerYear)||p.maxPausesPerYear<1||p.maxPausesPerYear>12)
      errors.push('maxPausesPerYear_out_of_config_range'); else cfg.maxPausesPerYear=p.maxPausesPerYear;
  }
  return {ok:errors.length===0,errors,...cfg,configIsDraft:true,
    price:null,sellable:0,pauseDelivered:false,matrixSocial:'OFF_RESERVED'};
}
function checkPause(input={}){
  const g=gate(input); if(g) return g;
  const policy=validatePausePolicy(input.policy);
  if(!policy.ok) return stop('policy_invalid',{errors:policy.errors});
  const now=parseTime(input.now); if(now===null) return stop('invalid_now');
  const base=baseOf(input);
  if(input.tier==='free')
    return {ok:true,decision:'free_no_pause_needed_logic_only',derived:{},...base};
  if(input.currentlyPaused===true) return stop('already_paused');
  const used=input.pausesUsedThisYear===undefined?0:input.pausesUsedThisYear;
  if(!Number.isInteger(used)||used<0) return stop('invalid_pauses_used');
  const resumeAt=parseTime(input.resumeAt);
  if(resumeAt===null||resumeAt<=now) return stop('resume_must_be_future');
  const pauseMs=resumeAt-now;
  const derived={pauseDays:Math.round(pauseMs/864000)/100,
    pausesUsedThisYear:used,switchesDuringPause:'closed_data_retained'};
  if(used>=policy.maxPausesPerYear)
    return {ok:true,decision:'pause_limit_reached_logic_only',derived,...base};
  if(pauseMs>policy.maxPauseMs)
    return {ok:true,decision:'pause_too_long_logic_only',derived,...base};
  return {ok:true,decision:'pause_allowed_logic_only',derived,...base};
}
module.exports={validatePausePolicy,checkPause,DEFAULT_MAX_PAUSE_MS,DEFAULT_MAX_PAUSES_PER_YEAR};
