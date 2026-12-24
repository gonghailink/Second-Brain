'use strict';
/** membership_api_scope_check.js — 会员API作用域判定（纯逻辑，图纸行:会员系统真接线）
 * 专管API作用域按档发放：只读全档、写入入门起、管理作用域永不经API发放、作用域数派生。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,apiScopeDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,apiScopeDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];
function tierOk(t){return TIERS.includes(t);}

const SCOPES=['brain.read','brain.write','data.read','data.write','market.read','market.write','account.read','usage.read'];
const TIER_CAPS={free:1,entry:3,medium:5,advanced:8};
function validateApiScopePolicy(p={}){const errors=[];
 if(p.adminScopeAllowed)errors.push('admin_scope_never_via_api');
 if(p.writeOnFreeAllowed)errors.push('write_scope_requires_paid');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={maxScopesCap:8};
 if(p.maxScopesCap!==undefined){if(!Number.isInteger(p.maxScopesCap)||p.maxScopesCap<1||p.maxScopesCap>20)errors.push('maxScopesCap_out_of_config_range');else cfg.maxScopesCap=p.maxScopesCap;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,apiScopeDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkApiScope(input={}){const g=gate(input);if(g)return g;
 const policy=validateApiScopePolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 if(!tierOk(input.tier))return stop('tier_invalid');const base=baseOf(input);
 if(!Array.isArray(input.requestedScopes)||input.requestedScopes.length===0)return stop('scopes_required');
 if(input.requestedScopes.some(s=>typeof s!=='string'||s.startsWith('admin.')))return stop('admin_scope_never_via_api');
 if(input.requestedScopes.some(s=>!SCOPES.includes(s)))return stop('scope_not_whitelisted');
 const scopes=[...new Set(input.requestedScopes)];
 if(scopes.length!==input.requestedScopes.length)return stop('scope_duplicate');
 if(input.tier==='free'&&scopes.some(s=>s.endsWith('.write')))return stop('write_scope_requires_paid');
 const cap=Math.min(TIER_CAPS[input.tier],policy.maxScopesCap);
 if(scopes.length>cap)return stop('scope_count_over_tier_cap',{cap});
 const derived={scopeCount:scopes.length,cap,remaining:cap-scopes.length,writeCount:scopes.filter(s=>s.endsWith('.write')).length};
 return{ok:true,decision:'api_scope_ready_logic_only',derived,scopes,...base};}
module.exports={validateApiScopePolicy,checkApiScope,SCOPES,TIER_CAPS};
