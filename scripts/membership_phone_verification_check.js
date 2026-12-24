'use strict';
/** membership_phone_verification_check.js — 会员手机号验证判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管手机号验证：E164格式、验证码只认哈希、尝试上限、过期与重发冷却、一号一账号。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,phoneVerificationDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,phoneVerificationDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

function validatePhoneVerificationPolicy(p={}){const errors=[];
 if(p.plaintextCodeAllowed)errors.push('phone_code_hash_only');
 if(p.sharedPhoneAllowed)errors.push('one_phone_one_account');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={maxAttempts:5,codeTtlMinutes:10,resendCooldownSeconds:60};
 if(p.maxAttempts!==undefined){if(!Number.isInteger(p.maxAttempts)||p.maxAttempts<1||p.maxAttempts>10)errors.push('maxAttempts_out_of_config_range');else cfg.maxAttempts=p.maxAttempts;}
 if(p.codeTtlMinutes!==undefined){if(!Number.isInteger(p.codeTtlMinutes)||p.codeTtlMinutes<1||p.codeTtlMinutes>60)errors.push('codeTtlMinutes_out_of_config_range');else cfg.codeTtlMinutes=p.codeTtlMinutes;}
 if(p.resendCooldownSeconds!==undefined){if(!Number.isInteger(p.resendCooldownSeconds)||p.resendCooldownSeconds<0||p.resendCooldownSeconds>600)errors.push('resendCooldownSeconds_out_of_config_range');else cfg.resendCooldownSeconds=p.resendCooldownSeconds;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,phoneVerificationDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkPhoneVerification(input={}){const g=gate(input);if(g)return g;
 const policy=validatePhoneVerificationPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const now=parseTime(input.now);if(now===null)return stop('invalid_now');const base=baseOf(input);
 if(typeof input.phone!=='string'||!/^\+[1-9]\d{6,14}$/.test(input.phone))return stop('phone_e164_required');
 if(input.phoneBoundToOther===true)return stop('one_phone_one_account');
 if(!isHash(input.codeHash))return stop('phone_code_hash_only');
 const sentAt=parseTime(input.sentAt);if(sentAt===null||sentAt>now)return stop('invalid_sent_time');
 if(!Number.isInteger(input.attempts)||input.attempts<0)return stop('attempts_invalid');
 const derived={attemptsRemaining:Math.max(0,policy.maxAttempts-input.attempts),expiresAt:new Date(sentAt+policy.codeTtlMinutes*60*1000).toISOString()};
 if(input.attempts>=policy.maxAttempts)return{ok:true,decision:'phone_verification_locked_logic_only',derived,...base};
 if(now>sentAt+policy.codeTtlMinutes*60*1000)return{ok:true,decision:'phone_code_expired_logic_only',derived,...base};
 if(input.resendRequested===true){
   const since=(now-sentAt)/1000;
   if(since<policy.resendCooldownSeconds)return{ok:true,decision:'phone_resend_cooldown_logic_only',derived:{...derived,cooldownRemainingSeconds:Math.ceil(policy.resendCooldownSeconds-since)},...base};
   return{ok:true,decision:'phone_resend_ready_logic_only',derived,...base};}
 if(input.presentedHash!==undefined){
   if(!isHash(input.presentedHash))return stop('phone_code_hash_only');
   if(input.presentedHash!==input.codeHash)return{ok:true,decision:'phone_code_mismatch_logic_only',derived,...base};
   return{ok:true,decision:'phone_verified_logic_only',derived,...base};}
 return{ok:true,decision:'phone_code_sent_logic_only',derived,...base};}
module.exports={validatePhoneVerificationPolicy,checkPhoneVerification};
