'use strict';
/** membership_maintenance_window_check.js — 会员维护窗口判定（纯逻辑，图纸行:会员系统真接线）
 * 专管维护窗口：提前通知草案下限、时长上限、付费用户须通知、结束时刻派生。
 * 铁律：计数/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,maintenanceWindowDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,maintenanceWindowDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});if(!['free','entry','medium','advanced'].includes(input.tier))return stop('tier_invalid');return null;}

function validateMaintenanceWindowPolicy(p={}){const errors=[];
 if(p.noNoticeAllowed)errors.push('maintenance_must_give_notice');
 if(p.paidUsersUnnotified)errors.push('paid_users_must_be_notified');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={minNoticeHours:72,maxDurationHours:8};
 if(p.minNoticeHours!==undefined){if(!Number.isInteger(p.minNoticeHours)||p.minNoticeHours<1||p.minNoticeHours>720)errors.push('minNoticeHours_out_of_config_range');else cfg.minNoticeHours=p.minNoticeHours;}
 if(p.maxDurationHours!==undefined){if(!Number.isInteger(p.maxDurationHours)||p.maxDurationHours<1||p.maxDurationHours>72)errors.push('maxDurationHours_out_of_config_range');else cfg.maxDurationHours=p.maxDurationHours;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,maintenanceWindowDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkMaintenanceWindow(input={}){const g=gate(input);if(g)return g;
 const policy=validateMaintenanceWindowPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const now=parseTime(input.now);if(now===null)return stop('invalid_now');
 const startsAt=parseTime(input.startsAt);if(startsAt===null)return stop('start_required');
 if(!isRealText(input.reasonText))return stop('reason_text_required');
 if(input.paidUsersNotified!==true)return stop('paid_users_must_be_notified');
 if(!Number.isInteger(input.durationHours)||input.durationHours<=0||input.durationHours>policy.maxDurationHours)return stop('duration_out_of_range');
 const noticeHours=(startsAt-now)/3600000;
 if(noticeHours<policy.minNoticeHours)return stop('notice_too_short',{derived:{noticeHours,minNoticeHours:policy.minNoticeHours}});
 return{ok:true,decision:'maintenance_window_ready_logic_only',derived:{noticeHours,durationHours:input.durationHours,endsAt:new Date(startsAt+input.durationHours*3600000).toISOString()},...baseOf(input)};}
module.exports={validateMaintenanceWindowPolicy,checkMaintenanceWindow};
