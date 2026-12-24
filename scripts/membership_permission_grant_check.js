'use strict';
/** membership_permission_grant_check.js — 会员权限授予判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管临时权限授予：授予人须有该权、期限上限草案、不可转授、到期自动收回派生。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,permissionGrantDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,permissionGrantDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

function validatePermissionGrantPolicy(p={}){const errors=[];
 if(p.regrantAllowed)errors.push('permission_grant_no_regrant');
 if(p.permanentAllowed)errors.push('permission_grant_must_expire');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={maxGrantDays:30};
 if(p.maxGrantDays!==undefined){if(!Number.isInteger(p.maxGrantDays)||p.maxGrantDays<1||p.maxGrantDays>365)errors.push('maxGrantDays_out_of_config_range');else cfg.maxGrantDays=p.maxGrantDays;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,permissionGrantDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkPermissionGrant(input={}){const g=gate(input);if(g)return g;
 const policy=validatePermissionGrantPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const now=parseTime(input.now);if(now===null)return stop('invalid_now');const base=baseOf(input);
 if(!isRealText(input.permission))return stop('permission_required');
 if(input.grantorHasPermission!==true)return stop('grantor_lacks_permission');
 if(input.granteeId===input.userId)return stop('cannot_grant_to_self');
 if(typeof input.granteeId!=='string'||!input.granteeId.trim())return stop('grantee_required');
 if(!Number.isInteger(input.grantDays)||input.grantDays<1||input.grantDays>policy.maxGrantDays)return stop('grant_days_out_of_range');
 const derived={expiresAt:new Date(now+input.grantDays*24*3600*1000).toISOString(),autoRevoke:true};
 return{ok:true,decision:'permission_grant_ready_logic_only',derived,...base};}
module.exports={validatePermissionGrantPolicy,checkPermissionGrant};
