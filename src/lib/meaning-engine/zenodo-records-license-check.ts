// Zenodo 许可/机构核查校验（CMD254·liudi-real-s1c1-1225）
// 许可 checked-restricted：Terms of Use v1.3 明示须尊重适用许可
// 条件、下载使用不转移知识产权；逐记录许可为准（样本 cc-by-4.0），
// 无一揽子商用再分发声明。commercialAll=false，
// attributionRequired=true，商用逐记录核停报掌舵人。
// 机构：Zenodo 由 CERN 提供（OpenAIRE partner，2013-05 上线）。
export interface ZenodoLicenseCheck { source: 'zenodo-records'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateZenodoLicenseCheck(catalogSha256: string, lic: any): ZenodoLicenseCheck {
  if (!lic || lic.source !== 'zenodo-records' || lic.verdict !== 'checked-restricted') throw new Error('zenodo license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('zenodo license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('zenodo license commercial/attribution');
  if (!String(lic.license).includes('respect applicable license conditions') || !String(lic.license).includes('per-record license governs') || !String(lic.license).includes('does not transfer intellectual property')) throw new Error('zenodo license name');
  if (!String(lic.institution).includes('CERN') || !String(lic.institution).includes('Zenodo')) throw new Error('zenodo institution');
  const urls = ['https://about.zenodo.org/terms/', 'https://about.zenodo.org/'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('zenodo license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('zenodo license accepted/price');
  return lic as ZenodoLicenseCheck;
}
