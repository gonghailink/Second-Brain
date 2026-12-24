'use strict';
/** membership_switch_root_cause_check.js — 会员开关案根因判定（纯逻辑，图纸行:会员系统真接线）
 * 专管根因分析：类别白名单、根因不许等于症状、追问深度草案、证据哈希、责任人。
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
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,switchRootCauseDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function baseOf(i){return{userId:i.userId,tier:i.tier,configIsDraft:true,charge:0,price:null,sellable:0,switchRootCauseDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function prelude(i,policyFn){const f=findForbidden(i);if(f)return stop('forbidden_field_present',{field:f});const p=policyFn(i.policy);if(!p.ok)return stop('policy_invalid',{errors:p.errors});if(typeof i.userId!=='string'||!i.userId.trim())return stop('user_id_required');const now=pt(i.now);if(now===null)return stop('invalid_now');const cells=i.caseCells||i.features||[];if(Array.isArray(cells))for(const c of cells){const fe=c&&typeof c==='object'?c.feature:c;if(RESERVED.includes(fe))return stop('platform_reserved_escalate',{feature:fe});}return{policy:p,now};}
const CATEGORIES=['config','code','data','process','vendor','capacity','human_error'];
function validateRootCausePolicy(p={}){const e=[];if(p.symptomAsCauseAllowed)e.push('root_cause_must_differ_from_symptom');const c={minWhyDepth:3};if(p.minWhyDepth!==undefined){if(!Number.isInteger(p.minWhyDepth)||p.minWhyDepth<1||p.minWhyDepth>10)e.push('minWhyDepth_out_of_config_range');else c.minWhyDepth=p.minWhyDepth;}return{ok:e.length===0,errors:e,...c,configIsDraft:true,price:null,sellable:0,matrixSocial:'OFF_RESERVED'};}
function checkRootCause(i={}){const pre=prelude(i,validateRootCausePolicy);if(pre.decision)return pre;if(!i.caseId)return stop('case_id_required');if(!CATEGORIES.includes(i.category))return stop('invalid_root_cause_category');if(!real(i.symptom)||!real(i.rootCause))return stop('symptom_and_root_cause_must_be_real_text');if(i.symptom.trim().toLowerCase()===i.rootCause.trim().toLowerCase())return stop('root_cause_must_differ_from_symptom');const whys=i.whyChain;if(!Array.isArray(whys)||whys.length<pre.policy.minWhyDepth)return stop('why_chain_too_shallow');for(const w of whys)if(!real(w))return stop('why_chain_must_be_real_text');if(new Set(whys.map(w=>w.trim())).size!==whys.length)return stop('why_chain_duplicated');const hs=i.evidenceHashes;if(!Array.isArray(hs)||hs.length===0||hs.some(h=>!hashOk(h)))return stop('evidence_hashes_required_64hex');if(!i.owner||typeof i.owner!=='string'||!i.owner.trim())return stop('root_cause_owner_required');return{ok:true,decision:'root_cause_recorded_logic_only',derived:{whyDepth:whys.length,evidenceCount:hs.length,category:i.category},...baseOf(i)};}
module.exports={validateRootCausePolicy,checkRootCause,CATEGORIES};
