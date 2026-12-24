'use strict';
/** membership_guest_access_check.js — 会员访客访问判定（纯逻辑，图纸行:会员系统真接线）
 * 专管按档访客席位：免费无访客、期限草案上限、访客永不管理员。
 * 铁律：计数/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,guestAccessDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,guestAccessDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});if(!['free','entry','medium','advanced'].includes(input.tier))return stop('tier_invalid');return null;}

const LIMITS={free:0,entry:2,medium:5,advanced:20};
function validateGuestAccessPolicy(p={}){const errors=[];
 if(p.guestAdminAllowed)errors.push('guest_must_never_be_admin');
 if(p.unlimitedGuests)errors.push('guests_must_be_capped');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={maxGuestDays:7};
 if(p.maxGuestDays!==undefined){if(!Number.isInteger(p.maxGuestDays)||p.maxGuestDays<1||p.maxGuestDays>90)errors.push('maxGuestDays_out_of_config_range');else cfg.maxGuestDays=p.maxGuestDays;}
 return{ok:errors.length===0,errors,limits:{...LIMITS},...cfg,configIsDraft:true,price:null,sellable:0,guestAccessDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkGuestAccess(input={}){const g=gate(input);if(g)return g;
 const policy=validateGuestAccessPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 if(!Number.isInteger(input.currentGuests)||input.currentGuests<0)return stop('current_guests_invalid');
 if(input.guestRole==='admin')return stop('guest_must_never_be_admin');
 if(!['viewer','commenter','editor'].includes(input.guestRole))return stop('guest_role_invalid');
 if(!Number.isInteger(input.guestDays)||input.guestDays<=0||input.guestDays>policy.maxGuestDays)return stop('guest_days_out_of_range');
 const limit=LIMITS[input.tier];
 if(input.currentGuests>=limit)return stop('guest_limit_reached',{derived:{limit,currentGuests:input.currentGuests,remaining:0}});
 return{ok:true,decision:'guest_invite_ready_logic_only',derived:{limit,currentGuests:input.currentGuests,remaining:limit-input.currentGuests,guestDays:input.guestDays},...baseOf(input)};}
module.exports={validateGuestAccessPolicy,checkGuestAccess};
