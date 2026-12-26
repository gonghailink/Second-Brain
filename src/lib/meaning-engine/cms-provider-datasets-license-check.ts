// CMS Provider Data 数据集目录许可/机构核查校验（CMD254·liudi-real-s1d7-1225）
// 许可 checked-restricted：metastore 记录 license/rights 值为 null，
// 已抓官方 CMS 页未见 public-domain 或一揽子商用再分发声明。
// 无无条件商用再分发，commercialAll=false，attributionRequired=false
// （未见署名义务声明），商用停报掌舵人。
// 机构：记录 publisher 为 Centers for Medicare & Medicaid Services
// (CMS)，cms.gov/about-cms 页核。
export interface CmsProviderDatasetsLicenseCheck { source: 'cms-provider-datasets'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateCmsProviderDatasetsLicenseCheck(catalogSha256: string, lic: any): CmsProviderDatasetsLicenseCheck {
  if (!lic || lic.source !== 'cms-provider-datasets' || lic.verdict !== 'checked-restricted') throw new Error('cms-provider-datasets license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('cms-provider-datasets license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== false) throw new Error('cms-provider-datasets license commercial/attribution');
  if (!String(lic.license).includes('no license/rights value') || !String(lic.license).includes('no public-domain') || !String(lic.license).includes('no unconditional commercial redistribution')) throw new Error('cms-provider-datasets license name');
  if (!String(lic.institution).includes('Centers for Medicare & Medicaid Services')) throw new Error('cms-provider-datasets institution');
  const urls = ['https://data.cms.gov/terms-of-service', 'https://www.cms.gov/about-cms'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('cms-provider-datasets license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('cms-provider-datasets license accepted/price');
  return lic as CmsProviderDatasetsLicenseCheck;
}
