// UCSC 基因组装配目录许可/机构核查校验（CMD254·liudi-real-s2m22-1225）
// 许可 checked-restricted：官方 Genome Browser Licensing 页明示
// 网站/API 使用无需许可（学术/商用/任何用途），数据公开与商用
// 自由使用，但有例外：liftOver chain 文件仅非商用、外部数据
// 提供者限制、逐装配 README 对基因组序列的限制；并请引用 UCSC
// 出版物。例外未逐装配清核，故不假设全部装配 blanket 商用：
// commercialAll=false 商用停报掌舵人，attributionRequired=true。
// 机构 UCSC Genome Browser / UCSC Genome Bioinformatics Group，
// University of California Santa Cruz（官方 credits 页第二证据）。
export interface UcscGenomesLicenseCheck { source: 'ucsc-genomes'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateUcscGenomesLicenseCheck(catalogSha256: string, lic: any): UcscGenomesLicenseCheck {
  if (!lic || lic.source !== 'ucsc-genomes' || lic.verdict !== 'checked-restricted') throw new Error('ucsc-genomes license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('ucsc-genomes license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('ucsc-genomes license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('no license or permission needed') || !String(lic.license).includes('liftOver') || !String(lic.license).includes('no blanket')) throw new Error('ucsc-genomes license name');
  if (!String(lic.institution).includes('UCSC Genome Browser') || !String(lic.institution).includes('Genome Bioinformatics Group') || !String(lic.institution).includes('University of California Santa Cruz')) throw new Error('ucsc-genomes institution');
  const urls = ['https://genome.ucsc.edu/license/', 'https://genome.ucsc.edu/goldenPath/credits.html'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('ucsc-genomes license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('ucsc-genomes license accepted/price');
  return lic as UcscGenomesLicenseCheck;
}
