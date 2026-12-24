'use strict';
/** membership_version_history_check.js — 会员版本历史保留判定（纯逻辑，图纸行:会员系统真接线）
 * 专管按档版本保留天数：期内可恢复、过期派生计数，恢复不覆盖现版须留副本。
 * 铁律：计数/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,versionHistoryDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,versionHistoryDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});if(!['free','entry','medium','advanced'].includes(input.tier))return stop('tier_invalid');return null;}

const RETENTION_DAYS={free:7,entry:30,medium:90,advanced:365};
function validateVersionHistoryPolicy(p={}){const errors=[];
 if(p.unlimitedRetention)errors.push('retention_must_be_capped');
 if(p.restoreOverwritesCurrent)errors.push('restore_must_keep_current_copy');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 return{ok:errors.length===0,errors,retentionDays:{...RETENTION_DAYS},configIsDraft:true,price:null,sellable:0,versionHistoryDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkVersionHistory(input={}){const g=gate(input);if(g)return g;
 const policy=validateVersionHistoryPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 if(!Array.isArray(input.versionAgesDays)||input.versionAgesDays.some(a=>typeof a!=='number'||a<0))return stop('version_ages_invalid');
 if(typeof input.targetAgeDays!=='number'||input.targetAgeDays<0)return stop('target_age_invalid');
 const retentionDays=RETENTION_DAYS[input.tier];
 const restorable=input.versionAgesDays.filter(a=>a<=retentionDays).length;
 const expired=input.versionAgesDays.length-restorable;
 if(input.targetAgeDays>retentionDays)return stop('version_expired',{derived:{retentionDays,restorable,expired}});
 return{ok:true,decision:'version_restore_ready_logic_only',derived:{retentionDays,restorable,expired,keepsCurrentCopy:true},...baseOf(input)};}
module.exports={validateVersionHistoryPolicy,checkVersionHistory};
