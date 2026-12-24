'use strict';
/** membership_payment_method_check.js — 会员支付方式管理判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停，含管理员 OFF_RESERVED；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const hit=findForbidden(val,seen);if(hit)return hit;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,paymentMethodDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,paymentMethodDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

function validatePaymentMethodPolicy(p={}){
  const errors=[];
  if(p.storeCardNumber) errors.push('never_store_card_number');
  if(p.chargeFreeTier) errors.push('free_tier_never_charged');
  if(p.reservedMayReadOn) errors.push('platform_reserved_must_read_off');
  const cfg={expiryWarnDays:30};
  if(p.expiryWarnDays!==undefined){
    if(!Number.isInteger(p.expiryWarnDays)||p.expiryWarnDays<0||p.expiryWarnDays>180) errors.push('expiryWarnDays_out_of_config_range');
    else cfg.expiryWarnDays=p.expiryWarnDays;
  }
  return {ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,paymentMethodDelivered:false,matrixSocial:'OFF_RESERVED'};
}
function checkPaymentMethod(input={}){
  const g=gate(input); if(g) return g;
  const policy=validatePaymentMethodPolicy(input.policy);
  if(!policy.ok) return stop('policy_invalid',{errors:policy.errors});
  const now=parseTime(input.now); if(now===null) return stop('invalid_now');
  const base=baseOf(input);

  if(input.tier==='free') return {ok:true,decision:'free_no_payment_method_needed_logic_only',derived:{methods:0},...base};
  if(!Array.isArray(input.methods)||input.methods.length===0) return stop('payment_method_required_for_paid');
  let defaults=0; const warnings=[];
  for(const m of input.methods){
    if(!m||!isRealText(m.label)||!isRealText(m.fingerprint)) return stop('invalid_payment_method');
    if(m.isDefault) defaults++;
    const exp=parseTime(m.expiresAt); if(exp===null) return stop('invalid_expiry');
    if(exp<=now) warnings.push(m.label+':expired');
    else if(exp<=now+policy.expiryWarnDays*24*3600*1000) warnings.push(m.label+':expiring');
  }
  if(defaults!==1) return stop('exactly_one_default_required');
  const derived={methods:input.methods.length,warnings};
  if(warnings.some(w=>w.endsWith(':expired'))) return {ok:true,decision:'payment_method_default_expired_warn_logic_only',derived,...base};
  return {ok:true,decision:'payment_method_ready_logic_only',derived,...base};
}
module.exports={validatePaymentMethodPolicy,checkPaymentMethod};
