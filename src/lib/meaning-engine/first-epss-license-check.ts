// FIRST EPSS 许可/机构核查校验（CMD254·liudi-real-s1m79-1225）
// 许可 checked-restricted：EPSS 数据 freely and
// openly accessible via CSV/API，但 FIRST Services
// Terms 只给有限许可（漏洞披露/事件响应/预防性
// 安全用途、不去版权声明），其它用途须事先书面
// 许可，未明授权利全保留。未清 blanket 商用
// 再分发许可，commercialAll=false、
// attributionRequired=true，商用停报掌舵人。
// 机构 FIRST (Forum of Incident Response and
// Security Teams, Inc.)。
export interface FirstEpssLicenseCheck { source: 'first-epss'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateFirstEpssLicenseCheck(catalogSha256: string, lic: any): FirstEpssLicenseCheck {
  if (!lic || lic.source !== 'first-epss' || lic.verdict !== 'checked-restricted') throw new Error('first-epss license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('first-epss license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('first-epss license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('freely and openly accessible') || !String(lic.license).includes('prior written permission') || !String(lic.license).includes('no blanket')) throw new Error('first-epss license name');
  if (!String(lic.institution).includes('Forum of Incident Response and Security Teams')) throw new Error('first-epss institution');
  const urls = ['https://www.first.org/epss/', 'https://www.first.org/about/policies/terms'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('first-epss license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('first-epss license accepted/price');
  return lic as FirstEpssLicenseCheck;
}
