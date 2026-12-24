'use strict';
/** membership_data_masking_check.js — 会员数据脱敏判定（纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/时长/金额只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,dataMaskingDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,dataMaskingDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];

const SENSITIVE=['email','phone','id_card','bank_card','address','real_name'];
function validateDataMaskingPolicy(p={}){const errors=[];
 if(p.rawSensitiveAllowed)errors.push('data_masking_raw_sensitive_forbidden');
 if(p.maskingOptional)errors.push('data_masking_must_be_mandatory');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={minCoveragePercent:100};
 if(p.minCoveragePercent!==undefined){if(!Number.isInteger(p.minCoveragePercent)||p.minCoveragePercent<50||p.minCoveragePercent>100)errors.push('minCoveragePercent_out_of_config_range');else cfg.minCoveragePercent=p.minCoveragePercent;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,dataMaskingDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkDataMasking(input={}){const g=gate(input);if(g)return g;
 const policy=validateDataMaskingPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});const base=baseOf(input);
 if(!Array.isArray(input.fields)||input.fields.length===0)return stop('fields_required');
 const names=input.fields.map(f=>f&&f.name);
 if(new Set(names).size!==names.length)return stop('duplicate_field');
 const sensitive=input.fields.filter(f=>SENSITIVE.includes(f.name));
 const masked=sensitive.filter(f=>f.masked===true);
 const unmasked=sensitive.filter(f=>f.masked!==true).map(f=>f.name);
 if(unmasked.length)return stop('sensitive_field_unmasked',{fields:unmasked});
 const coverage=sensitive.length===0?100:Math.round(masked.length/sensitive.length*10000)/100;
 if(coverage<policy.minCoveragePercent)return stop('masking_coverage_below_minimum');
 const derived={totalFields:input.fields.length,sensitiveFields:sensitive.length,maskedFields:masked.length,coveragePercent:coverage,rawExported:false};
 return{ok:true,decision:'data_masking_ready_logic_only',derived,...base};}
module.exports={validateDataMaskingPolicy,checkDataMasking};
