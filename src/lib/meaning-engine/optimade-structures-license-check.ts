// Materials Project OPTIMADE 晶体结构目录 许可/机构核查校验（CMD254·liudi-real-s6k94-1225）
// 许可 checked-restricted：核心数据 CC BY 4.0 须署名，但 GNoME 子集
// 结构为 CC BY-NC 4.0 非商用，样本字段不含逐结构来源；
// OPTIMADE /v1/info license=null；官方 terms 页 403 未绕行留痕；
// 无全集 blanket 商用再分发许可。
// commercialAll=false、attributionRequired=true，商用停报掌舵人，
// 非售卖非验收。机构 Materials Project，LBNL 运营
// （provider 名见 /v1/info，运营方见公开条款转述）。
export interface OptimadeStructuresLicenseCheck { source: 'optimade-structures'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; commercialNote: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateOptimadeStructuresLicenseCheck(catalogSha256: string, lic: any): OptimadeStructuresLicenseCheck {
  if (!lic || lic.source !== 'optimade-structures' || lic.verdict !== 'checked-restricted') throw new Error('optimade-structures license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('optimade-structures license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('optimade-structures license commercial/attribution');
  if (!String(lic.license).includes('CC BY 4.0') || !String(lic.license).includes('CC BY-NC') || !String(lic.license).includes('no blanket') || !String(lic.commercialNote).includes('commercialAll=false') || !String(lic.commercialNote).includes('not sold')) throw new Error('optimade-structures license name');
  if (!String(lic.institution).includes('Materials Project') || !String(lic.institution).includes('Lawrence Berkeley')) throw new Error('optimade-structures institution');
  const urls = ['https://optimade.materialsproject.org/v1/info', 'https://docs.materialsproject.org/'];
  const bytes = [1047, 400798];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || p.bytes !== bytes[i] || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('optimade-structures license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('optimade-structures license accepted/price');
  return lic as OptimadeStructuresLicenseCheck;
}
