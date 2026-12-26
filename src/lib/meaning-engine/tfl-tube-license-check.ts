// TfL 伦敦地铁许可/机构核查校验（CMD254·liudi-real-s2aq-1225）
// 许可 checked：TfL Transport Data Service 条款基于 Open
// Government Licence v2.0 加 TfL 修订，允许复制/发布/分发/改编
// 并 exploit commercially and non-commercially，须署名
// 'Powered by TfL Open Data' 及 OS/Geomni 数据声明、守品牌
// 规范与流量上限、不得暗示 TfL 背书。commercialAll=true 仅指
// 本源许可范围、attributionRequired=true，不冒充已售卖/已验收。
// 机构：Transport for London（官方 swagger 标题 "Transport for
// London Unified API"、API 门户标题 "Home - Transport for
// London - API"）。诚实标注：条款页 curl 为 403 壳（4636B），
// 条款正文经官方页抓取文本/索引核对，壳字节/sha 如实登记。
export interface TflTubeLicenseCheck { source: 'tfl-tube-status'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateTflTubeLicenseCheck(catalogSha256: string, lic: any): TflTubeLicenseCheck {
  if (!lic || lic.source !== 'tfl-tube-status' || lic.verdict !== 'checked') throw new Error('tfl license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('tfl license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== true) throw new Error('tfl license commercial/attribution');
  if (!String(lic.license).includes('Open Government Licence v2.0') || !String(lic.license).includes('Powered by TfL Open Data')) throw new Error('tfl license name');
  if (!String(lic.institution).includes('Transport for London')) throw new Error('tfl institution');
  const pages = [
    { url: 'https://api.tfl.gov.uk/swagger/docs/v1', httpStatus: 200 },
    { url: 'https://api-portal.tfl.gov.uk/', httpStatus: 200 },
    { url: 'https://tfl.gov.uk/corporate/terms-and-conditions/transport-data-service', httpStatus: 403 },
  ];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== pages[i].url || p.httpStatus !== pages[i].httpStatus || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('tfl license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('tfl license accepted/price');
  return lic as TflTubeLicenseCheck;
}
