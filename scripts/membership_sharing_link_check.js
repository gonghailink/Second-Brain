'use strict';
/** membership_sharing_link_check.js — 会员数据分享链接判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管只读分享链接：过期草案、访问上限、只认链接哈希、敏感数据禁公开链接。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,sharingLinkDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,sharingLinkDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

function validateSharingLinkPolicy(p={}){const errors=[];
 if(p.neverExpiresAllowed)errors.push('sharing_link_must_expire');
 if(p.sensitivePublicAllowed)errors.push('sharing_link_no_sensitive_public');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={expireDays:30,maxViews:100};
 if(p.expireDays!==undefined){if(!Number.isInteger(p.expireDays)||p.expireDays<1||p.expireDays>365)errors.push('expireDays_out_of_config_range');else cfg.expireDays=p.expireDays;}
 if(p.maxViews!==undefined){if(!Number.isInteger(p.maxViews)||p.maxViews<1||p.maxViews>10000)errors.push('maxViews_out_of_config_range');else cfg.maxViews=p.maxViews;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,sharingLinkDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkSharingLink(input={}){const g=gate(input);if(g)return g;
 const policy=validateSharingLinkPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const now=parseTime(input.now);if(now===null)return stop('invalid_now');const base=baseOf(input);
 if(!isRealText(input.resourceRef))return stop('resource_ref_required');
 if(input.sensitive===true&&input.publicLink===true)return stop('sharing_link_no_sensitive_public');
 if(input.readOnly!==true)return stop('sharing_link_must_be_read_only');
 if(!isHash(input.linkHash))return stop('link_hash_required');
 const derived={expiresAt:new Date(now+policy.expireDays*24*3600*1000).toISOString(),maxViews:policy.maxViews,readOnly:true};
 return{ok:true,decision:'sharing_link_ready_logic_only',derived,...base};}
module.exports={validateSharingLinkPolicy,checkSharingLink};
