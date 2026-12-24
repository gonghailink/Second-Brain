'use strict';
/** membership_recovery_code_check.js — 会员恢复码判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管恢复码：只认哈希、单次使用、重新生成作废旧码、剩余低量预警、明文拒绝。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,recoveryCodeDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,recoveryCodeDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

function validateRecoveryCodePolicy(p={}){const errors=[];
 if(p.plaintextStoredAllowed)errors.push('recovery_codes_hash_only');
 if(p.reuseAllowed)errors.push('recovery_code_single_use');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={codeCount:10,lowRemaining:2};
 if(p.codeCount!==undefined){if(!Number.isInteger(p.codeCount)||p.codeCount<4||p.codeCount>20)errors.push('codeCount_out_of_config_range');else cfg.codeCount=p.codeCount;}
 if(p.lowRemaining!==undefined){if(!Number.isInteger(p.lowRemaining)||p.lowRemaining<0||p.lowRemaining>5)errors.push('lowRemaining_out_of_config_range');else cfg.lowRemaining=p.lowRemaining;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,recoveryCodeDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkRecoveryCode(input={}){const g=gate(input);if(g)return g;
 const policy=validateRecoveryCodePolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const base=baseOf(input);
 if(input.action==='generate'){
   if(!Array.isArray(input.codeHashes)||input.codeHashes.length!==policy.codeCount)return stop('recovery_code_count_mismatch');
   if(input.codeHashes.some(h=>!isHash(h)))return stop('recovery_codes_hash_only');
   if(new Set(input.codeHashes).size!==input.codeHashes.length)return stop('recovery_code_hashes_duplicated');
   return{ok:true,decision:'recovery_codes_generate_ready_logic_only',derived:{totalCount:policy.codeCount,remainingCount:policy.codeCount,oldCodesInvalidated:input.regenerate===true},...base};}
 if(input.action==='use'){
   if(!isHash(input.presentedHash))return stop('recovery_codes_hash_only');
   if(!Array.isArray(input.unusedHashes))return stop('unused_hashes_required');
   if(Array.isArray(input.usedHashes)&&input.usedHashes.includes(input.presentedHash))return stop('recovery_code_already_used');
   if(!input.unusedHashes.includes(input.presentedHash))return stop('recovery_code_not_recognised');
   const remaining=input.unusedHashes.length-1;
   return{ok:true,decision:'recovery_code_use_ready_logic_only',derived:{remainingCount:remaining,lowRemainingWarning:remaining<=policy.lowRemaining},...base};}
 return stop('recovery_code_action_invalid');}
module.exports={validateRecoveryCodePolicy,checkRecoveryCode};
