'use strict';
/** membership_loyalty_check.js — 会员忠诚度等级判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停，含管理员 OFF_RESERVED；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const hit=findForbidden(val,seen);if(hit)return hit;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,loyaltyDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,loyaltyDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

function validateLoyaltyPolicy(p={}){
  const errors=[];
  if(p.paidTierOnly) errors.push('loyalty_all_tiers');
  if(p.pointsCashOut) errors.push('loyalty_no_cash_out');
  if(p.reservedMayReadOn) errors.push('platform_reserved_must_read_off');
  const cfg={goldMonths:24};
  if(p.goldMonths!==undefined){
    if(!Number.isInteger(p.goldMonths)||p.goldMonths<1||p.goldMonths>120) errors.push('goldMonths_out_of_config_range');
    else cfg.goldMonths=p.goldMonths;
  }
  return {ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,loyaltyDelivered:false,matrixSocial:'OFF_RESERVED'};
}
function checkLoyalty(input={}){
  const g=gate(input); if(g) return g;
  const policy=validateLoyaltyPolicy(input.policy);
  if(!policy.ok) return stop('policy_invalid',{errors:policy.errors});
  const now=parseTime(input.now); if(now===null) return stop('invalid_now');
  const base=baseOf(input);

  if(!Number.isInteger(input.activeMonths)||input.activeMonths<0) return stop('active_months_must_be_nonnegative_integer');
  const level=input.activeMonths>=policy.goldMonths?'gold':input.activeMonths>=12?'silver':input.activeMonths>=3?'bronze':'new';
  const derived={activeMonths:input.activeMonths,level};
  return {ok:true,decision:'loyalty_level_derived_logic_only',derived,...base};
}
module.exports={validateLoyaltyPolicy,checkLoyalty};
