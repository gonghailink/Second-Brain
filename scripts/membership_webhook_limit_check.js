'use strict';
/** membership_webhook_limit_check.js — 会员Webhook限额判定（纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/时长/金额只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,webhookLimitDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,webhookLimitDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];
function tierIdx(t){return TIERS.indexOf(t);}

function validateWebhookLimitPolicy(p={}){const errors=[];
 if(p.unsignedAllowed)errors.push('webhook_limit_signature_required');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={endpointCaps:[0,2,5,20],dailyDeliveryCaps:[0,100,1000,10000],events:['order','member','data','alert']};
 if(p.endpointCaps!==undefined){if(!Array.isArray(p.endpointCaps)||p.endpointCaps.length!==4||p.endpointCaps.some(v=>!Number.isInteger(v)||v<0))errors.push('endpointCaps_out_of_config_range');else cfg.endpointCaps=p.endpointCaps;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,webhookLimitDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkWebhookLimit(input={}){const g=gate(input);if(g)return g;
 const policy=validateWebhookLimitPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const now=parseTime(input.now);if(now===null)return stop('invalid_now');const base=baseOf(input);
 const idx=tierIdx(input.tier);if(idx<0)return stop('tier_invalid');
 if(!policy.events.includes(input.eventType))return stop('webhook_event_not_allowed');
 if(!isHash(input.endpointHash))return stop('endpoint_hash_required');
 if(input.signatureEnabled!==true)return stop('webhook_signature_required');
 if(!Number.isInteger(input.existingEndpoints)||input.existingEndpoints<0)return stop('existing_endpoints_invalid');
 const cap=policy.endpointCaps[idx];
 if(cap===0)return stop('webhook_paid_tier_required');
 if(input.existingEndpoints>=cap)return stop('webhook_endpoint_cap_reached',{derived:{cap,remaining:0}});
 const derived={cap,remainingAfter:cap-input.existingEndpoints-1,dailyDeliveryCap:policy.dailyDeliveryCaps[idx],signatureRequired:true};
 return{ok:true,decision:'webhook_limit_ready_logic_only',derived,...base};}
module.exports={validateWebhookLimitPolicy,checkWebhookLimit};
