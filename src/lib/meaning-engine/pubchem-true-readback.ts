// PubChem真读核（CMD254·liudi-real-s3o-1225）：逐CID官方PUG真抓对目录卡。
import { validatePubchemCatalogCard, type PubchemCatalogCard } from './pubchem-catalog-card';
export interface PubchemReadbackEntry { cid:number; endpoint:string; httpStatus:number; bytes:number; sha256:string; title:string; molecularFormula:string; molecularWeight:string; match:boolean; }
export interface PubchemTrueReadback { source:'pubchem-compound'; cmd:'CMD20261225254'; catalogSha256:string; checked:number; matchCount:number; trueReadback:'done'; entries:PubchemReadbackEntry[]; fetchedAt:string; accepted:false; price:null; }
export function validatePubchemTrueReadback(card:PubchemCatalogCard, rb:unknown):PubchemTrueReadback{
  const c=validatePubchemCatalogCard(card); const r=rb as PubchemTrueReadback;
  if(!r||r.source!=='pubchem-compound'||r.catalogSha256!==c.sha256) throw new Error('pubchem readback catalog sha mismatch');
  if(r.checked!==3||r.matchCount!==3||r.trueReadback!=='done'||r.accepted!==false||r.price!==null) throw new Error('pubchem readback state invalid');
  if(!Array.isArray(r.entries)||r.entries.length!==3) throw new Error('pubchem readback entries invalid');
  r.entries.forEach((e,i)=>{ const cat=c.entries[i];
    if(e.cid!==cat.cid||e.title!==cat.title||e.molecularFormula!==cat.molecularFormula||e.molecularWeight!==cat.molecularWeight||e.match!==true||e.httpStatus!==200||!/^[0-9a-f]{64}$/.test(e.sha256)||!e.endpoint.startsWith(`https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${e.cid}/`)) throw new Error(`pubchem readback entry mismatch cid=${e.cid}`); });
  return r;
}
