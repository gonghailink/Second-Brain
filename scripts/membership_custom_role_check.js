'use strict';
/** membership_custom_role_check.js — 会员自定义角色判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管团队自定义角色：付费档起、权限白名单、禁提权到主人、角色数上限草案。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,customRoleDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,customRoleDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

const PERMISSIONS=['read','write','invite','billing_view','export','manage_sources'];
function validateCustomRolePolicy(p={}){const errors=[];
 if(p.ownerEscalationAllowed)errors.push('custom_role_no_owner_escalation');
 if(p.freeTierAllowed)errors.push('custom_role_paid_tier_only');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={maxRoles:10};
 if(p.maxRoles!==undefined){if(!Number.isInteger(p.maxRoles)||p.maxRoles<1||p.maxRoles>100)errors.push('maxRoles_out_of_config_range');else cfg.maxRoles=p.maxRoles;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,customRoleDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkCustomRole(input={}){const g=gate(input);if(g)return g;
 const policy=validateCustomRolePolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const base=baseOf(input);
 if(input.tier==='free'||input.tier==='entry')return stop('custom_role_requires_medium_or_above');
 if(!isRealText(input.roleName))return stop('role_name_required');
 if(!Array.isArray(input.permissions)||input.permissions.length===0)return stop('permissions_required');
 if(new Set(input.permissions).size!==input.permissions.length)return stop('permissions_duplicated');
 const bad=input.permissions.filter(x=>!PERMISSIONS.includes(x));if(bad.length)return stop('permission_not_allowlisted',{permissions:bad});
 if(!Number.isInteger(input.existingRoleCount)||input.existingRoleCount<0)return stop('existing_role_count_invalid');
 if(input.existingRoleCount>=policy.maxRoles)return stop('custom_role_cap_reached');
 const derived={permissionCount:input.permissions.length,roleCountAfter:input.existingRoleCount+1};
 return{ok:true,decision:'custom_role_ready_logic_only',derived,...base};}
module.exports={validateCustomRolePolicy,checkCustomRole,PERMISSIONS};
