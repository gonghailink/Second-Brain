// FEMA许可再探换路（CMD254·liudi-real-s1s-1225）：fema.gov条款页仍403(Akamai)，改走data.gov DCAT——
// 本数据集(identifier FEMA-0380)license=https://www.usa.gov/government-works（US政府作品标识，publisher FEMA）；
// USAGov政府版权页：政府作品=联邦雇员职务内创作，非一切联邦站内容皆政府作品，用前核机构。
// 许可维checked，但FEMA自身商用明示未核到，commercialAll恒false，涉商用停报掌舵人。
export interface FemaLicenseCheck{source:'fema-disaster-declarations';cmd:'CMD20261225254';catalogSha256:string;licenseState:'checked-us-government-work';licenseUrl:'https://www.usa.gov/government-works';datasetIdentifier:'FEMA-0380';commercialAll:false;pages:{url:string;httpStatus:number;bytes:number;sha256:string}[];accepted:false;price:null}
export function validateFemaLicenseCheck(sha:string,x:unknown):FemaLicenseCheck{
 const r=x as FemaLicenseCheck;
 if(!r||r.source!=='fema-disaster-declarations'||r.catalogSha256!==sha||r.licenseState!=='checked-us-government-work'||r.licenseUrl!=='https://www.usa.gov/government-works'||r.datasetIdentifier!=='FEMA-0380'||r.commercialAll!==false||r.accepted!==false||r.price!==null) throw new Error('fema license invalid');
 if(!Array.isArray(r.pages)||r.pages.length!==3) throw new Error('fema license pages');
 const dg=r.pages.find(p=>p.url==='https://catalog.data.gov/dataset/disaster-declarations-summaries');
 const usa=r.pages.find(p=>p.url==='https://www.usa.gov/government-copyright');
 const fema=r.pages.find(p=>p.url==='https://www.fema.gov/about/openfema/terms-conditions');
 if(!dg||dg.httpStatus!==200||!usa||usa.httpStatus!==200||!fema||fema.httpStatus!==403) throw new Error('fema license page status');
 if(r.pages.some(p=>!/^[0-9a-f]{64}$/.test(p.sha256)||!(p.bytes>0))) throw new Error('fema license page evidence');
 return r;
}
