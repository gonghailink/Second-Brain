'use strict';
/** membership_compute_quota_check.js — 会员算力配额判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管算力配额：四档配额草案、用量率派生、超额停非必需、必需功能不误停、重置时刻。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,computeQuotaDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,computeQuotaDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

const QUOTAS={free:100,entry:1000,medium:5000,advanced:20000};
function validateComputeQuotaPolicy(p={}){const errors=[];
 if(p.essentialBlockedWhenOver)errors.push('essential_never_blocked_by_quota');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={quotas:{...QUOTAS},warnPercent:80};
 if(p.quotas!==undefined){let prev=-1;for(const t of Object.keys(QUOTAS)){const v=p.quotas[t];if(v!==undefined){if(!Number.isInteger(v)||v<=0)errors.push('quotas_out_of_config_range');else{cfg.quotas[t]=v;}}}const vals=Object.keys(QUOTAS).map(t=>cfg.quotas[t]);if(vals.some((v,i)=>i>0&&v<vals[i-1]))errors.push('quotas_must_be_monotonic');}
 if(p.warnPercent!==undefined){if(!Number.isInteger(p.warnPercent)||p.warnPercent<1||p.warnPercent>99)errors.push('warnPercent_out_of_config_range');else cfg.warnPercent=p.warnPercent;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,computeQuotaDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkComputeQuota(input={}){const g=gate(input);if(g)return g;
 const policy=validateComputeQuotaPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const base=baseOf(input);
 const quota=policy.quotas[input.tier];if(quota===undefined)return stop('tier_invalid');
 if(!Number.isInteger(input.usedUnits)||input.usedUnits<0)return stop('used_units_invalid');
 if(!Number.isInteger(input.requestUnits)||input.requestUnits<=0)return stop('request_units_invalid');
 const resetAt=parseTime(input.resetAt);if(resetAt===null)return stop('reset_time_required');
 const projected=input.usedUnits+input.requestUnits;
 const derived={quotaUnits:quota,usedUnits:input.usedUnits,projectedUnits:projected,remainingUnits:Math.max(0,quota-input.usedUnits),usagePercent:Math.floor(input.usedUnits*100/quota),resetAt:input.resetAt};
 if(input.essential===true)return{ok:true,decision:'compute_essential_allowed_logic_only',derived,...base};
 if(projected>quota)return{ok:true,decision:'compute_quota_exceeded_logic_only',derived,...base};
 if(derived.usagePercent>=policy.warnPercent)return{ok:true,decision:'compute_quota_warning_logic_only',derived,...base};
 return{ok:true,decision:'compute_quota_ok_logic_only',derived,...base};}
module.exports={validateComputeQuotaPolicy,checkComputeQuota,QUOTAS};
