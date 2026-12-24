'use strict';
/** membership_ip_allowlist_check.js — 会员IP白名单判定（纯逻辑，图纸行:会员系统真接线）
 * 专管登录IP白名单：入门起、条数按档、全开放网段永不许、当前IP须命中才放行逻辑。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,ipAllowlistDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,ipAllowlistDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];
function tierOk(t){return TIERS.includes(t);}

const TIER_CAPS={free:0,entry:2,medium:5,advanced:10};
function isIpv4(v){if(typeof v!=='string')return false;const m=v.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d{1,2}))?$/);if(!m)return false;if(m.slice(1,5).some(x=>Number(x)>255))return false;if(m[5]!==undefined&&Number(m[5])>32)return false;return true;}
function validateIpAllowlistPolicy(p={}){const errors=[];
 if(p.allowAllAllowed)errors.push('allow_all_never');
 if(p.freeTierAllowed)errors.push('ip_allowlist_entry_tier_up');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={maxEntriesCap:10};
 if(p.maxEntriesCap!==undefined){if(!Number.isInteger(p.maxEntriesCap)||p.maxEntriesCap<1||p.maxEntriesCap>50)errors.push('maxEntriesCap_out_of_config_range');else cfg.maxEntriesCap=p.maxEntriesCap;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,ipAllowlistDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkIpAllowlist(input={}){const g=gate(input);if(g)return g;
 const policy=validateIpAllowlistPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 if(!tierOk(input.tier))return stop('tier_invalid');const base=baseOf(input);
 if(input.tier==='free')return stop('ip_allowlist_entry_tier_up');
 if(!Array.isArray(input.entries)||input.entries.length===0)return stop('entries_required');
 if(input.entries.includes('0.0.0.0/0'))return stop('allow_all_never');
 if(input.entries.some(e=>!isIpv4(e)))return stop('entry_not_ipv4_or_cidr');
 if(new Set(input.entries).size!==input.entries.length)return stop('entry_duplicate');
 const cap=Math.min(TIER_CAPS[input.tier],policy.maxEntriesCap);
 if(input.entries.length>cap)return stop('entry_count_over_tier_cap',{cap});
 if(input.enforce===true){if(!isIpv4(input.currentIp)||input.currentIp.includes('/'))return stop('current_ip_invalid');
  const hit=input.entries.some(e=>e===input.currentIp||(e.endsWith('/32')&&e.slice(0,-3)===input.currentIp));
  if(!hit)return stop('current_ip_not_allowlisted');}
 const derived={entryCount:input.entries.length,cap,remaining:cap-input.entries.length};
 return{ok:true,decision:'ip_allowlist_ready_logic_only',derived,...base};}
module.exports={validateIpAllowlistPolicy,checkIpAllowlist,TIER_CAPS};
