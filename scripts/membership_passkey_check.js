'use strict';
/** membership_passkey_check.js — 会员通行密钥判定：只认凭证哈希、证明须验证、备份登录方式、末把钥匙不许删（纯逻辑，图纸行:会员系统真接线）
 * 铁律：平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 计数/时长/金额只认派生；草案配置 configIsDraft 不冒充承诺；
 * 凭证字段递归拒绝只报字段名；纯逻辑不落库不真执行，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','idNumber','passportNumber','inviteCodePlain','passkeyPrivateKey'];
function findForbidden(v,s=new Set()){if(!v||typeof v!=='object'||s.has(v))return null;s.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN.includes(k))return k;const h=findForbidden(val,s);if(h)return h;}return null;}
function pt(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function real(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function hashOk(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
const DAY=24*3600*1000;
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,passkeyDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function baseOf(i){return{userId:i.userId,tier:i.tier,configIsDraft:true,charge:0,price:null,sellable:0,passkeyDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function prelude(i,policyFn){const f=findForbidden(i);if(f)return stop('forbidden_field_present',{field:f});const p=policyFn(i.policy);if(!p.ok)return stop('policy_invalid',{errors:p.errors});if(typeof i.userId!=='string'||!i.userId.trim())return stop('user_id_required');const now=pt(i.now);if(now===null)return stop('invalid_now');const cells=i.caseCells||i.features||[];if(Array.isArray(cells))for(const c of cells){const fe=c&&typeof c==='object'?c.feature:c;if(RESERVED.includes(fe))return stop('platform_reserved_escalate',{feature:fe});}return{policy:p,now};}

const TRANSPORTS=['internal','usb','nfc','ble','hybrid'];
function validatePasskeyPolicy(p={}){const e=[];if(p.removeLastLoginAllowed)e.push('must_keep_one_login_method');const c={maxPasskeys:10};if(p.maxPasskeys!==undefined){if(!Number.isInteger(p.maxPasskeys)||p.maxPasskeys<1||p.maxPasskeys>50)e.push('maxPasskeys_out_of_config_range');else c.maxPasskeys=p.maxPasskeys;}return{ok:e.length===0,errors:e,...c,configIsDraft:true,price:null,sellable:0,matrixSocial:'OFF_RESERVED'};}
function checkPasskey(i={}){const pre=prelude(i,validatePasskeyPolicy);if(pre.decision)return pre;if(!Array.isArray(i.credentials))return stop('credentials_must_be_array');const hashes=i.credentials.map(c=>c&&c.credentialIdHash);if(hashes.some(h=>!hashOk(h)))return stop('credential_hash_required');if(new Set(hashes).size!==hashes.length)return stop('duplicate_credential');for(const c of i.credentials){if(!Array.isArray(c.transports)||c.transports.some(t=>!TRANSPORTS.includes(t)))return stop('invalid_transport');}const derived={passkeyCount:hashes.length,maxPasskeys:pre.policy.maxPasskeys,hasBackup:i.recoveryCodeSet===true||hashes.length>=2};if(i.action==='add'){if(!hashOk(i.newCredentialIdHash))return stop('credential_hash_required');if(hashes.includes(i.newCredentialIdHash))return{ok:true,decision:'passkey_already_registered_logic_only',derived,...baseOf(i)};if(i.attestationVerified!==true)return stop('attestation_must_be_verified');if(hashes.length>=pre.policy.maxPasskeys)return{ok:true,decision:'passkey_limit_reached_logic_only',derived,...baseOf(i)};if(hashes.length===0&&i.recoveryCodeSet!==true)return{ok:true,decision:'passkey_needs_backup_logic_only',derived,...baseOf(i)};return{ok:true,decision:'passkey_add_allowed_logic_only',derived,...baseOf(i)};}if(i.action==='remove'){if(!hashes.includes(i.removeCredentialIdHash))return stop('credential_not_found');if(hashes.length===1&&i.alternativeLogin!==true)return stop('cannot_remove_last_login_method');return{ok:true,decision:'passkey_remove_allowed_logic_only',derived,...baseOf(i)};}return stop('invalid_passkey_action');}
module.exports={validatePasskeyPolicy,checkPasskey};
