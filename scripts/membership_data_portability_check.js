'use strict';
/** membership_data_portability_check.js — 会员数据可携导出判定（纯逻辑，图纸行:会员系统真接线）
 * 专管数据导出可携：格式白名单、范围齐全、身份验证、下载链接过期草案、导出哈希。
 * 铁律：平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 计数/时长/金额只认派生；草案配置 configIsDraft 不冒充承诺；
 * 凭证字段递归拒绝只报字段名；纯逻辑不落库不真执行，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv'];
function findForbidden(v,s=new Set()){if(!v||typeof v!=='object'||s.has(v))return null;s.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN.includes(k))return k;const h=findForbidden(val,s);if(h)return h;}return null;}
function pt(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function real(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function hashOk(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
const DAY=24*3600*1000;
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,dataPortabilityDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function baseOf(i){return{userId:i.userId,tier:i.tier,configIsDraft:true,charge:0,price:null,sellable:0,dataPortabilityDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function prelude(i,policyFn){const f=findForbidden(i);if(f)return stop('forbidden_field_present',{field:f});const p=policyFn(i.policy);if(!p.ok)return stop('policy_invalid',{errors:p.errors});if(typeof i.userId!=='string'||!i.userId.trim())return stop('user_id_required');const now=pt(i.now);if(now===null)return stop('invalid_now');const cells=i.caseCells||i.features||[];if(Array.isArray(cells))for(const c of cells){const fe=c&&typeof c==='object'?c.feature:c;if(RESERVED.includes(fe))return stop('platform_reserved_escalate',{feature:fe});}return{policy:p,now};}
const FORMATS=['json','csv','markdown'];
function validatePortabilityPolicy(p={}){const e=[];if(p.exportWithoutIdentityCheck)e.push('export_requires_identity_verification');const c={linkDays:7};if(p.linkDays!==undefined){if(!Number.isInteger(p.linkDays)||p.linkDays<1||p.linkDays>30)e.push('linkDays_out_of_config_range');else c.linkDays=p.linkDays;}return{ok:e.length===0,errors:e,...c,configIsDraft:true,price:null,sellable:0,matrixSocial:'OFF_RESERVED'};}
function checkDataPortability(i={}){const pre=prelude(i,validatePortabilityPolicy);if(pre.decision)return pre;if(i.identityVerified!==true)return stop('export_requires_identity_verification');if(!FORMATS.includes(i.format))return stop('invalid_export_format');const scope=i.scope;if(!Array.isArray(scope)||scope.length===0)return stop('export_scope_required');for(const s of scope)if(!real(s))return stop('export_scope_must_be_real_text');if(new Set(scope).size!==scope.length)return stop('export_scope_duplicated');const made=pt(i.generatedAt);if(made===null||made>pre.now)return stop('invalid_export_generated_at');if(!hashOk(i.exportHash))return stop('export_hash_must_be_64hex');const expires=made+pre.policy.linkDays*DAY;return{ok:true,decision:pre.now>=expires?'export_link_expired_logic_only':'export_ready_logic_only',derived:{scopeCount:scope.length,format:i.format,linkExpiresAt:new Date(expires).toISOString()},...baseOf(i)};}
module.exports={validatePortabilityPolicy,checkDataPortability,FORMATS};
