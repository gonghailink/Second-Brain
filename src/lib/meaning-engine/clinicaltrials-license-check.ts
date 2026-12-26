// ClinicalTrials许可核（CMD254·liudi-real-s2s-1225）：NLM/NCBI政策页真查。
// 美国政府信息公有领域、可自由分发复制（请署名NLM），但站内含贡献/授权材料
// 可能受版权保护，再制/再分发/商用须守权利人条款；试验记录为主办方提交的
// 贡献材料。ClinicalTrials.gov条款页静态HTML为SPA空壳、无许可正文，不作依据。
// commercialAll恒false，涉商用停报掌舵人。
export interface ClinicalTrialsLicenseCheck { source:'clinicaltrials-gov-studies'; cmd:'CMD20261225254'; catalogSha256:string; verdict:'checked-restricted'; commercialAll:false; commercialAny:false; pages:{url:string;httpStatus:number;bytes:number;sha256:string}[]; checkedAt:string; accepted:false; price:null; }
export function validateClinicalTrialsLicenseCheck(catalogSha256:string, lic:unknown):ClinicalTrialsLicenseCheck{
  const l=lic as ClinicalTrialsLicenseCheck;
  if(!l||l.source!=='clinicaltrials-gov-studies'||l.catalogSha256!==catalogSha256) throw new Error('clinicaltrials license catalog sha mismatch');
  if(l.verdict!=='checked-restricted'||l.commercialAll!==false||l.commercialAny!==false||l.accepted!==false||l.price!==null) throw new Error('clinicaltrials license state invalid');
  if(!Array.isArray(l.pages)||!l.pages.length||l.pages.some(p=>p.httpStatus!==200||!/^[0-9a-f]{64}$/.test(p.sha256)||!p.url.startsWith('https://www.ncbi.nlm.nih.gov/'))) throw new Error('clinicaltrials license pages invalid');
  return l;
}
