'use strict';
/** membership_report_schedule_check.js — 会员定时报告判定（纯逻辑，图纸行:会员系统真接线）
 * 专管定时报告：按档份数、频率白名单、收件人上限、时区须自选不猜。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,reportScheduleDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,reportScheduleDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];
function tierOk(t){return TIERS.includes(t);}

const FREQUENCIES=['daily','weekly','monthly'];
const TIER_CAPS={free:0,entry:1,medium:3,advanced:10};
function validateReportSchedulePolicy(p={}){const errors=[];
 if(p.guessTimezoneAllowed)errors.push('timezone_self_chosen_never_guessed');
 if(p.unlimitedRecipientsAllowed)errors.push('recipients_must_be_capped');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={maxRecipients:5};
 if(p.maxRecipients!==undefined){if(!Number.isInteger(p.maxRecipients)||p.maxRecipients<1||p.maxRecipients>20)errors.push('maxRecipients_out_of_config_range');else cfg.maxRecipients=p.maxRecipients;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,reportScheduleDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkReportSchedule(input={}){const g=gate(input);if(g)return g;
 const policy=validateReportSchedulePolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 if(!tierOk(input.tier))return stop('tier_invalid');const base=baseOf(input);
 if(!FREQUENCIES.includes(input.frequency))return stop('frequency_not_whitelisted');
 if(!isRealText(input.timezone))return stop('timezone_self_chosen_required');
 if(!Array.isArray(input.recipients)||input.recipients.length===0)return stop('recipients_required');
 if(input.recipients.some(r=>typeof r!=='string'||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(r)))return stop('recipient_email_invalid');
 const recipients=[...new Set(input.recipients.map(r=>r.toLowerCase()))];
 if(recipients.length>policy.maxRecipients)return stop('recipients_over_cap',{cap:policy.maxRecipients});
 if(!Number.isInteger(input.existingSchedules)||input.existingSchedules<0)return stop('existing_schedules_invalid');
 const cap=TIER_CAPS[input.tier];
 if(input.existingSchedules>=cap)return stop('schedule_count_over_tier_cap',{cap});
 const derived={cap,recipientCount:recipients.length,remainingAfter:cap-input.existingSchedules-1};
 return{ok:true,decision:'report_schedule_ready_logic_only',derived,...base};}
module.exports={validateReportSchedulePolicy,checkReportSchedule,FREQUENCIES,TIER_CAPS};
