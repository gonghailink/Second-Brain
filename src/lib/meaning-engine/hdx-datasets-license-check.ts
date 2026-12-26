// HDX 许可/机构核查校验（CMD254·liudi-real-s1bp-1225）
// 许可 checked：HDX 数据许可逐数据集指定（官方 Data Licenses 页 +
// Terms of Service：组织须为公开数据指定许可、下载用户须遵循适用
// 许可）；样本 other-pd-nr（Public Domain/No restrictions）x1、
// cc-by（Creative Commons Attribution，商用须署名）x2，逐件不同，
// 无一揽子商用再分发权，commercialAll=false、
// attributionRequired=true，商用逐件核停报掌舵人。
// 机构 United Nations OCHA Centre for Humanitarian Data（海牙），
// 运营管理 HDX（官方 About 页）。
export interface HdxLicenseCheck { source: 'hdx-datasets'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateHdxLicenseCheck(catalogSha256: string, lic: any): HdxLicenseCheck {
  if (!lic || lic.source !== 'hdx-datasets' || lic.verdict !== 'checked') throw new Error('hdx license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('hdx license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('hdx license commercial/attribution');
  if (!String(lic.license).includes('per-dataset') || !String(lic.license).includes('cc-by') || !String(lic.license).includes('other-pd-nr')) throw new Error('hdx license name');
  if (!String(lic.institution).includes('OCHA Centre for Humanitarian Data')) throw new Error('hdx institution');
  const urls = ['https://docs.humdata.org/about/data-licenses', 'https://docs.humdata.org/about/about-the-humanitarian-data-exchange'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('hdx license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('hdx license accepted/price');
  return lic as HdxLicenseCheck;
}
