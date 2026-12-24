'use strict';
/** membership_priority_queue_check.js — 会员优先队列判定（纯逻辑，图纸行:会员系统真接线）
 * 专管算力优先队列：权重按档、免费不饿死保底、等待估算派生不承诺。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,priorityQueueDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,priorityQueueDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];
function tierOk(t){return TIERS.includes(t);}

const TIER_WEIGHTS={free:1,entry:2,medium:4,advanced:8};
function validatePriorityQueuePolicy(p={}){const errors=[];
 if(p.freeStarvationAllowed)errors.push('free_tier_never_starved');
 if(p.guaranteedWaitAllowed)errors.push('wait_estimate_never_guaranteed');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={freeFloorPercent:10,secondsPerJob:30};
 if(p.freeFloorPercent!==undefined){if(!Number.isInteger(p.freeFloorPercent)||p.freeFloorPercent<1||p.freeFloorPercent>50)errors.push('freeFloorPercent_out_of_config_range');else cfg.freeFloorPercent=p.freeFloorPercent;}
 if(p.secondsPerJob!==undefined){if(!Number.isInteger(p.secondsPerJob)||p.secondsPerJob<1||p.secondsPerJob>600)errors.push('secondsPerJob_out_of_config_range');else cfg.secondsPerJob=p.secondsPerJob;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,priorityQueueDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkPriorityQueue(input={}){const g=gate(input);if(g)return g;
 const policy=validatePriorityQueuePolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 if(!tierOk(input.tier))return stop('tier_invalid');const base=baseOf(input);
 for(const k of['jobsAheadSameTier','jobsAheadHigherTier']){if(!Number.isInteger(input[k])||input[k]<0)return stop(k+'_invalid');}
 const weight=TIER_WEIGHTS[input.tier];
 const effectiveAhead=input.jobsAheadHigherTier+Math.ceil(input.jobsAheadSameTier/weight);
 const derived={weight,effectiveAhead,estimatedWaitSeconds:effectiveAhead*policy.secondsPerJob,freeFloorPercent:policy.freeFloorPercent,waitGuaranteed:false};
 return{ok:true,decision:'priority_queue_ready_logic_only',derived,...base};}
module.exports={validatePriorityQueuePolicy,checkPriorityQueue,TIER_WEIGHTS};
