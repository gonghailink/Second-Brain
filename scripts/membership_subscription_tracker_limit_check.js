'use strict';
/** membership_subscription_tracker_limit_check.js — 会员订阅追踪上限判定（纯逻辑，图纸行:会员系统真接线）
 * 专管订阅追踪上限：按档配额派生剩余/是否超限，计数只认派生不认自报剩余。
 * 铁律：草案配置 configIsDraft 不冒充承诺；平台保留开关 matrix_social
 * 出现即升级停（含管理员 OFF_RESERVED）；凭证字段递归拒绝只报字段名不回显；
 * 纯逻辑不真执行不落库不收费，price=null、sellable=0，真数仍会员0/15，
 * 对版≠已真接线/宿主已真执行（宿主真追踪订阅落库欠接线）。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
const QUOTA={free:5,entry:50,medium:500,advanced:5000};
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,subscriptionTrackerLimitDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,subscriptionTrackerLimitDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});if(!['free','entry','medium','advanced'].includes(input.tier))return stop('tier_invalid');return null;}
function validateSubscriptionTrackerLimitPolicy(p={}){const errors=[];if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');if(p.quotaIsPromise)errors.push('draft_quota_not_promise');return{ok:errors.length===0,errors,configIsDraft:true,price:null,sellable:0,subscriptionTrackerLimitDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkSubscriptionTrackerLimit(input={}){const g=gate(input);if(g)return g;const policy=validateSubscriptionTrackerLimitPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});const used=input.usedTrackedSubscriptions;if(!Number.isInteger(used)||used<0)return stop('used_count_invalid');const quota=QUOTA[input.tier];const remaining=Math.max(0,quota-used);const over=used>quota;if(over)return stop('quota_exceeded',{derived:{quota,used,remaining:0,overBy:used-quota}});return{ok:true,decision:'subscription_tracker_limit_ready_logic_only',derived:{quota,used,remaining,atLimit:remaining===0},...baseOf(input)};}
module.exports={validateSubscriptionTrackerLimitPolicy,checkSubscriptionTrackerLimit};
