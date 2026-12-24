'use strict';
/** membership_quiet_hours_check.js — 会员免打扰时段判定（纯逻辑，图纸行:会员系统真接线）
 * 专管免打扰时段：起止小时合法且时长派生，紧急通知永不被免打扰吞掉。
 * 铁律：计数/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,quietHoursDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,quietHoursDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});if(!['free','entry','medium','advanced'].includes(input.tier))return stop('tier_invalid');return null;}

function validateQuietHoursPolicy(p={}){const errors=[];if(p.emergencySilenced)errors.push('emergency_must_break_quiet_hours');if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');return{ok:errors.length===0,errors,configIsDraft:true,price:null,sellable:0,quietHoursDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkQuietHours(input={}){const g=gate(input);if(g)return g;const policy=validateQuietHoursPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});if(!Number.isInteger(input.startHour)||input.startHour<0||input.startHour>23)return stop('start_hour_invalid');if(!Number.isInteger(input.endHour)||input.endHour<0||input.endHour>23)return stop('end_hour_invalid');if(input.startHour===input.endHour)return stop('quiet_hours_empty_or_full_day');const duration=(input.endHour-input.startHour+24)%24;return{ok:true,decision:'quiet_hours_ready_logic_only',derived:{startHour:input.startHour,endHour:input.endHour,durationHours:duration,emergencyBreaks:true},...baseOf(input)};}
module.exports={validateQuietHoursPolicy,checkQuietHours};
