// MetaCPAN 发布搜索许可/机构核查校验（CMD254·liudi-real-s2m10-1225）
// 许可 checked-restricted：API README 明示 free open metadata service，
// 但未给元数据 blanket 商用再分发许可；逐发行版自有许可（样本
// perl_5）。commercialAll=false 商用再分发停报掌舵人，
// attributionRequired=true。机构 MetaCPAN。
export interface MetacpanLicenseCheck { source: 'metacpan-releases'; cmd: 'CMD20261225254'; catalogSha256: string; verdict: 'checked-restricted'; commercialAll: false; attributionRequired: true; license: string; institution: string; pages: { url: string; httpStatus: number; bytes: number; sha256: string }[]; accepted: false; price: null; }
export function validateMetacpanLicenseCheck(catalogSha256: string, lic: any): MetacpanLicenseCheck {
  if (!lic || lic.source !== 'metacpan-releases' || lic.verdict !== 'checked-restricted') throw new Error('metacpan license shape');
  if (lic.catalogSha256 !== catalogSha256) throw new Error('metacpan license catalog sha mismatch');
  if (lic.commercialAll !== false || lic.attributionRequired !== true) throw new Error('metacpan license commercial/attribution');
  if (!String(lic.license).includes('checked-restricted') || !String(lic.license).includes('no blanket') || !String(lic.license).includes('each distribution')) throw new Error('metacpan license name');
  if (!String(lic.institution).includes('MetaCPAN') || !String(lic.institution).includes('Olaf Alders')) throw new Error('metacpan institution');
  const urls = ['https://raw.githubusercontent.com/metacpan/metacpan-api/master/README.md', 'https://raw.githubusercontent.com/metacpan/metacpan-web/master/LICENSE'];
  if (!Array.isArray(lic.pages) || lic.pages.length !== 2 || lic.pages.some((p: any, i: number) => p.url !== urls[i] || p.httpStatus !== 200 || !(p.bytes > 0) || !/^[0-9a-f]{64}$/.test(p.sha256))) throw new Error('metacpan license page evidence');
  if (lic.accepted !== false || lic.price !== null) throw new Error('metacpan license accepted/price');
  return lic as MetacpanLicenseCheck;
}
