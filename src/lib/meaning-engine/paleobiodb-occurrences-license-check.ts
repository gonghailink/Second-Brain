// PaleobiologyDB 许可/机构核查校验（CMD254·liudi-real-s6bt-1225）
// 许可 checked：官方 PaleoDB FAQ 明示全部记录按 Creative Commons
// Attribution-NonCommercial-NoDerivs 3.0 Unported 提供，须署名、
// 禁未授权衍生与未授权商用；commercialAll=false、
// attributionRequired=true，商用停报掌舵人。诚实留痕：2013 年
// Executive Committee CC BY 4.0 决定见于他处报道，与现行 FAQ
// 口径冲突，不冒充商用可。机构：Paleobiology Database 由其
// Executive Committee 管理，数据服务由 University of
// Wisconsin-Madison Department of Geoscience 托管（官方 API 文档）。
export interface PaleobiodbLicenseCheck { source: 'paleobiodb-occurrences'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validatePaleobiodbLicenseCheck(catalogSha256: string, lic: any): PaleobiodbLicenseCheck {
  if (!lic || lic.source !== 'paleobiodb-occurrences' || lic.verdict !== 'checked') throw new Error('paleobiodb license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('paleobiodb license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('paleobiodb license commercial/attribution');
  if (!String(lic.license).includes('Attribution-NonCommercial-NoDerivs 3.0')) throw new Error('paleobiodb license name');
  if (!String(lic.institution).includes('Executive Committee') || !String(lic.institution).includes('University of Wisconsin-Madison')) throw new Error('paleobiodb institution');
  const urls = ['http://paleobiodb.org/classic/page?page=paleodbFAQ', 'https://paleobiodb.org/data1.2/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('paleobiodb license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('paleobiodb license accepted/price');
  return lic as PaleobiodbLicenseCheck;
}
