// OpenAlex 作品目录 许可/机构核查校验（CMD254·liudi-real-s2m77-1225）
// 许可 checked：OpenAlex API 根描述全球研究免费开放
// 数据为 CC0，CC0 公有领域奉献，本门目录元数据
// commercialAll=true 仅源数据口径、attributionRequired=false；
// 作品本身与全文不由此门授权、本门亦不收。
// 机构 OpenAlex 全球研究系统开放目录。
export interface OpenalexWorksLicenseCheck { source: 'openalex-works'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked'; commercialAll: true; attributionRequired: false; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateOpenalexWorksLicenseCheck(catalogSha256: string, lic: any): OpenalexWorksLicenseCheck {
  if (!lic || lic.source !== 'openalex-works' || lic.verdict !== 'checked') throw new Error('openalex-works license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('openalex-works license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== false) throw new Error('openalex-works license commercial/attribution');
  if (!String(lic.license).includes('checked') || !String(lic.license).includes('CC0') || !String(lic.license).includes('source-only') || !String(lic.license).includes('not collected')) throw new Error('openalex-works license name');
  if (!String(lic.institution).includes('OpenAlex')) throw new Error('openalex-works institution');
  const urls = ['https://api.openalex.org/', 'https://help.openalex.org/llms.txt'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || !(p.httpStatus > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('openalex-works license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('openalex-works license accepted/price');
  return lic as OpenalexWorksLicenseCheck;
}
