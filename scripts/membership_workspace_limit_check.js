'use strict';
/** membership_workspace_limit_check.js — 会员工作区数量判定（纯逻辑，图纸行:会员系统真接线）
 * 专管按档工作区上限：现数未达上限才可新建，剩余派生，永不无限。
 * 铁律：计数/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,workspaceLimitDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,workspaceLimitDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});if(!['free','entry','medium','advanced'].includes(input.tier))return stop('tier_invalid');return null;}

const LIMITS={free:1,entry:3,medium:10,advanced:30};
function validateWorkspaceLimitPolicy(p={}){const errors=[];
 if(p.unlimitedAllowed)errors.push('workspace_limit_must_be_capped');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 return{ok:errors.length===0,errors,limits:{...LIMITS},configIsDraft:true,price:null,sellable:0,workspaceLimitDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkWorkspaceLimit(input={}){const g=gate(input);if(g)return g;
 const policy=validateWorkspaceLimitPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 if(!Number.isInteger(input.current)||input.current<0)return stop('current_must_be_nonnegative_integer');
 const limit=LIMITS[input.tier];
 if(input.current>=limit)return stop('workspace_limit_reached',{derived:{limit,current:input.current,remaining:0}});
 return{ok:true,decision:'workspace_create_ready_logic_only',derived:{limit,current:input.current,remaining:limit-input.current,afterCreate:input.current+1},...baseOf(input)};}
module.exports={validateWorkspaceLimitPolicy,checkWorkspaceLimit};
