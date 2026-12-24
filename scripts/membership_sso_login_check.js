'use strict';
/** membership_sso_login_check.js — 会员SSO单点登录判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管企业SSO：域名须核验、协议白名单、邮箱域须匹配、强制SSO禁密码回退。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,ssoDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,ssoDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

const PROTOCOLS=['saml','oidc'];
function validateSsoLoginPolicy(p={}){const errors=[];
 if(p.unverifiedDomainAllowed)errors.push('sso_domain_must_be_verified');
 if(p.passwordFallbackWhenEnforced)errors.push('sso_enforced_no_password_fallback');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 return{ok:errors.length===0,errors,configIsDraft:true,price:null,sellable:0,ssoDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkSsoLogin(input={}){const g=gate(input);if(g)return g;
 const policy=validateSsoLoginPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const base=baseOf(input);
 if(!PROTOCOLS.includes(input.protocol))return stop('sso_protocol_not_whitelisted');
 if(input.domainVerified!==true)return stop('sso_domain_not_verified');
 if(!isRealText(input.domain)||!input.domain.includes('.'))return stop('sso_domain_required');
 if(typeof input.email!=='string'||!input.email.toLowerCase().endsWith('@'+input.domain.toLowerCase()))return stop('sso_email_domain_mismatch');
 if(!isHash(input.idpMetadataHash))return stop('sso_idp_metadata_hash_required');
 if(input.ssoEnforced===true&&input.loginMethod==='password')return stop('sso_enforced_password_login_blocked');
 const derived={jitProvisioning:input.jitProvisioning===true,protocol:input.protocol};
 return{ok:true,decision:'sso_ready_logic_only',derived,...base};}
module.exports={validateSsoLoginPolicy,checkSsoLogin,PROTOCOLS};
