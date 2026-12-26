// PubChem八维更新（CMD254·liudi-real-s3o-1225）：真读+许可补维后7pass/1pending。
// 机构归属（沉积者）未真抓恒pending，不拿托管域名垫数；许可checked-restricted
// 维pass但commercialAll=false单列；sendJudge未送达恒pending。
import type { PubchemCatalogCard } from './pubchem-catalog-card';
import { judgePubchemBaweiInitial, type PubchemBaweiDim } from './pubchem-send-judge-pack';
import { validatePubchemTrueReadback } from './pubchem-true-readback';
import { validatePubchemLicenseCheck } from './pubchem-license-check';
import { validatePubchemDepositor } from './pubchem-depositor';
export interface PubchemBaweiVerdict { source:'pubchem-compound'; cmd:'CMD20261225254'; catalogSha256:string; dims:PubchemBaweiDim[]; verdict:'pending'|'pass'; pendingDims:string[]; failedDims:string[]; commercialAll:false; sendJudge:'pending'; trueReadback:'done'; accepted:false; price:null; }
export function judgePubchemBawei(card:PubchemCatalogCard, readback:unknown, license:unknown, depositor?:unknown):PubchemBaweiVerdict{
  const initial=judgePubchemBaweiInitial(card);
  const rb=validatePubchemTrueReadback(card,readback);
  const lic=validatePubchemLicenseCheck(card.sha256,license);
  const dep=depositor===undefined?null:validatePubchemDepositor(card,depositor);
  const dims=initial.dims.map(d=>{
    if(d.dim==='真读') return {dim:d.dim,state:'pass' as const,evidence:`per-CID PUG http200 checked=${rb.checked} match=${rb.matchCount}/3 cids=${rb.entries.map(e=>e.cid).join(',')}`,missing:null};
    if(d.dim==='许可') return {dim:d.dim,state:'pass' as const,evidence:`NCBI policies checked-restricted commercialAll=false pages=${lic.pages.length} sha=${lic.pages[0].sha256}`,missing:null};
    if(d.dim==='机构归属'&&dep) return {dim:d.dim,state:'pass' as const,evidence:`per-CID SourceName xrefs http200 uniqueDepositors=${dep.entries.map(e=>e.uniqueDepositors).join('/')}`,missing:null};
    return d;
  });
  const pendingDims=dims.filter(d=>d.state==='pending').map(d=>d.dim);
  const failedDims=dims.filter(d=>d.state==='fail').map(d=>d.dim);
  if(failedDims.length) throw new Error(`pubchem bawei fail: ${failedDims.join(',')}`);
  return {source:'pubchem-compound',cmd:'CMD20261225254',catalogSha256:card.sha256,dims,verdict:pendingDims.length?'pending':'pass',pendingDims,failedDims,commercialAll:false,sendJudge:'pending',trueReadback:'done',accepted:false,price:null};
}
