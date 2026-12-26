// PubChem机构沉积者核（CMD254·liudi-real-s3p-1225）：逐CID官方xrefs/SourceName真抓。
import { validatePubchemCatalogCard, type PubchemCatalogCard } from './pubchem-catalog-card';
export interface PubchemDepositorEntry { cid:number; endpoint:string; httpStatus:number; bytes:number; sha256:string; sourceNameEntries:number; uniqueDepositors:number; sampleDepositors:string[]; }
export interface PubchemDepositor { source:'pubchem-compound'; cmd:'CMD20261225254'; catalogSha256:string; checked:number; depositorState:'present'; entries:PubchemDepositorEntry[]; fetchedAt:string; accepted:false; price:null; }
export function validatePubchemDepositor(card:PubchemCatalogCard, dep:unknown):PubchemDepositor{
  const c=validatePubchemCatalogCard(card); const r=dep as PubchemDepositor;
  if(!r||r.source!=='pubchem-compound'||r.catalogSha256!==c.sha256) throw new Error('pubchem depositor catalog sha mismatch');
  if(r.checked!==3||r.depositorState!=='present'||r.accepted!==false||r.price!==null) throw new Error('pubchem depositor state invalid');
  if(!Array.isArray(r.entries)||r.entries.length!==3) throw new Error('pubchem depositor entries invalid');
  r.entries.forEach((e,i)=>{ if(e.cid!==c.entries[i].cid||e.httpStatus!==200||!/^[0-9a-f]{64}$/.test(e.sha256)||e.endpoint!==`https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/${e.cid}/xrefs/SourceName/JSON`||!(e.uniqueDepositors>0)||e.uniqueDepositors>e.sourceNameEntries||!e.sampleDepositors.length) throw new Error(`pubchem depositor entry mismatch cid=${e.cid}`); });
  return r;
}
