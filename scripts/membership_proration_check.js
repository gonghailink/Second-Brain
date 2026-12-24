'use strict';
/** membership_proration_check.js — 会员升降档按比例折算判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停，含管理员 OFF_RESERVED；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const hit=findForbidden(val,seen);if(hit)return hit;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,prorationDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,prorationDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

function validateProrationPolicy(p={}){
  const errors=[];
  if(p.midCycleFullCharge) errors.push('mid_cycle_must_prorate');
  if(p.downgradeImmediateRefund) errors.push('downgrade_scheduled_no_immediate_refund');
  if(p.reservedMayReadOn) errors.push('platform_reserved_must_read_off');
  const cfg={windowDays:30};
  if(p.windowDays!==undefined){
    if(!Number.isInteger(p.windowDays)||p.windowDays<1||p.windowDays>366) errors.push('windowDays_out_of_config_range');
    else cfg.windowDays=p.windowDays;
  }
  return {ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,prorationDelivered:false,matrixSocial:'OFF_RESERVED'};
}
function checkProration(input={}){
  const g=gate(input); if(g) return g;
  const policy=validateProrationPolicy(input.policy);
  if(!policy.ok) return stop('policy_invalid',{errors:policy.errors});
  const now=parseTime(input.now); if(now===null) return stop('invalid_now');
  const base=baseOf(input);

  const tiers=['free','entry','medium','advanced'];
  if(!tiers.includes(input.fromTier)||!tiers.includes(input.toTier)||input.fromTier===input.toTier) return stop('tier_change_required');
  if(!Number.isInteger(input.oldCents)||!Number.isInteger(input.newCents)||input.oldCents<0||input.newCents<0) return stop('cents_must_be_nonnegative_integer');
  if(!Number.isInteger(input.remainingDays)||input.remainingDays<0||input.remainingDays>policy.windowDays) return stop('remaining_days_out_of_range');
  const credit=Math.floor(input.oldCents*input.remainingDays/policy.windowDays);
  const chargeDue=Math.max(0,Math.floor(input.newCents*input.remainingDays/policy.windowDays)-credit);
  const derived={creditCents:credit,chargeDueCents:chargeDue,remainingDays:input.remainingDays};
  const upgrade=tiers.indexOf(input.toTier)>tiers.indexOf(input.fromTier);
  if(upgrade&&chargeDue>0&&input.paymentConfirmed!==true) return stop('upgrade_requires_confirmed_payment',{derived});
  return {ok:true,decision:upgrade?'proration_upgrade_ready_logic_only':'proration_downgrade_scheduled_logic_only',derived,...base};
}
module.exports={validateProrationPolicy,checkProration};
