'use strict';
/** membership_notification_digest_check.js — 会员通知摘要判定（纯逻辑，图纸行:会员系统真接线）
 * 专管按档通知摘要频率：频率须在档位白名单，免费只每日，高级可实时。
 * 铁律：计数/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,notificationDigestDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,notificationDigestDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});if(!['free','entry','medium','advanced'].includes(input.tier))return stop('tier_invalid');return null;}

const FREQ={free:['daily'],entry:['daily','twice_daily'],medium:['daily','twice_daily','hourly'],advanced:['daily','twice_daily','hourly','realtime']};
function validateNotificationDigestPolicy(p={}){const errors=[];if(p.realtimeFree)errors.push('notification_digest_must_be_tiered');if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');return{ok:errors.length===0,errors,frequencies:FREQ,configIsDraft:true,price:null,sellable:0,notificationDigestDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkNotificationDigest(input={}){const g=gate(input);if(g)return g;const policy=validateNotificationDigestPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});const allowed=FREQ[input.tier];if(!allowed.includes(input.frequency))return stop('digest_frequency_not_in_tier',{derived:{allowed:[...allowed],frequency:input.frequency||null}});return{ok:true,decision:'notification_digest_ready_logic_only',derived:{frequency:input.frequency,allowedCount:allowed.length},...baseOf(input)};}
module.exports={validateNotificationDigestPolicy,checkNotificationDigest};
