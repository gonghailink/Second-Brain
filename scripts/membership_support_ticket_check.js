'use strict';
/** membership_support_ticket_check.js — 会员支持工单判定（纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/时长/金额只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,supportTicketDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,supportTicketDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];

const PRIORITIES=['low','normal','high','urgent'];
const RESPONSE_HOURS={free:72,entry:48,medium:24,advanced:8};
function validateSupportTicketPolicy(p={}){const errors=[];
 if(p.freeTierNoSupport)errors.push('support_ticket_free_tier_must_be_served');
 if(p.autoCloseWithoutReplyAllowed)errors.push('support_ticket_no_auto_close_without_reply');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={maxReopens:3};
 if(p.maxReopens!==undefined){if(!Number.isInteger(p.maxReopens)||p.maxReopens<0||p.maxReopens>10)errors.push('maxReopens_out_of_config_range');else cfg.maxReopens=p.maxReopens;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,supportTicketDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkSupportTicket(input={}){const g=gate(input);if(g)return g;
 const policy=validateSupportTicketPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const now=parseTime(input.now);if(now===null)return stop('invalid_now');const base=baseOf(input);
 if(!TIERS.includes(input.tier))return stop('tier_invalid');
 if(!PRIORITIES.includes(input.priority))return stop('priority_invalid');
 if(!isRealText(input.subject))return stop('subject_required');
 if(!isHash(input.ticketHash))return stop('ticket_hash_required');
 if(!Number.isInteger(input.reopens)||input.reopens<0)return stop('reopens_invalid');
 if(input.reopens>policy.maxReopens)return stop('reopen_limit_reached');
 const hours=input.priority==='urgent'?Math.max(1,Math.floor(RESPONSE_HOURS[input.tier]/4)):RESPONSE_HOURS[input.tier];
 const derived={responseTargetHours:hours,responseDueAt:new Date(now+hours*3600*1000).toISOString(),reopensRemaining:policy.maxReopens-input.reopens};
 return{ok:true,decision:'support_ticket_ready_logic_only',derived,...base};}
module.exports={validateSupportTicketPolicy,checkSupportTicket};
