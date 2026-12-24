'use strict';
/** membership_tax_check.js — 会员税费计算判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停，含管理员 OFF_RESERVED；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const hit=findForbidden(val,seen);if(hit)return hit;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,taxDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,taxDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

function validateTaxPolicy(p={}){
  const errors=[];
  if(p.taxOnFree) errors.push('free_tier_no_tax');
  if(p.hiddenTax) errors.push('tax_must_be_shown');
  if(p.reservedMayReadOn) errors.push('platform_reserved_must_read_off');
  const cfg={maxRateBps:3000};
  if(p.maxRateBps!==undefined){
    if(!Number.isInteger(p.maxRateBps)||p.maxRateBps<0||p.maxRateBps>10000) errors.push('maxRateBps_out_of_config_range');
    else cfg.maxRateBps=p.maxRateBps;
  }
  return {ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,taxDelivered:false,matrixSocial:'OFF_RESERVED'};
}
function checkTax(input={}){
  const g=gate(input); if(g) return g;
  const policy=validateTaxPolicy(input.policy);
  if(!policy.ok) return stop('policy_invalid',{errors:policy.errors});
  const now=parseTime(input.now); if(now===null) return stop('invalid_now');
  const base=baseOf(input);

  if(input.tier==='free'||input.amountCents===0) return {ok:true,decision:'free_no_tax_logic_only',derived:{taxCents:0,totalCents:0},...base};
  if(!Number.isInteger(input.amountCents)||input.amountCents<=0) return stop('amount_must_be_positive_integer');
  if(!Number.isInteger(input.rateBps)||input.rateBps<0||input.rateBps>policy.maxRateBps) return stop('rate_out_of_range');
  if(!isRealText(input.jurisdiction)) return stop('jurisdiction_required');
  const tax=Math.floor(input.amountCents*input.rateBps/10000);
  const derived={taxCents:tax,totalCents:input.amountCents+tax,rateBps:input.rateBps};
  if(input.shownToUser!==true) return stop('tax_must_be_shown_before_payment',{derived});
  return {ok:true,decision:'tax_derived_shown_logic_only',derived,...base};
}
module.exports={validateTaxPolicy,checkTax};
