// FEMA八维更新（CMD254·liudi-real-s1s-1225）：许可换路data.gov核到US政府作品标识，8pass/0pending verdict pass；
// commercialAll=false单列（FEMA自身商用明示未核），pass≠闭环，sendJudge仍pending未送达。
import type { FemaCatalogCard } from './fema-catalog-card';
import { judgeFemaBaweiInitial, type FemaBaweiDim } from './fema-send-judge-pack';
import { validateFemaTrueReadback } from './fema-true-readback';
import { validateFemaLicenseCheck } from './fema-license-check';
export interface FemaBaweiVerdict{source:'fema-disaster-declarations';cmd:'CMD20261225254';catalogSha256:string;dims:FemaBaweiDim[];verdict:'pass';pendingDims:string[];failedDims:string[];baweiPass:true;commercialAll:false;sendJudge:'pending';trueReadback:'done';accepted:false;price:null}
export function judgeFemaBawei(card:FemaCatalogCard,readback:unknown,license:unknown):FemaBaweiVerdict{
 const initial=judgeFemaBaweiInitial(card);const rb=validateFemaTrueReadback(card,readback);const lic=validateFemaLicenseCheck(card.sha256,license);
 const dims=initial.dims.map(d=>{
  if(d.dim==='真读') return {dim:d.dim,state:'pass' as const,evidence:`per-id $filter http200 checked=${rb.checked} match=${rb.matchCount}/3 areas=${rb.entries.map(e=>e.designatedArea).join(',')}`,missing:null};
  if(d.dim==='许可') return {dim:d.dim,state:'pass' as const,evidence:`data.gov DCAT identifier=${lic.datasetIdentifier} license=${lic.licenseUrl} US-government-work; fema terms page 403 retained; commercialAll=false`,missing:null};
  return d;
 });
 const pendingDims=dims.filter(d=>d.state==='pending').map(d=>d.dim);const failedDims=dims.filter(d=>d.state==='fail').map(d=>d.dim);
 if(failedDims.length||pendingDims.length) throw new Error(`fema bawei not pass: pending=${pendingDims.join(',')} fail=${failedDims.join(',')}`);
 return {source:'fema-disaster-declarations',cmd:'CMD20261225254',catalogSha256:card.sha256,dims,verdict:'pass',pendingDims,failedDims,baweiPass:true,commercialAll:false,sendJudge:'pending',trueReadback:'done',accepted:false,price:null};
}
