'use strict';
/** membership_display_name_change_check.js — 会员显示名修改判定（纯逻辑，图纸行:会员系统真接线）
 * 专管按档显示名修改频次：距上次修改须满冷却天数，剩余等待派生，禁冒充官方名。
 * 铁律：计数/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,displayNameChangeDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,displayNameChangeDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});if(!['free','entry','medium','advanced'].includes(input.tier))return stop('tier_invalid');return null;}

const COOLDOWN={free:90,entry:30,medium:7,advanced:1};
function validateDisplayNameChangePolicy(p={}){const errors=[];if(p.noCooldown)errors.push('display_name_cooldown_required');if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');return{ok:errors.length===0,errors,cooldownDays:{...COOLDOWN},configIsDraft:true,price:null,sellable:0,displayNameChangeDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkDisplayNameChange(input={}){const g=gate(input);if(g)return g;const policy=validateDisplayNameChangePolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});if(!isRealText(input.newName))return stop('new_name_required');if(input.impersonatesPlatform)return stop('platform_impersonation_forbidden');if(!Number.isInteger(input.daysSinceLast)||input.daysSinceLast<0)return stop('days_since_last_must_be_nonnegative_integer');const cooldown=COOLDOWN[input.tier];if(input.daysSinceLast<cooldown)return stop('display_name_cooldown',{derived:{cooldownDays:cooldown,waitDays:cooldown-input.daysSinceLast}});return{ok:true,decision:'display_name_change_ready_logic_only',derived:{cooldownDays:cooldown,waitDays:0},...baseOf(input)};}
module.exports={validateDisplayNameChangePolicy,checkDisplayNameChange};
