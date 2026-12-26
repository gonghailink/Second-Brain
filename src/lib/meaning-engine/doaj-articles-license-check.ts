// DOAJ 许可/机构核查校验（CMD254·liudi-real-s2bk-1225）
// 许可 checked：官方 Terms 明示 article-level metadata 按 CC0 waiver
// 提供，collecting/using/reusing 全部或部分文章级元数据须在 CC0
// 条款下进行（CC0 1.0 Universal）；commercialAll=true 仅文章级
// 元数据范围，站内内容 CC BY-SA 4.0 与文章全文不在内，
// attributionRequired=false（CC0 无署名义务），不冒充已售卖/已验收。
// 机构 DOAJ Foundation，非营利社区治理丹麦基金会（Roskilde），
// 运营管理 DOAJ（自 IS4OA 过渡）。
export interface DoajLicenseCheck { source: 'doaj-articles'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateDoajLicenseCheck(catalogSha256: string, lic: any): DoajLicenseCheck {
  if (!lic || lic.source !== 'doaj-articles' || lic.verdict !== 'checked') throw new Error('doaj license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('doaj license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('doaj license commercial/attribution');
  if (!String(lic.license).includes('CC0') || !String(lic.license).includes('article-level metadata')) throw new Error('doaj license name');
  if (!String(lic.institution).includes('DOAJ Foundation')) throw new Error('doaj institution');
  const urls = ['https://doaj.org/terms/', 'https://doaj.org/about/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('doaj license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('doaj license accepted/price');
  return lic as DoajLicenseCheck;
}
