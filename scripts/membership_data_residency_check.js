'use strict';
/** membership_data_residency_check.js — 会员数据驻留判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管数据驻留：区域白名单草案、存储区须与选择一致、跨区迁移须同意、法律保留不迁移。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,residencyDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,residencyDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

const REGIONS=['eu','us','apac','cn'];
function validateDataResidencyPolicy(p={}){const errors=[];
 if(p.silentCrossRegionAllowed)errors.push('residency_no_silent_cross_region');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={regions:[...REGIONS]};
 if(p.regions!==undefined){if(!Array.isArray(p.regions)||p.regions.length===0||p.regions.some(r=>!REGIONS.includes(r)))errors.push('regions_out_of_config_range');else cfg.regions=p.regions;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,residencyDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkDataResidency(input={}){const g=gate(input);if(g)return g;
 const policy=validateDataResidencyPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const base=baseOf(input);
 if(!policy.regions.includes(input.chosenRegion))return stop('residency_region_not_whitelisted');
 if(!policy.regions.includes(input.storageRegion))return stop('storage_region_not_whitelisted');
 const derived={chosenRegion:input.chosenRegion,storageRegion:input.storageRegion,compliant:input.chosenRegion===input.storageRegion};
 if(input.legalHold===true&&input.migrationRequested===true)return stop('legal_hold_blocks_migration');
 if(input.migrationRequested===true){
   if(input.userConsent!==true)return stop('cross_region_migration_requires_consent');
   return{ok:true,decision:'residency_migration_ready_logic_only',derived,...base};}
 if(!derived.compliant)return{ok:true,decision:'residency_noncompliant_named_logic_only',derived,...base};
 return{ok:true,decision:'residency_compliant_logic_only',derived,...base};}
module.exports={validateDataResidencyPolicy,checkDataResidency,REGIONS};
