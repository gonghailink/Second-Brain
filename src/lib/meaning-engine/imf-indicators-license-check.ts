// IMF DataMapper 指标目录许可/机构核查校验（CMD254·liudi-real-s6k3-1225）
// 许可 checked-restricted：IMF Copyright and Usage 统计数据特殊条款
// 允许下载/复制/衍生/发布/分发 IMF Data，条件是准确署名 IMF 为来源；
// 任何潜在商用须邮件 copyright@imf.org 申请许可 → commercialAll=false、
// attributionRequired=true，商用停报掌舵人。条款页直连 HTTP403 如实
// 留痕不绕，条款文本经官方页搜索索引核。机构：International
// Monetary Fund (IMF)。
export interface ImfIndicatorsLicenseCheck { source: 'imf-indicators'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateImfIndicatorsLicenseCheck(catalogSha256: string, lic: any): ImfIndicatorsLicenseCheck {
  if (!lic || lic.source !== 'imf-indicators' || lic.verdict !== 'checked-restricted') throw new Error('imf-indicators license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('imf-indicators license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('imf-indicators license commercial/attribution');
  if (!String(lic.license).includes('attribution to the IMF') || !String(lic.license).includes('commercial reuse') || !String(lic.license).includes('not unconditional') || !String(lic.license).includes('HTTP403')) throw new Error('imf-indicators license name');
  if (!String(lic.institution).includes('International Monetary Fund')) throw new Error('imf-indicators institution');
  const urls = ['http://www.imf.org/en/about/copyright-and-terms', 'http://www.imf.org/external/terms.htm'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 403 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('imf-indicators license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('imf-indicators license accepted/price');
  return lic as ImfIndicatorsLicenseCheck;
}
