// CoinGecko 加密资产价格许可/机构核查校验（CMD254·liudi-real-s6az-1225）
// 许可 checked（官方 support 知识库 API Licensing 页正文核对，
// curl 为 403 壳字节/sha 如实登记）：Demo 免费计划与免费无钥匙
// API 不含商用权，商用须付费计划（Basic/Analyst/Lite/Pro/Pro+/
// Enterprise）；公开显示须显著署名 "Data powered by Coingecko"；
// 数据/API 再分发、转售、再许可不含，须 Enterprise 定制许可；
// 缓存至少每 24h 刷新、终止须删存量。commercialAll=false，
// 涉商用/付费停报掌舵人，不冒充已售卖/已验收。机构 CoinGecko。
export interface CoingeckoPriceLicenseCheck { source: 'coingecko-price'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateCoingeckoPriceLicenseCheck(catalogSha256: string, lic: any): CoingeckoPriceLicenseCheck {
  if (!lic || lic.source !== 'coingecko-price' || lic.verdict !== 'checked') throw new Error('coingecko license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('coingecko license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('coingecko license commercial/attribution');
  if (!String(lic.license).includes('do NOT include commercial rights')) throw new Error('coingecko license name');
  if (!String(lic.institution).includes('CoinGecko')) throw new Error('coingecko institution');
  const pages = [
    { url: 'https://support.coingecko.com/articles/1043089972-what-are-the-differences-between-commercial-and-custom-licenses', httpStatus: 403 },
    { url: 'https://data.coingecko.com/en/api', httpStatus: 403 },
    { url: 'https://www.coingecko.com/en/api_terms', httpStatus: 403 },
  ];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== pages[i].url || p.httpStatus !== pages[i].httpStatus || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('coingecko license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('coingecko license accepted/price');
  return lic as CoingeckoPriceLicenseCheck;
}
