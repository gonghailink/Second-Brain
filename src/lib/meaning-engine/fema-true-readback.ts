// FEMA真读（CMD254·liudi-real-s1r-1225）：逐id $filter真抓3/3对目录卡。
import type { FemaCatalogCard } from './fema-catalog-card';
export interface FemaReadbackEntry{id:string;httpStatus:200;bytes:number;sha256:string;femaDeclarationString:string;designatedArea:string;match:true}
export interface FemaTrueReadback{source:'fema-disaster-declarations';cmd:'CMD20261225254';catalogSha256:string;checked:3;matchCount:3;trueReadback:'done';entries:FemaReadbackEntry[];accepted:false;price:null}
export function validateFemaTrueReadback(card:FemaCatalogCard,x:unknown):FemaTrueReadback{
 const r=x as FemaTrueReadback;
 if(!r||r.source!=='fema-disaster-declarations'||r.catalogSha256!==card.sha256||r.checked!==3||r.matchCount!==3||r.trueReadback!=='done'||r.accepted!==false||r.price!==null) throw new Error('fema readback invalid');
 if(!Array.isArray(r.entries)||r.entries.length!==3) throw new Error('fema readback entries');
 r.entries.forEach((e,i)=>{const c=card.entries[i];if(e.id!==c.id||e.femaDeclarationString!==c.femaDeclarationString||e.designatedArea!==c.designatedArea||e.httpStatus!==200||e.match!==true||!/^[0-9a-f]{64}$/.test(e.sha256)) throw new Error('fema readback mismatch');});
 return r;
}
