// Genderize 姓名性别预测 许可/机构核查校验（CMD254·liudi-real-s6k66-1225）
// 许可 checked-restricted：官方 Terms 许合法商用/
// 非商用含把预测并入自有产品/服务/报告/研究，
// API 响应许可非独占全球、仅订阅有效期内（免费档
// 1000 名/月，本席无订阅/账号）；禁转售原始预测
// 为独立数据集、禁建竞品姓名人口预测服务、禁逆
// 向底层数据集/模型、禁以预测非法歧视、预测不得
// 冒充事实；Terms/文档无署名条款。
// commercialAll=false、attributionRequired=false，
// 商用停报掌舵人。机构 Demografix ApS（丹麦
// CVR DK40697179，Roskilde）。
export interface GenderizeNameGenderLicenseCheck { source: 'genderize-name-gender'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateGenderizeNameGenderLicenseCheck(catalogSha256: string, lic: any): GenderizeNameGenderLicenseCheck {
  if (!lic || lic.source !== 'genderize-name-gender' || lic.verdict !== 'checked-restricted') throw new Error('genderize-name-gender license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('genderize-name-gender license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('genderize-name-gender license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('resell of raw predictions') || !String(lic.license).includes('no blanket')) throw new Error('genderize-name-gender license name');
  if (!String(lic.institution).includes('Demografix ApS')) throw new Error('genderize-name-gender institution');
  const urls = ['https://genderize.io/terms', 'https://genderize.io/', 'https://genderize.io/documentation'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('genderize-name-gender license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('genderize-name-gender license accepted/price');
  return lic as GenderizeNameGenderLicenseCheck;
}
