'use strict';
/** membership_scheduled_task_check.js — 会员定时任务判定（纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/时长/金额只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,scheduledTaskDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,scheduledTaskDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];
function tierIdx(t){return TIERS.indexOf(t);}

function validateScheduledTaskPolicy(p={}){const errors=[];
 if(p.irreversibleWithoutConfirmAllowed)errors.push('scheduled_task_irreversible_needs_confirm');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={taskCaps:[0,3,10,30],minIntervalMinutes:[0,60,15,5]};
 if(p.taskCaps!==undefined){if(!Array.isArray(p.taskCaps)||p.taskCaps.length!==4||p.taskCaps.some(v=>!Number.isInteger(v)||v<0))errors.push('taskCaps_out_of_config_range');else cfg.taskCaps=p.taskCaps;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,scheduledTaskDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkScheduledTask(input={}){const g=gate(input);if(g)return g;
 const policy=validateScheduledTaskPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const now=parseTime(input.now);if(now===null)return stop('invalid_now');const base=baseOf(input);
 const idx=tierIdx(input.tier);if(idx<0)return stop('tier_invalid');
 if(!isRealText(input.taskName))return stop('task_name_required');
 if(!Number.isInteger(input.existingTasks)||input.existingTasks<0)return stop('existing_tasks_invalid');
 if(!Number.isInteger(input.intervalMinutes)||input.intervalMinutes<=0)return stop('interval_invalid');
 const cap=policy.taskCaps[idx];
 if(cap===0)return stop('scheduled_task_paid_tier_required');
 if(input.existingTasks>=cap)return stop('scheduled_task_cap_reached',{derived:{cap,remaining:0}});
 if(input.intervalMinutes<policy.minIntervalMinutes[idx])return stop('interval_below_tier_minimum',{derived:{minIntervalMinutes:policy.minIntervalMinutes[idx]}});
 if(input.irreversible===true&&input.confirmed!==true)return stop('irreversible_task_confirmation_required');
 const derived={cap,remainingAfter:cap-input.existingTasks-1,nextRunAt:new Date(now+input.intervalMinutes*60000).toISOString(),runsPerDay:Math.floor(1440/input.intervalMinutes)};
 return{ok:true,decision:'scheduled_task_ready_logic_only',derived,...base};}
module.exports={validateScheduledTaskPolicy,checkScheduledTask};
