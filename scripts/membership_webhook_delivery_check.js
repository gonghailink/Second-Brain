'use strict';
/** membership_webhook_delivery_check.js — 会员事件Webhook投递判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管会员事件投递：只许https、事件白名单、签名哈希、幂等防重、重试上限，纯判定不真投递。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,webhookDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,webhookDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

const EVENTS=['membership.activated','membership.expired','membership.renewed','membership.cancelled'];
function validateWebhookDeliveryPolicy(p={}){const errors=[];
 if(p.httpAllowed)errors.push('webhook_https_only');
 if(p.unsignedAllowed)errors.push('webhook_signature_required');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={maxAttempts:5};
 if(p.maxAttempts!==undefined){if(!Number.isInteger(p.maxAttempts)||p.maxAttempts<1||p.maxAttempts>10)errors.push('maxAttempts_out_of_config_range');else cfg.maxAttempts=p.maxAttempts;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,webhookDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkWebhookDelivery(input={}){const g=gate(input);if(g)return g;
 const policy=validateWebhookDeliveryPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const base=baseOf(input);
 if(!EVENTS.includes(input.eventType))return stop('webhook_event_not_whitelisted');
 if(typeof input.endpoint!=='string'||!input.endpoint.startsWith('https://'))return stop('webhook_https_only');
 if(!isHash(input.signatureHash))return stop('webhook_signature_hash_required');
 if(!isRealText(input.idempotencyKey))return stop('idempotency_key_required');
 if(Array.isArray(input.deliveredKeys)&&input.deliveredKeys.includes(input.idempotencyKey))return{ok:true,decision:'webhook_duplicate_suppressed_logic_only',derived:{attempts:0},...base};
 if(!Number.isInteger(input.attempt)||input.attempt<1)return stop('attempt_must_be_positive_integer');
 const derived={attempts:input.attempt,remainingAttempts:Math.max(0,policy.maxAttempts-input.attempt)};
 if(input.attempt>policy.maxAttempts)return{ok:true,decision:'webhook_retry_exhausted_logic_only',derived,...base};
 return{ok:true,decision:'webhook_ready_logic_only',derived,...base};}
module.exports={validateWebhookDeliveryPolicy,checkWebhookDelivery,EVENTS};
