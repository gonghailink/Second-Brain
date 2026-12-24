'use strict';
/** membership_dunning_check.js — 会员续费失败催收重试判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停，含管理员 OFF_RESERVED；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const hit=findForbidden(val,seen);if(hit)return hit;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,dunningDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,dunningDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

function validateDunningPolicy(p={}){
  const errors=[];
  if(p.silentCancel) errors.push('no_silent_cancel');
  if(p.chargeFreeTier) errors.push('free_tier_never_charged');
  if(p.reservedMayReadOn) errors.push('platform_reserved_must_read_off');
  const cfg={maxRetries:3};
  if(p.maxRetries!==undefined){
    if(!Number.isInteger(p.maxRetries)||p.maxRetries<1||p.maxRetries>10) errors.push('maxRetries_out_of_config_range');
    else cfg.maxRetries=p.maxRetries;
  }
  return {ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,dunningDelivered:false,matrixSocial:'OFF_RESERVED'};
}
function checkDunning(input={}){
  const g=gate(input); if(g) return g;
  const policy=validateDunningPolicy(input.policy);
  if(!policy.ok) return stop('policy_invalid',{errors:policy.errors});
  const now=parseTime(input.now); if(now===null) return stop('invalid_now');
  const base=baseOf(input);

  if(input.tier==='free') return {ok:true,decision:'free_no_dunning_logic_only',derived:{attempts:0},...base};
  if(!Number.isInteger(input.attempts)||input.attempts<0) return stop('attempts_must_be_nonnegative_integer');
  if(input.paymentRecovered===true) return {ok:true,decision:'dunning_recovered_logic_only',derived:{attempts:input.attempts},...base};
  const derived={attempts:input.attempts,retriesLeft:Math.max(0,policy.maxRetries-input.attempts)};
  if(input.attempts>=policy.maxRetries) return {ok:true,decision:'dunning_exhausted_downgrade_free_data_retained_logic_only',derived,...base};
  if(input.noticeSent!==true) return stop('dunning_notice_required',{derived});
  return {ok:true,decision:'dunning_retry_scheduled_logic_only',derived,...base};
}
module.exports={validateDunningPolicy,checkDunning};
