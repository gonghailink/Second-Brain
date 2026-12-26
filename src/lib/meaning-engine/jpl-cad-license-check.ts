// JPL CAD 许可/机构核查校验（CMD254·liudi-real-s1c5-1225）
// 许可 checked-restricted：NASA 媒体使用指南载 NASA 内容在美国一般
// 不受版权保护、可用于教育或信息目的；NASA 徽记/标志/标识不在
// 公共领域且排除在外；CAD 数据无一揽子商用再分发假设。
// commercialAll=false，attributionRequired=false（未见署名义务
// 声明；SI 场景 NASA 明示不得把信息归因于 NASA），商用停报掌舵人。
// 机构：NASA JPL Solar System Dynamics (SSD) group，属 Mission
// Design and Navigation section（ssd.jpl.nasa.gov/about 核）。
export interface JplCadLicenseCheck { source: 'jpl-cad'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateJplCadLicenseCheck(catalogSha256: string, lic: any): JplCadLicenseCheck {
  if (!lic || lic.source !== 'jpl-cad' || lic.verdict !== 'checked-restricted') throw new Error('jpl-cad license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('jpl-cad license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('jpl-cad license commercial/attribution');
  if (!String(lic.license).includes('not subject to copyright') || !String(lic.license).includes('educational or informational') || !String(lic.license).includes('no blanket commercial redistribution')) throw new Error('jpl-cad license name');
  if (!String(lic.institution).includes('Jet Propulsion Laboratory') || !String(lic.institution).includes('Solar System Dynamics')) throw new Error('jpl-cad institution');
  const urls = ['https://ssd.jpl.nasa.gov/about/', 'https://www.nasa.gov/nasa-brand-center/images-and-media/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('jpl-cad license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('jpl-cad license accepted/price');
  return lic as JplCadLicenseCheck;
}
