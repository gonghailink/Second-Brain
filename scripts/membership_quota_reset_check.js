'use strict';
/** membership_quota_reset_check.js — 会员配额周期重置判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管配额按周期重置：周期须到、用量清零派生、结转上限草案、免费档亦重置不收费。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,quotaResetDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,quotaResetDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

function validateQuotaResetPolicy(p={}){const errors=[];
 if(p.resetEarlyAllowed)errors.push('quota_reset_no_early_reset');
 if(p.unlimitedCarryoverAllowed)errors.push('quota_reset_carryover_must_be_capped');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={carryoverCapPercent:20,cycleDays:30};
 if(p.carryoverCapPercent!==undefined){if(!Number.isInteger(p.carryoverCapPercent)||p.carryoverCapPercent<0||p.carryoverCapPercent>100)errors.push('carryoverCapPercent_out_of_config_range');else cfg.carryoverCapPercent=p.carryoverCapPercent;}
 if(p.cycleDays!==undefined){if(!Number.isInteger(p.cycleDays)||p.cycleDays<1||p.cycleDays>366)errors.push('cycleDays_out_of_config_range');else cfg.cycleDays=p.cycleDays;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,quotaResetDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkQuotaReset(input={}){const g=gate(input);if(g)return g;
 const policy=validateQuotaResetPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const now=parseTime(input.now);if(now===null)return stop('invalid_now');const base=baseOf(input);
 const cycleEndsAt=parseTime(input.cycleEndsAt);if(cycleEndsAt===null)return stop('cycle_end_required');
 if(now<cycleEndsAt)return stop('quota_cycle_not_due');
 if(!Number.isInteger(input.quota)||input.quota<=0)return stop('quota_must_be_positive_integer');
 if(!Number.isInteger(input.used)||input.used<0||input.used>input.quota)return stop('used_out_of_range');
 const unused=input.quota-input.used;
 const carryover=Math.min(unused,Math.floor(input.quota*policy.carryoverCapPercent/100));
 const derived={unused,carryover,forfeited:unused-carryover,newQuota:input.quota+carryover,nextCycleEndsAt:new Date(now+policy.cycleDays*24*3600*1000).toISOString()};
 return{ok:true,decision:'quota_reset_ready_logic_only',derived,...base};}
module.exports={validateQuotaResetPolicy,checkQuotaReset};
