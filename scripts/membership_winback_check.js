'use strict';
/** membership_winback_check.js — 会员过期会员召回判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停，含管理员 OFF_RESERVED；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const hit=findForbidden(val,seen);if(hit)return hit;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,winbackDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,winbackDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

function validateWinbackPolicy(p={}){
  const errors=[];
  if(p.darkPattern) errors.push('no_dark_patterns');
  if(p.contactOptedOut) errors.push('opt_out_never_contacted');
  if(p.reservedMayReadOn) errors.push('platform_reserved_must_read_off');
  const cfg={maxContacts:2};
  if(p.maxContacts!==undefined){
    if(!Number.isInteger(p.maxContacts)||p.maxContacts<0||p.maxContacts>5) errors.push('maxContacts_out_of_config_range');
    else cfg.maxContacts=p.maxContacts;
  }
  return {ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,winbackDelivered:false,matrixSocial:'OFF_RESERVED'};
}
function checkWinback(input={}){
  const g=gate(input); if(g) return g;
  const policy=validateWinbackPolicy(input.policy);
  if(!policy.ok) return stop('policy_invalid',{errors:policy.errors});
  const now=parseTime(input.now); if(now===null) return stop('invalid_now');
  const base=baseOf(input);

  if(input.optedOut===true) return {ok:true,decision:'winback_opted_out_never_contact_logic_only',derived:{contacts:0},...base};
  if(input.tier!=='free'||input.previouslyPaid!==true) return stop('winback_only_expired_paid_now_free');
  if(!Number.isInteger(input.contactsSent)||input.contactsSent<0) return stop('contacts_must_be_nonnegative_integer');
  const derived={contactsSent:input.contactsSent,contactsLeft:Math.max(0,policy.maxContacts-input.contactsSent)};
  if(input.contactsSent>=policy.maxContacts) return {ok:true,decision:'winback_contact_cap_reached_logic_only',derived,...base};
  if(input.returnPaymentConfirmed===true) return {ok:true,decision:'winback_returned_payment_confirmed_logic_only',derived,...base};
  return {ok:true,decision:'winback_contact_allowed_logic_only',derived,...base};
}
module.exports={validateWinbackPolicy,checkWinback};
