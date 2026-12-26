// Reactome 通路搜索许可/机构核查校验（CMD254·liudi-real-s2m14-1225）
// 许可 checked：官方 License Agreement 明示数据库全部数据及
// 派生文件以 CC0 公共领域奉献授权，可复制/修改/分发含商用
// 无需许可，署名鼓励但非必需 attributionRequired=false；
// 通路插图/图标 CC BY 4.0、软件 Apache 2.0，本样本未取。
// commercialAll=true 仅指本源数据 CC0，非已售/已验收。
// 机构 Reactome（OICR/NYUMC/EBI/OHSU 联盟）。
export interface ReactomeLicenseCheck { source: 'reactome-search'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateReactomeLicenseCheck(catalogSha256: string, lic: any): ReactomeLicenseCheck {
  if (!lic || lic.source !== 'reactome-search' || lic.verdict !== 'checked') throw new Error('reactome license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('reactome license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('reactome license commercial/attribution');
  if (!String(lic.license).includes('CC0') || !String(lic.license).includes('even for commercial purposes') || !String(lic.license).includes('attribution encouraged but not required')) throw new Error('reactome license name');
  if (!String(lic.institution).includes('Reactome') || !String(lic.institution).includes('OICR')) throw new Error('reactome institution');
  const urls = ['https://reactome.org/about/license', 'https://reactome.org/about/news/97-updated-license-agreement'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('reactome license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('reactome license accepted/price');
  return lic as ReactomeLicenseCheck;
}
