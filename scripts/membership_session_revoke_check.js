'use strict';
/** membership_session_revoke_check.js — 会员会话吊销判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管会话吊销：只能吊销自己、当前会话须确认、吊销全部须重新验证、剩余数派生。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,sessionRevokeDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,sessionRevokeDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

function validateSessionRevokePolicy(p={}){const errors=[];
 if(p.revokeOthersAllowed)errors.push('session_revoke_own_only');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 return{ok:errors.length===0,errors,configIsDraft:true,price:null,sellable:0,sessionRevokeDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkSessionRevoke(input={}){const g=gate(input);if(g)return g;
 const policy=validateSessionRevokePolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const base=baseOf(input);
 if(!Array.isArray(input.sessions)||input.sessions.length===0)return stop('sessions_required');
 const ids=input.sessions.map(s=>s&&s.id);
 if(ids.some(id=>!isRealText(id)))return stop('session_id_required');
 if(new Set(ids).size!==ids.length)return stop('session_ids_duplicated');
 if(input.sessions.some(s=>s.ownerId!==input.userId))return stop('session_revoke_own_only');
 if(input.revokeAll===true){
   if(input.reauthenticated!==true)return stop('revoke_all_requires_reauthentication');
   return{ok:true,decision:'session_revoke_all_ready_logic_only',derived:{revokedCount:ids.length,remainingCount:0},...base};}
 if(!ids.includes(input.targetSessionId))return stop('target_session_not_found');
 const target=input.sessions.find(s=>s.id===input.targetSessionId);
 if(target.current===true&&input.confirmed!==true)return stop('revoke_current_session_requires_confirm');
 return{ok:true,decision:'session_revoke_ready_logic_only',derived:{revokedCount:1,remainingCount:ids.length-1},...base};}
module.exports={validateSessionRevokePolicy,checkSessionRevoke};
