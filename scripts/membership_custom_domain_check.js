'use strict';
/** membership_custom_domain_check.js — 会员自定义域名判定（纯逻辑，图纸行:会员系统真接线）
 * 专管自定义域名：中级起、所有权须验证、SSL须开、平台域名永不许冒充。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,customDomainDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,customDomainDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];
function tierOk(t){return TIERS.includes(t);}

const TIER_CAPS={free:0,entry:0,medium:1,advanced:3};
const PLATFORM_SUFFIXES=['333200.xyz','nexusprime.example'];
function validateCustomDomainPolicy(p={}){const errors=[];
 if(p.unverifiedAllowed)errors.push('domain_ownership_must_verify');
 if(p.plainHttpAllowed)errors.push('domain_ssl_required');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={maxDomainsCap:3};
 if(p.maxDomainsCap!==undefined){if(!Number.isInteger(p.maxDomainsCap)||p.maxDomainsCap<1||p.maxDomainsCap>10)errors.push('maxDomainsCap_out_of_config_range');else cfg.maxDomainsCap=p.maxDomainsCap;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,customDomainDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkCustomDomain(input={}){const g=gate(input);if(g)return g;
 const policy=validateCustomDomainPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 if(!tierOk(input.tier))return stop('tier_invalid');const base=baseOf(input);
 const cap=Math.min(TIER_CAPS[input.tier],policy.maxDomainsCap);
 if(cap===0)return stop('custom_domain_medium_tier_up');
 if(typeof input.domain!=='string'||!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(input.domain))return stop('domain_format_invalid');
 if(PLATFORM_SUFFIXES.some(s=>input.domain===s||input.domain.endsWith('.'+s)))return stop('platform_domain_never_custom');
 if(input.ownershipVerified!==true||!isHash(input.txtRecordHash))return stop('domain_ownership_must_verify');
 if(input.sslEnabled!==true)return stop('domain_ssl_required');
 if(!Number.isInteger(input.existingCount)||input.existingCount<0)return stop('existing_count_invalid');
 if(input.existingCount>=cap)return stop('domain_count_over_tier_cap',{cap});
 const derived={cap,existingCount:input.existingCount,remainingAfter:cap-input.existingCount-1};
 return{ok:true,decision:'custom_domain_ready_logic_only',derived,domain:input.domain,...base};}
module.exports={validateCustomDomainPolicy,checkCustomDomain,TIER_CAPS};
