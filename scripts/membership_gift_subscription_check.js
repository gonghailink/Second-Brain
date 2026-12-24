'use strict';
/** membership_gift_subscription_check.js — 会员赠送订阅判定（纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/时长/金额只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,giftSubscriptionDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,giftSubscriptionDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];

function validateGiftSubscriptionPolicy(p={}){const errors=[];
 if(p.selfGiftAllowed)errors.push('gift_subscription_no_self_gift');
 if(p.unpaidGiftAllowed)errors.push('gift_subscription_payment_required');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={maxMonths:12};
 if(p.maxMonths!==undefined){if(!Number.isInteger(p.maxMonths)||p.maxMonths<1||p.maxMonths>36)errors.push('maxMonths_out_of_config_range');else cfg.maxMonths=p.maxMonths;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,giftSubscriptionDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkGiftSubscription(input={}){const g=gate(input);if(g)return g;
 const policy=validateGiftSubscriptionPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const now=parseTime(input.now);if(now===null)return stop('invalid_now');const base=baseOf(input);
 if(!TIERS.includes(input.giftTier)||input.giftTier==='free')return stop('gift_tier_must_be_paid');
 if(typeof input.receiverId!=='string'||!input.receiverId.trim())return stop('receiver_required');
 if(input.receiverId===input.userId)return stop('gift_subscription_no_self_gift');
 if(!Number.isInteger(input.months)||input.months<1||input.months>policy.maxMonths)return stop('months_out_of_range');
 if(input.paymentConfirmed!==true||!isRealText(input.orderId))return stop('payment_confirmation_required');
 if(input.receiverConsent!==true)return stop('receiver_consent_required');
 const derived={months:input.months,expiresAt:new Date(now+input.months*30*24*3600*1000).toISOString(),autoRenew:false};
 return{ok:true,decision:'gift_subscription_ready_logic_only',derived,...base};}
module.exports={validateGiftSubscriptionPolicy,checkGiftSubscription};
