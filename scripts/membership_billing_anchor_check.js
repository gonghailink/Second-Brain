'use strict';
/** membership_billing_anchor_check.js — 会员账单锚点日判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停，含管理员 OFF_RESERVED；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const hit=findForbidden(val,seen);if(hit)return hit;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,billingAnchorDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,billingAnchorDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

function validateBillingAnchorPolicy(p={}){
  const errors=[];
  if(p.anchorDrifts) errors.push('anchor_never_drifts');
  if(p.chargeOnAnchorChange) errors.push('anchor_change_no_charge');
  if(p.reservedMayReadOn) errors.push('platform_reserved_must_read_off');
  const cfg={maxShiftDays:7};
  if(p.maxShiftDays!==undefined){
    if(!Number.isInteger(p.maxShiftDays)||p.maxShiftDays<0||p.maxShiftDays>28) errors.push('maxShiftDays_out_of_config_range');
    else cfg.maxShiftDays=p.maxShiftDays;
  }
  return {ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,billingAnchorDelivered:false,matrixSocial:'OFF_RESERVED'};
}
function checkBillingAnchor(input={}){
  const g=gate(input); if(g) return g;
  const policy=validateBillingAnchorPolicy(input.policy);
  if(!policy.ok) return stop('policy_invalid',{errors:policy.errors});
  const now=parseTime(input.now); if(now===null) return stop('invalid_now');
  const base=baseOf(input);

  if(!Number.isInteger(input.anchorDay)||input.anchorDay<1||input.anchorDay>28) return stop('anchor_day_1_to_28');
  if(input.requestedDay!==undefined){
    if(!Number.isInteger(input.requestedDay)||input.requestedDay<1||input.requestedDay>28) return stop('anchor_day_1_to_28');
    if(Math.abs(input.requestedDay-input.anchorDay)>policy.maxShiftDays) return stop('anchor_shift_too_large');
    return {ok:true,decision:'billing_anchor_shift_allowed_logic_only',derived:{anchorDay:input.anchorDay,requestedDay:input.requestedDay},...base};
  }
  return {ok:true,decision:'billing_anchor_kept_logic_only',derived:{anchorDay:input.anchorDay},...base};
}
module.exports={validateBillingAnchorPolicy,checkBillingAnchor};
