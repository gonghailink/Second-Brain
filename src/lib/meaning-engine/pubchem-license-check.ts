// PubChem许可核（CMD254·liudi-real-s3o-1225）：NCBI政策页真查。
// 政府信息公有领域，但PubChem含贡献/授权材料可能受版权保护，商用/再分发
// 须守权利人条款，NCBI不能给分子库无限制许可。commercialAll恒false。
export interface PubchemLicenseCheck { source:'pubchem-compound'; cmd:'CMD20261225254'; catalogSha256:string; verdict:'checked-restricted'; commercialAll:false; commercialAny:false; pages:{url:string;httpStatus:number;bytes:number;sha256:string}[]; checkedAt:string; accepted:false; price:null; }
export function validatePubchemLicenseCheck(catalogSha256:string, lic:unknown):PubchemLicenseCheck{
  const l=lic as PubchemLicenseCheck;
  if(!l||l.source!=='pubchem-compound'||l.catalogSha256!==catalogSha256) throw new Error('pubchem license catalog sha mismatch');
  if(l.verdict!=='checked-restricted'||l.commercialAll!==false||l.commercialAny!==false||l.accepted!==false||l.price!==null) throw new Error('pubchem license state invalid');
  if(!Array.isArray(l.pages)||!l.pages.length||l.pages.some(p=>p.httpStatus!==200||!/^[0-9a-f]{64}$/.test(p.sha256)||!p.url.startsWith('https://www.ncbi.nlm.nih.gov/'))) throw new Error('pubchem license pages invalid');
  return l;
}
