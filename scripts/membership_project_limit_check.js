'use strict';
/** membership_project_limit_check.js — 会员项目数量判定（纯逻辑，图纸行:会员系统真接线）
 * 专管按档活跃项目上限：归档不计数，活跃数派生剩余，永不无限。
 * 铁律：计数/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,projectLimitDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,projectLimitDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});if(!['free','entry','medium','advanced'].includes(input.tier))return stop('tier_invalid');return null;}

const LIMITS={free:3,entry:20,medium:100,advanced:500};
function validateProjectLimitPolicy(p={}){const errors=[];
 if(p.unlimitedAllowed)errors.push('project_limit_must_be_capped');
 if(p.archivedCounts)errors.push('archived_must_not_count');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 return{ok:errors.length===0,errors,limits:{...LIMITS},configIsDraft:true,price:null,sellable:0,projectLimitDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkProjectLimit(input={}){const g=gate(input);if(g)return g;
 const policy=validateProjectLimitPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 if(!Number.isInteger(input.active)||input.active<0)return stop('active_must_be_nonnegative_integer');
 const archived=input.archived===undefined?0:input.archived;
 if(!Number.isInteger(archived)||archived<0)return stop('archived_must_be_nonnegative_integer');
 const limit=LIMITS[input.tier];
 if(input.active>=limit)return stop('project_limit_reached',{derived:{limit,active:input.active,archived,remaining:0}});
 return{ok:true,decision:'project_create_ready_logic_only',derived:{limit,active:input.active,archived,remaining:limit-input.active,afterCreate:input.active+1},...baseOf(input)};}
module.exports={validateProjectLimitPolicy,checkProjectLimit};
