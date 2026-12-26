// ClinicalTrials真读核（CMD254·liudi-real-s2s-1225）：逐NCT官方API v2真抓对目录卡全字段。
import { validateClinicalTrialsCatalogCard, type ClinicalTrialsCatalogCard } from './clinicaltrials-catalog-card';
export interface ClinicalTrialsReadbackEntry { nctId:string; endpoint:string; httpStatus:number; bytes:number; sha256:string; briefTitle:string; overallStatus:string; studyType:string; phases:string[]; startDate:string; lastUpdatePostDate:string; leadSponsor:string; match:boolean; }
export interface ClinicalTrialsTrueReadback { source:'clinicaltrials-gov-studies'; cmd:'CMD20261225254'; catalogSha256:string; checked:number; matchCount:number; trueReadback:'done'; entries:ClinicalTrialsReadbackEntry[]; fetchedAt:string; accepted:false; price:null; }
export function validateClinicalTrialsTrueReadback(card:ClinicalTrialsCatalogCard, rb:unknown):ClinicalTrialsTrueReadback{
  const c=validateClinicalTrialsCatalogCard(card); const r=rb as ClinicalTrialsTrueReadback;
  if(!r||r.source!=='clinicaltrials-gov-studies'||r.catalogSha256!==c.sha256) throw new Error('clinicaltrials readback catalog sha mismatch');
  if(r.checked!==3||r.matchCount!==3||r.trueReadback!=='done'||r.accepted!==false||r.price!==null) throw new Error('clinicaltrials readback state invalid');
  if(!Array.isArray(r.entries)||r.entries.length!==3) throw new Error('clinicaltrials readback entries invalid');
  r.entries.forEach((e,i)=>{ const cat=c.entries[i];
    if(e.nctId!==cat.nctId||e.briefTitle!==cat.briefTitle||e.overallStatus!==cat.overallStatus||e.studyType!==cat.studyType||JSON.stringify(e.phases)!==JSON.stringify(cat.phases)||e.startDate!==cat.startDate||e.lastUpdatePostDate!==cat.lastUpdatePostDate||e.leadSponsor!==cat.leadSponsor||e.match!==true||e.httpStatus!==200||!/^[0-9a-f]{64}$/.test(e.sha256)||e.endpoint!==`https://clinicaltrials.gov/api/v2/studies/${e.nctId}?format=json`) throw new Error(`clinicaltrials readback entry mismatch nct=${e.nctId}`); });
  return r;
}
