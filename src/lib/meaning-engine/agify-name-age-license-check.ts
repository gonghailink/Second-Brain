// Agify 姓名年龄预测 许可/机构核查校验（CMD254·liudi-real-s2m57-1225）
// 许可 checked-restricted：官方 Terms（2026-04-07
// 更新）许合法商用/非商用含集成自有产品，API
// 响应许可非独占全球、仅订阅有效期内（免费档
// 1000 名/月，本席无订阅/账号）；禁转售原始预测
// 为独立数据集、禁建竞品姓名人口预测服务、禁逆
// 向底层数据集/模型、预测不得冒充事实；Terms/
// 文档无署名条款。commercialAll=false、
// attributionRequired=false，商用停报掌舵人。
// 机构 Demografix ApS（丹麦 CVR DK40697179）。
export interface AgifyNameAgeLicenseCheck { source: 'agify-name-age'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateAgifyNameAgeLicenseCheck(catalogSha256: string, lic: any): AgifyNameAgeLicenseCheck {
  if (!lic || lic.source !== 'agify-name-age' || lic.verdict !== 'checked-restricted') throw new Error('agify-name-age license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('agify-name-age license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('agify-name-age license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('resell of raw predictions') || !String(lic.license).includes('no blanket')) throw new Error('agify-name-age license name');
  if (!String(lic.institution).includes('Demografix ApS')) throw new Error('agify-name-age institution');
  const urls = ['https://agify.io/terms', 'https://agify.io/', 'https://agify.io/documentation'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('agify-name-age license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('agify-name-age license accepted/price');
  return lic as AgifyNameAgeLicenseCheck;
}
