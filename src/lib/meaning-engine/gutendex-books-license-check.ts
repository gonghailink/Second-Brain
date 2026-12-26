// Gutendex 书目检索许可/机构核查校验（CMD254·liudi-real-s1e5-1225）
// 许可 checked-restricted：Project Gutenberg 书文不受美国版权法
// 限制，但 PG 商标与许可非公有领域，再分发受商标许可约束、
// 尤其商用再分发，带 PG 引用分发须显著展示许可句；Gutendex
// 文档未给 API 元数据一揽子商用再分发声明。无一揽子商用，
// commercialAll=false，attributionRequired=true，商用停报掌舵人。
// 机构：Gutendex 为 Project Gutenberg 电子书元数据 JSON web API
// （gutendex.com 文档页核）。
export interface GutendexLicenseCheck { source: 'gutendex-books'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateGutendexLicenseCheck(catalogSha256: string, lic: any): GutendexLicenseCheck {
  if (!lic || lic.source !== 'gutendex-books' || lic.verdict !== 'checked-restricted') throw new Error('gutendex-books license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('gutendex-books license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('gutendex-books license commercial/attribution');
  if (!String(lic.license).includes('Project Gutenberg License') || !String(lic.license).includes('trademark') || !String(lic.license).includes('no unconditional commercial redistribution')) throw new Error('gutendex-books license name');
  if (!String(lic.institution).includes('Gutendex') || !String(lic.institution).includes('Project Gutenberg')) throw new Error('gutendex-books institution');
  const urls = ['https://gutendex.com/', 'https://www.gutenberg.org/policy/license.html', 'https://www.gutenberg.org/policy/permission.html'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 3 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('gutendex-books license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('gutendex-books license accepted/price');
  return lic as GutendexLicenseCheck;
}
