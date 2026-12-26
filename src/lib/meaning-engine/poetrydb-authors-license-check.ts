// PoetryDB 诗人目录许可/机构核查校验（CMD254·liudi-real-s2k1-1225）
// 许可 checked-cc-by-4.0：数据 CC BY 4.0、诗作原文公有领域、
// 精编版/数据库须署名 PoetryDB；软件 GPL v2 分开。
// commercialAll=true 仅 PoetryDB 数据口径带署名，
// attributionRequired=true，非无条件。
// 机构：PoetryDB (thundercomb/poetrydb)。
export interface PoetryDbAuthorsLicenseCheck { source: 'poetrydb-authors'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-cc-by-4.0'; commercialAll: true; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validatePoetryDbAuthorsLicenseCheck(catalogSha256: string, lic: any): PoetryDbAuthorsLicenseCheck {
  if (!lic || lic.source !== 'poetrydb-authors' || lic.verdict !== 'checked-cc-by-4.0') throw new Error('poetrydb-authors license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('poetrydb-authors license catalog sha mismatch');
  if (lic.commercialAll !== true || lic.attributionRequired !== true) throw new Error('poetrydb-authors license commercial/attribution');
  if (!String(lic.license).includes('CC BY 4.0') || !String(lic.license).includes('attribution') || !String(lic.license).includes('not unconditional')) throw new Error('poetrydb-authors license name');
  if (!String(lic.institution).includes('PoetryDB') || !String(lic.institution).includes('thundercomb')) throw new Error('poetrydb-authors institution');
  const urls = ['https://poetrydb.org/index.html', 'https://raw.githubusercontent.com/thundercomb/poetrydb/master/README.md'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('poetrydb-authors license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('poetrydb-authors license accepted/price');
  return lic as PoetryDbAuthorsLicenseCheck;
}
