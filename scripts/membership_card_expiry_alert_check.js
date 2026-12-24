'use strict';
/** membership_card_expiry_alert_check.js — 会员卡到期提醒判定（纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/时长/金额只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,cardExpiryAlertDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,cardExpiryAlertDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];
function tierIdx(t){return TIERS.indexOf(t);}

function validateCardExpiryAlertPolicy(p={}){const errors=[];
 if(p.freeCardAlertAllowed)errors.push('card_alert_paid_only');
 if(p.fullCardStorageAllowed)errors.push('card_hash_only');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={maxLeadDays:[0,30,30,60]};
 if(p.maxLeadDays!==undefined){if(!Array.isArray(p.maxLeadDays)||p.maxLeadDays.length!==4||p.maxLeadDays.some(v=>!Number.isInteger(v)||v<0))errors.push('maxLeadDays_out_of_config_range');else cfg.maxLeadDays=p.maxLeadDays;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,cardExpiryAlertDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkCardExpiryAlert(input={}){const g=gate(input);if(g)return g;
 const policy=validateCardExpiryAlertPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const now=parseTime(input.now);if(now===null)return stop('invalid_now');const base=baseOf(input);
 const idx=tierIdx(input.tier);if(idx<0)return stop('tier_invalid');
 if(idx===0)return stop('card_alert_paid_only');
 if(!isHash(input.cardHash))return stop('card_hash_required');
 if(typeof input.last4!=='string'||!/^\d{4}$/.test(input.last4))return stop('last4_invalid');
 const m=/^(\d{4})-(\d{2})$/.exec(input.expiryMonth||'');if(!m)return stop('expiry_month_invalid');
 const expiry=Date.UTC(+m[1],+m[2],0,23,59,59);if(expiry<=now)return stop('card_already_expired');
 if(!Number.isInteger(input.leadDays)||input.leadDays<0)return stop('lead_days_invalid');
 if(input.leadDays>policy.maxLeadDays[idx])return stop('card_alert_lead_exceeded',{derived:{maxLeadDays:policy.maxLeadDays[idx]}});
 const derived={daysToExpiry:Math.floor((expiry-now)/(24*3600*1000)),alertAt:new Date(expiry-input.leadDays*24*3600*1000).toISOString(),last4:input.last4};
 return{ok:true,decision:'card_expiry_alert_ready_logic_only',derived,...base};}
module.exports={validateCardExpiryAlertPolicy,checkCardExpiryAlert};
