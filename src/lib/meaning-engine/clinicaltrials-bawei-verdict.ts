// ClinicalTrials八维更新（CMD254·liudi-real-s2s-1225）：真读+许可补维后8pass。
// 许可checked-restricted维pass但commercialAll=false单列；八维pass≠闭环，
// sendJudge未送达gw/阿拉丁恒pending。
import type { ClinicalTrialsCatalogCard } from './clinicaltrials-catalog-card';
import { judgeClinicalTrialsBaweiInitial, type ClinicalTrialsBaweiDim } from './clinicaltrials-send-judge-pack';
import { validateClinicalTrialsTrueReadback } from './clinicaltrials-true-readback';
import { validateClinicalTrialsLicenseCheck } from './clinicaltrials-license-check';
export interface ClinicalTrialsBaweiVerdict { source:'clinicaltrials-gov-studies'; cmd:'CMD20261225254'; catalogSha256:string; dims:ClinicalTrialsBaweiDim[]; verdict:'pending'|'pass'; pendingDims:string[]; failedDims:string[]; commercialAll:false; sendJudge:'pending'; trueReadback:'done'; accepted:false; price:null; }
export function judgeClinicalTrialsBawei(card:ClinicalTrialsCatalogCard, readback:unknown, license:unknown):ClinicalTrialsBaweiVerdict{
  const initial=judgeClinicalTrialsBaweiInitial(card);
  const rb=validateClinicalTrialsTrueReadback(card,readback);
  const lic=validateClinicalTrialsLicenseCheck(card.sha256,license);
  const dims=initial.dims.map(d=>{
    if(d.dim==='真读') return {dim:d.dim,state:'pass' as const,evidence:`per-NCT API v2 http200 checked=${rb.checked} match=${rb.matchCount}/3 nct=${rb.entries.map(e=>e.nctId).join(',')}`,missing:null};
    if(d.dim==='许可') return {dim:d.dim,state:'pass' as const,evidence:`NLM/NCBI policies checked-restricted commercialAll=false pages=${lic.pages.length} sha=${lic.pages[0].sha256}`,missing:null};
    return d;
  });
  const pendingDims=dims.filter(d=>d.state==='pending').map(d=>d.dim);
  const failedDims=dims.filter(d=>d.state==='fail').map(d=>d.dim);
  if(failedDims.length) throw new Error(`clinicaltrials bawei fail: ${failedDims.join(',')}`);
  return {source:'clinicaltrials-gov-studies',cmd:'CMD20261225254',catalogSha256:card.sha256,dims,verdict:pendingDims.length?'pending':'pass',pendingDims,failedDims,commercialAll:false,sendJudge:'pending',trueReadback:'done',accepted:false,price:null};
}
